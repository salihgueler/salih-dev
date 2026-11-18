import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as logs from "aws-cdk-lib/aws-logs";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import { NagSuppressions } from "cdk-nag";
import type { Construct } from "constructs";

import {
  ANALYTICS_RECORD_FIELDS,
  DELIVERY_DESTINATION_NAME,
  WORKSHOP_DELIVERY_SOURCE_NAME,
} from "./analytics-constants";

export interface SalihDevWorkshopStackProps extends StackProps {
  /** The apex domain, e.g. `salih.dev`. The site is served at `workshop.<domainName>`. */
  readonly domainName: string;
  /** The salih.dev public hosted zone from the state stack. */
  readonly hostedZone: route53.IHostedZone;
}

/**
 * The Markdown alternate of a workshop-site path, or null. Every page is a
 * JavaScript app; its text is also published as Markdown (scripts/agent-files.mjs
 * in the workshop repo): `/index.md`, `/how-it-works.md`, `/playground.md`, and
 * one `/workshops/<id>.md` per workshop that covers all its lab pages.
 */
const WORKSHOP_MARKDOWN_PATHS = `
function markdownFor(uri) {
  var path = uri.replace(/\\/index\\.html$/, "/").replace(/\\/+$/, "");
  if (path === "") return "/index.md";
  if (path === "/how-it-works") return "/how-it-works.md";
  if (path === "/playground") return "/playground.md";
  var workshop = path.match(/^\\/workshops\\/([a-z0-9-]+)(\\/[a-z0-9-]+)?$/);
  return workshop ? "/workshops/" + workshop[1] + ".md" : null;
}
`;

/**
 * The viewer-request function for the workshop site. The site is a static
 * React app whose build writes a copy of `index.html` at every route
 * (`/workshops/<id>/<page>/index.html`), so a clean URL maps to that object:
 * a trailing slash gets `index.html`, and a last segment without a dot gets
 * `/index.html`. Files with an extension (assets, the WebAssembly module, the
 * CLI bundle) pass through unchanged. A request that prefers `text/markdown`
 * over HTML gets the page's Markdown alternate instead.
 */
export function workshopViewerRequestCode(): string {
  return `
${WORKSHOP_MARKDOWN_PATHS}
function qualityFor(accept, type) {
  var values = accept.toLowerCase().split(",");
  for (var index = 0; index < values.length; index += 1) {
    var parts = values[index].trim().split(";");
    if (parts[0] !== type) continue;
    for (var parameter = 1; parameter < parts.length; parameter += 1) {
      var value = parts[parameter].trim();
      if (value.indexOf("q=") === 0) {
        var quality = parseFloat(value.slice(2));
        return isNaN(quality) ? 0 : Math.max(0, Math.min(1, quality));
      }
    }
    return 1;
  }
  return 0;
}

function handler(event) {
  var request = event.request;
  var accept = request.headers.accept ? request.headers.accept.value : "";
  var markdownQuality = qualityFor(accept, "text/markdown");
  var htmlQuality = Math.max(qualityFor(accept, "text/html"), qualityFor(accept, "application/xhtml+xml"));
  var alternate = markdownFor(request.uri);
  if (alternate && markdownQuality > 0 && markdownQuality > htmlQuality) {
    request.uri = alternate;
    return request;
  }
  if (request.uri.endsWith("/")) {
    request.uri += "index.html";
  } else {
    var lastSegment = request.uri.split("/").pop();
    if (lastSegment && lastSegment.indexOf(".") === -1) {
      request.uri += "/index.html";
    }
  }
  return request;
}
`;
}

/**
 * The viewer-response function: every page and its Markdown alternate
 * advertise each other (RFC 8288 Link header: canonical HTML, alternate
 * Markdown) and the site guide for agents, and vary on Accept because the
 * same URL can answer either representation.
 */
export function workshopViewerResponseCode(domainName: string): string {
  return `
${WORKSHOP_MARKDOWN_PATHS}
function canonicalFor(uri) {
  if (uri === "/index.md") return "/";
  var md = uri.match(/^\\/(how-it-works|playground)\\.md$/);
  if (md) return "/" + md[1];
  var workshop = uri.match(/^\\/workshops\\/([a-z0-9-]+)\\.md$/);
  if (workshop) return "/workshops/" + workshop[1];
  var path = uri.replace(/\\/index\\.html$/, "");
  return path === "" ? "/" : path;
}

function handler(event) {
  var response = event.response;
  var uri = event.request.uri;
  if (response.statusCode < 200 || response.statusCode >= 400) return response;
  var isMarkdown = /\\.md$/.test(uri);
  var isPage = /(^|\\/)index\\.html$/.test(uri);
  if (!isMarkdown && !isPage) return response;
  var canonical = canonicalFor(uri);
  var markdown = isMarkdown ? uri : markdownFor(uri);
  var links = ["<https://${domainName}" + canonical + ">; rel=\\"canonical\\"; type=\\"text/html\\""];
  if (markdown) links.push("<https://${domainName}" + markdown + ">; rel=\\"alternate\\"; type=\\"text/markdown\\"");
  links.push("<https://${domainName}/llms.txt>; rel=\\"service-doc\\"; type=\\"text/plain\\"");
  response.headers.link = { value: links.join(", ") };
  response.headers.vary = { value: "Accept" };
  if (isMarkdown) response.headers["content-type"] = { value: "text/markdown; charset=utf-8" };
  return response;
}
`;
}

/**
 * workshop.salih.dev: the AWS Emulator browser workshops
 * (github.com/salihgueler/emulator-workshop). A private S3 bucket behind
 * CloudFront with origin access control, its own certificate, and alias
 * records in the salih.dev zone. Content is published from the workshop repo
 * with `aws s3 sync` and an invalidation; this stack holds no content.
 */
