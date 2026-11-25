import test from "node:test";

import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { SalihDevSamplesStack } from "../lib/samples-stack";
import { SalihDevStateStack } from "../lib/state-stack";

function createSamples() {
  const app = new App();
  const env = { account: "111111111111", region: "us-east-1" };
  const state = new SalihDevStateStack(app, "State", { domainName: "salih.dev", env });
  const samples = new SalihDevSamplesStack(app, "Samples", {
    domainName: "salih.dev",
    env,
    hostedZone: state.hostedZone,
  });
  return Template.fromStack(samples);
}

test("the samples bucket is private and only CloudFront reads it", () => {
  const template = createSamples();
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

test("the distribution serves only samples.salih.dev over HTTPS", () => {
  const template = createSamples();
  template.hasResourceProperties("AWS::CloudFront::Distribution", {
    DistributionConfig: Match.objectLike({
      Aliases: ["samples.salih.dev"],
      DefaultCacheBehavior: Match.objectLike({ ViewerProtocolPolicy: "redirect-to-https" }),
    }),
  });
  template.hasResourceProperties("AWS::CertificateManager::Certificate", {
    DomainName: "samples.salih.dev",
    ValidationMethod: "DNS",
  });
  for (const type of ["A", "AAAA"]) {
    template.hasResourceProperties("AWS::Route53::RecordSet", {
      Name: "samples.salih.dev.",
      Type: type,
    });
  }
});
