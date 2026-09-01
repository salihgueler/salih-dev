import assert from "node:assert/strict";
import test from "node:test";

import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { SalihDevDeliveryStack } from "../lib/delivery-stack";
import { SalihDevStateStack } from "../lib/state-stack";

function createStacks() {
  const app = new App();
  const env = { account: "111111111111", region: "eu-north-1" };
  const state = new SalihDevStateStack(app, "State", {
    env,
  });
  const delivery = new SalihDevDeliveryStack(app, "Delivery", {
    contentBucket: state.contentBucket,
    domainName: "salih.dev",
    env,
  });
  return {
    state: Template.fromStack(state),
    delivery: Template.fromStack(delivery),
  };
}

test("creates retained private versioned storage", () => {
  const { state } = createStacks();

  state.resourceCountIs("AWS::S3::Bucket", 1);
  state.allResourcesProperties("AWS::S3::Bucket", {
    BucketEncryption: {
      ServerSideEncryptionConfiguration: [
        {
          ServerSideEncryptionByDefault: {
            SSEAlgorithm: "AES256",
          },
        },
      ],
    },
    PublicAccessBlockConfiguration: {
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    },
    VersioningConfiguration: {
      Status: "Enabled",
    },
  });
  state.resourceCountIs("AWS::Route53::HostedZone", 0);
});

test("creates static delivery and daily publishing resources", () => {
  const { delivery } = createStacks();

  delivery.resourceCountIs("AWS::CloudFront::Distribution", 1);
  delivery.resourceCountIs("AWS::CloudFront::Function", 2);
  delivery.resourceCountIs("AWS::CodeBuild::Project", 1);
  delivery.hasResourceProperties("AWS::CodeBuild::Project", {
    Environment: Match.objectLike({
      ComputeType: "BUILD_GENERAL1_SMALL",
      Type: "LINUX_CONTAINER",
    }),
  });
  delivery.resourceCountIs("AWS::Scheduler::Schedule", 1);
  delivery.resourceCountIs("AWS::SQS::Queue", 1);
  delivery.hasResourceProperties("AWS::Scheduler::Schedule", {
    ScheduleExpression: "cron(15 3 * * ? *)",
    FlexibleTimeWindow: {
      Mode: "OFF",
    },
    Target: Match.objectLike({
      RetryPolicy: {
        MaximumEventAgeInSeconds: 3600,
        MaximumRetryAttempts: 2,
      },
    }),
  });
});

test("uses a private S3 origin and the CloudFront hostname", () => {
  const { delivery } = createStacks();

  delivery.hasResourceProperties("AWS::CloudFront::Distribution", {
    DistributionConfig: Match.objectLike({
      Aliases: Match.absent(),
      Enabled: true,
      HttpVersion: "http2and3",
      IPV6Enabled: true,
      ViewerCertificate: Match.absent(),
    }),
  });
  delivery.resourceCountIs("AWS::CertificateManager::Certificate", 0);
  delivery.resourceCountIs("AWS::Route53::RecordSet", 0);
  delivery.resourceCountIs("AWS::Athena::WorkGroup", 0);
  delivery.resourceCountIs("AWS::Glue::Database", 0);
});

test("includes agent-friendly edge behavior", () => {
  const { delivery } = createStacks();
  const functions = delivery.findResources("AWS::CloudFront::Function");
  const joinedCode = Object.values(functions)
    .map((resource) => JSON.stringify(resource.Properties.FunctionCode))
    .join("\n");

  assert.match(joinedCode, /text\/markdown/);
  assert.match(joinedCode, /Content-Signal|canonical/);
  assert.match(joinedCode, /api\/catalog\.json/);
  delivery.hasResourceProperties("AWS::CloudFront::ResponseHeadersPolicy", {
    ResponseHeadersPolicyConfig: Match.objectLike({
      CustomHeadersConfig: {
        Items: [
          {
            Header: "Content-Signal",
            Override: true,
            Value: "search=yes, ai-input=yes, ai-train=no",
          },
        ],
      },
    }),
  });
});