export class SalihDevWorkshopStack extends Stack {
  public constructor(scope: Construct, id: string, props: SalihDevWorkshopStackProps) {
    super(scope, id, props);

    const siteName = `workshop.${props.domainName}`;

    const bucket = new s3.Bucket(this, "SiteBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [{ noncurrentVersionExpiration: Duration.days(30) }],
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      versioned: true,
    });

    const certificate = new acm.Certificate(this, "Certificate", {
      domainName: siteName,
      validation: acm.CertificateValidation.fromDns(props.hostedZone),
    });

    const requestFunction = new cloudfront.Function(this, "ViewerRequest", {
      code: cloudfront.FunctionCode.fromInline(workshopViewerRequestCode()),
      comment: "Map clean workshop URLs to their index.html copy, or to Markdown for Accept: text/markdown.",
      runtime: cloudfront.FunctionRuntime.JS_2_0,
    });
    const responseFunction = new cloudfront.Function(this, "ViewerResponse", {
      code: cloudfront.FunctionCode.fromInline(workshopViewerResponseCode(siteName)),
      comment: "Advertise each page's canonical HTML, Markdown alternate and llms.txt.",
      runtime: cloudfront.FunctionRuntime.JS_2_0,
    });

    const responseHeaders = new cloudfront.ResponseHeadersPolicy(this, "ResponseHeaders", {
      // Cross-origin isolation: the full emulator build runs threads on shared memory
      // (SharedArrayBuffer), which browsers allow only on an isolated page. Every file the
      // site loads is its own, so require-corp blocks nothing.
      customHeadersBehavior: {
        customHeaders: [
          { header: "Cross-Origin-Opener-Policy", value: "same-origin", override: true },
          { header: "Cross-Origin-Embedder-Policy", value: "require-corp", override: true },
        ],
      },
      securityHeadersBehavior: {
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          override: true,
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
        },
        strictTransportSecurity: {
          accessControlMaxAge: Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
      },
    });

    const distribution = new cloudfront.Distribution(this, "Distribution", {
      certificate,
      comment: siteName,
      defaultBehavior: {
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        compress: true,
        functionAssociations: [
          { eventType: cloudfront.FunctionEventType.VIEWER_REQUEST, function: requestFunction },
          { eventType: cloudfront.FunctionEventType.VIEWER_RESPONSE, function: responseFunction },
        ],
        origin: origins.S3BucketOrigin.withOriginAccessControl(bucket),
        responseHeadersPolicy: responseHeaders,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: "index.html",
      domainNames: [siteName],
      enableIpv6: true,
      // An unknown path gets the app shell with a 404 status, and the app's
      // router renders its not-found page.
      errorResponses: [403, 404].map((httpStatus) => ({
        httpStatus,
        responseHttpStatus: 404,
        responsePagePath: "/index.html",
        ttl: Duration.minutes(5),
      })),
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
    });

    for (const [suffix, Record] of [
      ["Ipv4", route53.ARecord],
      ["Ipv6", route53.AaaaRecord],
    ] as const) {
      new Record(this, `${suffix}Alias`, {
        recordName: siteName,
        target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
        zone: props.hostedZone,
      });
    }

    // Statistics: the same privacy-filtered CloudFront access logs salih.dev
    // keeps, delivered to the delivery stack's analytics bucket through its
    // existing log delivery destination, so the same Athena table and dashboard
    // queries cover both sites (rows are told apart by their host). That
    // bucket's policy admits this delivery source by name.
    const stack = Stack.of(this);
    const deliverySource = new logs.CfnDeliverySource(this, "AnalyticsDeliverySource", {
      logType: "ACCESS_LOGS",
      name: WORKSHOP_DELIVERY_SOURCE_NAME,
      resourceArn: distribution.distributionArn,
    });
    const delivery = new logs.CfnDelivery(this, "AnalyticsDelivery", {
      deliveryDestinationArn: stack.formatArn({
        region: "us-east-1",
        resource: `delivery-destination:${DELIVERY_DESTINATION_NAME}`,
        service: "logs",
      }),
      deliverySourceName: WORKSHOP_DELIVERY_SOURCE_NAME,
      recordFields: ANALYTICS_RECORD_FIELDS,
    });
    delivery.addDependency(deliverySource);

    new CfnOutput(this, "SiteUrl", { value: `https://${siteName}/` });
    new CfnOutput(this, "SiteBucketName", {
      description: "Publish target: aws s3 sync web/dist s3://<this>/ --delete",
      value: bucket.bucketName,
    });
    new CfnOutput(this, "DistributionId", {
      description: "Invalidate after a publish.",
      value: distribution.distributionId,
    });

    NagSuppressions.addResourceSuppressions(bucket, [
      {
        id: "AwsSolutions-S1",
        reason:
          "The bucket is a private CloudFront origin holding a static build; S3 access logs would only record CloudFront's own reads.",
      },
    ]);
    NagSuppressions.addResourceSuppressions(distribution, [
      {
        id: "AwsSolutions-CFR1",
        reason: "The workshops are intentionally public worldwide.",
      },
      {
        id: "AwsSolutions-CFR2",
        reason:
          "The distribution serves static files from a private OAC origin with no backend; AWS WAF is not justified for this low-traffic site.",
      },
      {
        id: "AwsSolutions-CFR3",
        reason:
          "CloudFront standard metrics are sufficient; request logs are omitted to minimize retained visitor data and cost.",
      },
    ]);
  }
}
