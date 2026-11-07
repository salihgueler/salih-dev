// Runs the talk upload start handler against AWS Emulator instead of a stubbed
// S3 client, then reads the staged request back to check what was stored.
//
//   npm run test:emulator     (from infra/, starts and stops AWS Emulator)
//
// The file name has no .test.ts suffix, so `npm test` does not pick it up.
//
// The handler's module-level `new S3Client({})` is unchanged. The SDK reads the
// endpoint, Region, certificate and keys from the files AWS Emulator writes.
import assert from "node:assert/strict";
import test from "node:test";

import {
  CreateBucketCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
} from "@aws-sdk/client-s3";
import type {
  APIGatewayProxyEventV2WithIAMAuthorizer,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";

import { handler as startHandler } from "../../functions/talk-upload-start";

const EDITOR_ARN = "arn:aws:iam::000000000000:user/emulator";
const invokeStart = startHandler as (
  event: APIGatewayProxyEventV2WithIAMAuthorizer,
) => Promise<APIGatewayProxyStructuredResultV2>;

// These tests create buckets and objects, so refuse to run against anything
// but the config file AWS Emulator writes at startup.
if (!(process.env.AWS_CONFIG_FILE ?? "").includes("/.aws/emulator/")) {
  throw new Error("Run with npm run test:emulator so the tests use AWS Emulator.");
}

function startEvent(body: string): APIGatewayProxyEventV2WithIAMAuthorizer {
  return {
    version: "2.0",
    routeKey: "POST /v1/talks/uploads",
    rawPath: "/v1/talks/uploads",
    rawQueryString: "",
    headers: {},
    requestContext: {
      accountId: "000000000000",
      apiId: "emulator-api",
      authorizer: {
        iam: {
          accessKey: "EMULATOR",
          accountId: "000000000000",
          callerId: "emulator",
          cognitoIdentity: null,
          principalOrgId: null,
          userArn: EDITOR_ARN,
          userId: "emulator",
        },
      },
      domainName: "api.example.test",
      domainPrefix: "api",
      http: {
        method: "POST",
        path: "/v1/talks/uploads",
        protocol: "HTTP/1.1",
        sourceIp: "127.0.0.1",
        userAgent: "emulator-test",
      },
      requestId: "emulator-start",
      routeKey: "POST /v1/talks/uploads",
      stage: "$default",
      time: "01/Jan/2026:00:00:00 +0000",
      timeEpoch: 1_767_225_600_000,
    },
    body,
    isBase64Encoded: false,
  } as unknown as APIGatewayProxyEventV2WithIAMAuthorizer;
}

test("stages a talk upload with its tags and source code link", async () => {
  const s3 = new S3Client({});
  const bucket = `talks-${Date.now()}-${process.pid}`;
  await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  process.env.CONTENT_BUCKET_NAME = bucket;
  process.env.CONTENT_ALLOWED_CALLER_ARNS = EDITOR_ARN;

  const metadata = {
    title: "Emulators in CI",
    eventName: "Integration Conference",
    date: "2026-06-18",
    location: "Berlin, Germany",
    eventUrl: "https://example.com/emulators-in-ci",
    eventTypes: ["Session"],
    tags: ["AWS Emulator", "Testing"],
    sourceCodeUrl: "https://github.com/salihgueler/aws-emulator-ci-sample",
    draft: false,
  };

  const response = await invokeStart(startEvent(JSON.stringify({ metadata })));
  assert.equal(response.statusCode, 201, String(response.body));

  // Read back what the handler actually stored, instead of trusting a stub.
  const listed = await s3.send(new ListObjectsV2Command({ Bucket: bucket }));
  const key = listed.Contents?.map((o) => o.Key).find((k) => k?.endsWith(".upload.json"));
  assert.ok(key, "expected one staged upload request in the bucket");
  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const staged = JSON.parse(await object.Body!.transformToString()) as {
    metadata?: { tags?: string[]; sourceCodeUrl?: string };
  };

  assert.deepEqual(staged.metadata?.tags, ["AWS Emulator", "Testing"]);
  assert.equal(staged.metadata?.sourceCodeUrl, metadata.sourceCodeUrl);
});
