import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import { NagSuppressions } from "cdk-nag";
import type { Construct } from "constructs";

export interface SalihDevWorkshopStackProps extends StackProps {
  /** The apex domain, e.g. `salih.dev`. The site is served at `workshop.<domainName>`. */
  readonly domainName: string;
  /** The salih.dev public hosted zone from the state stack. */
  readonly hostedZone: route53.IHostedZone;
}

/**
 * The viewer-request function for the workshop site. The site is a static
 * React app whose build writes a copy of `index.html` at every route
 * (`/workshops/<id>/<page>/index.html`), so a clean URL maps to that object:
 * a trailing slash gets `index.html`, and a last segment without a dot gets
 * `/index.html`. Files with an extension (assets, the WebAssembly module, the
 * CLI bundle) pass through unchanged.
 */
export function workshopViewerRequestCode(): string {
  return `
function handler(event) {
  var request = event.request;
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
      comment: "Map clean workshop URLs to the index.html copy the build writes at each route.",
      runtime: cloudfront.FunctionRuntime.JS_2_0,
    });

    const responseHeaders = new cloudfront.ResponseHeadersPolicy(this, "ResponseHeaders", {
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
