import assert from "node:assert/strict";
import test from "node:test";

import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { SalihDevStateStack } from "../lib/state-stack";
import { SalihDevWorkshopStack, workshopViewerRequestCode } from "../lib/workshop-stack";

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
    event: { request: { uri: string } },
  ) => { uri: string };
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["/", "/index.html"],
    ["/playground", "/playground/index.html"],
    ["/workshops/s3-cli/", "/workshops/s3-cli/index.html"],
    ["/workshops/s3-cli/create-your-first-s3-bucket", "/workshops/s3-cli/create-your-first-s3-bucket/index.html"],
    ["/assets/emulator_wasm.wasm-Dx-PmKdG.gz", "/assets/emulator_wasm.wasm-Dx-PmKdG.gz"],
    ["/cli/manifest.json", "/cli/manifest.json"],
  ];
  for (const [uri, expected] of cases) {
    assert.equal(handler({ request: { uri } }).uri, expected, uri);
  }
});
