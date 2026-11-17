import assert from "node:assert/strict";
import test from "node:test";

import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { SalihDevStateStack } from "../lib/state-stack";
import { SalihDevWorkshopStack, workshopViewerRequestCode, workshopViewerResponseCode } from "../lib/workshop-stack";

function createWorkshop() {
  const app = new App();
  const env = { account: "111111111111", region: "us-east-1" };
  const state = new SalihDevStateStack(app, "State", { domainName: "salih.dev", env });
  const workshop = new SalihDevWorkshopStack(app, "Workshop", {
    domainName: "salih.dev",
    env,
    hostedZone: state.hostedZone,
  });
  return Template.fromStack(workshop);
}

test("pages are cross-origin isolated, so the full emulator build gets shared memory", () => {
  const template = createWorkshop();
  template.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
    ResponseHeadersPolicyConfig: Match.objectLike({
      CustomHeadersConfig: {
        Items: Match.arrayWith([
          { Header: "Cross-Origin-Opener-Policy", Value: "same-origin", Override: true },
          { Header: "Cross-Origin-Embedder-Policy", Value: "require-corp", Override: true },
        ]),
      },
    }),
  });
});

test("the workshop bucket is private and only CloudFront reads it", () => {
  const template = createWorkshop();
  template.hasResourceProperties("AWS::S3::Bucket", {
    PublicAccessBlockConfiguration: {
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    },
  });
  template.resourceCountIs("AWS::CloudFront::OriginAccessControl", 1);
  template.hasResourceProperties("AWS::S3::BucketPolicy", {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({
          Action: "s3:GetObject",
          Effect: "Allow",
          Principal: { Service: "cloudfront.amazonaws.com" },
        }),
      ]),
    },
  });
});

test("the distribution serves only workshop.salih.dev over HTTPS", () => {
  const template = createWorkshop();
  template.hasResourceProperties("AWS::CloudFront::Distribution", {
    DistributionConfig: Match.objectLike({
      Aliases: ["workshop.salih.dev"],
      DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: "redirect-to-https" }),
    }),
  });
  template.hasResourceProperties("AWS::CertificateManager::Certificate", {
    DomainName: "workshop.salih.dev",
    ValidationMethod: "DNS",
  });
  for (const type of ["A", "AAAA"]) {
    template.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "workshop.salih.dev.",
      Type: type,
    });
  }
});

test("the viewer-request function maps clean URLs to index.html copies", () => {
  const handler = new Function(`${workshopViewerRequestCode()}; return handler;`)() as (
    event: { request: { uri: string; headers: Record<string, { value: string }> } },
  ) => { uri: string };
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["/", "/index.html"],
    ["/playground", "/playground/index.html"],
    ["/how-it-works", "/how-it-works/index.html"],
    ["/workshops/s3-cli/", "/workshops/s3-cli/index.html"],
    ["/workshops/s3-cli/create-your-first-s3-bucket", "/workshops/s3-cli/create-your-first-s3-bucket/index.html"],
    ["/assets/emulator_wasm.wasm-Dx-PmKdG.gz", "/assets/emulator_wasm.wasm-Dx-PmKdG.gz"],
    ["/cli/manifest.json", "/cli/manifest.json"],
    ["/llms.txt", "/llms.txt"],
  ];
  for (const [uri, expected] of cases) {
    assert.equal(handler({ request: { uri, headers: { accept: { value: "text/html,*/*;q=0.8" } } } }).uri, expected, uri);
  }
});

test("a request that prefers Markdown gets the page's Markdown alternate", () => {
  const handler = new Function(`${workshopViewerRequestCode()}; return handler;`)() as (
    event: { request: { uri: string; headers: Record<string, { value: string }> } },
  ) => { uri: string };
  const markdown = { accept: { value: "text/markdown, text/html;q=0.5" } };
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["/", "/index.md"],
    ["/how-it-works", "/how-it-works.md"],
    ["/playground/", "/playground.md"],
    ["/workshops/s3-cli", "/workshops/s3-cli.md"],
    ["/workshops/s3-cli/upload-an-object", "/workshops/s3-cli.md"],
    // Assets never turn into Markdown.
    ["/assets/index-BR2jsyBF.js", "/assets/index-BR2jsyBF.js"],
  ];
  for (const [uri, expected] of cases) {
    assert.equal(handler({ request: { uri, headers: markdown } }).uri, expected, uri);
  }
  // A browser's Accept (no text/markdown) keeps the HTML page.
  assert.equal(handler({ request: { uri: "/how-it-works", headers: {} } }).uri, "/how-it-works/index.html");
});

test("pages and their Markdown advertise each other in a Link header", () => {
  const handler = new Function(`${workshopViewerResponseCode("workshop.salih.dev")}; return handler;`)() as (
    event: { request: { uri: string }; response: { statusCode: number; headers: Record<string, { value: string }> } },
  ) => { headers: Record<string, { value: string }> };
  const respond = (uri: string) => handler({ request: { uri }, response: { statusCode: 200, headers: {} } }).headers;

  const page = respond("/workshops/s3-cli/upload-an-object/index.html");
  assert.match(page.link.value, /<https:\/\/workshop\.salih\.dev\/workshops\/s3-cli\/upload-an-object>; rel="canonical"/);
  assert.match(page.link.value, /<https:\/\/workshop\.salih\.dev\/workshops\/s3-cli\.md>; rel="alternate"; type="text\/markdown"/);
  assert.match(page.link.value, /llms\.txt>; rel="service-doc"/);
  assert.equal(page.vary.value, "Accept");

  const home = respond("/index.md");
  assert.match(home.link.value, /<https:\/\/workshop\.salih\.dev\/>; rel="canonical"/);
  assert.equal(home["content-type"].value, "text/markdown; charset=utf-8");

  assert.equal(respond("/assets/index-BR2jsyBF.js").link, undefined);
});

test("workshop traffic goes to the salih.dev analytics with the same privacy-filtered fields", () => {
  const template = createWorkshop();
  template.hasResourceProperties("AWS::Logs::DeliverySource", {
    LogType: "ACCESS_LOGS",
    Name: "salih-dev-workshop-cloudfront-access",
  });
  const deliveries = Object.values(template.findResources("AWS::Logs::Delivery"));
  assert.equal(deliveries.length, 1);
  const fields = deliveries[0].Properties.RecordFields as string[];
  assert.ok(fields.includes("cs(Host)"), "rows carry the host, so the dashboard can tell the sites apart");
  for (const forbidden of ["c-ip", "cs(Cookie)", "cs-uri-query", "cs(User-Agent)", "cs(Referer)", "x-forwarded-for"]) {
    assert.ok(!fields.includes(forbidden), `must not log ${forbidden}`);
  }
  assert.match(
    JSON.stringify(deliveries[0].Properties.DeliveryDestinationArn),
    /delivery-destination:salih-dev-cloudfront-s3/,
  );
});
