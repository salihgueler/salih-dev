# Deploy salih.dev to AWS

This runbook creates a fresh deployment in the `starter-home` AWS project. It
uses the CloudFront-provided hostname and does not create or modify ACM,
Route 53, registrar, or DNS resources. Deployment creates billable resources
and requires explicit approval after the CDK diff.

## 1. Verify locally

```sh
npm ci
npm test
npm run check
npm run build
npm run verify:build

cd infra
npm ci
npm run build
npm test
npm run synth
```

## 2. Authenticate and verify

The project is locked to its selected Region, `eu-north-1`. Credentials from
`aws login` expire after 12 hours; `--mcp` can renew them without browser
interaction during its 90-day authorization period.

```sh
aws login --mcp --profile starter-home
export AWS_PROFILE=starter-home
export CDK_DEFAULT_REGION=eu-north-1
aws sts get-caller-identity --profile starter-home
export CDK_DEFAULT_ACCOUNT="$(
  aws sts get-caller-identity \
    --profile starter-home \
    --query Account \
    --output text
)"
```

Stop if the returned project is not the intended `starter-home` project. The
CDK bootstrap version can be checked without making changes:

```sh
aws ssm get-parameter \
  --profile starter-home \
  --region eu-north-1 \
  --name /cdk-bootstrap/hnb659fds/version \
  --query Parameter.Value \
  --output text
```

Bootstrap only if that parameter is absent or below the required version:

```sh
cd infra
npx cdk bootstrap \
  "aws://${CDK_DEFAULT_ACCOUNT}/${CDK_DEFAULT_REGION}" \
  --profile starter-home
```

## 3. Review the fresh deployment

Run a strict read-only diff before requesting deployment approval:

```sh
cd infra
npx cdk diff SalihDevState SalihDevDelivery \
  --profile starter-home \
  --strict \
  --no-change-set
```

The diff must not contain ACM, Route 53, Athena, Glue, Lambda@Edge, or resources
in a Region other than `eu-north-1`. CloudFront and CloudFront Functions are
global resources.

## 4. Deploy retained state

After explicit approval:

```sh
cd infra
npx cdk deploy SalihDevState \
  --profile starter-home \
  --strict
```

Record `ContentBucketName`. The bucket is private, versioned, retained, and
termination-protected.

## 5. Deploy delivery

```sh
cd infra
npx cdk deploy SalihDevDelivery \
  --profile starter-home \
  --strict
```

Record `CloudFrontUrl`, `DistributionId`, `PublisherProjectName`,
`BuildAlarmTopicArn`, `OperationsDashboardName`,
`HomepageCheckFunctionName`, and `HomepageCheckScheduleName`.

## 6. Run the initial publication

Use the `PublisherProjectName` output:

```sh
BUILD_ID="$(
  aws codebuild start-build \
    --profile starter-home \
    --region eu-north-1 \
    --project-name <publisher-project-name> \
    --query build.id \
    --output text
)"
aws codebuild batch-get-builds \
  --profile starter-home \
  --region eu-north-1 \
  --ids "$BUILD_ID"
```

The build must reach `SUCCEEDED`. Its log group is
`/aws/codebuild/salih-dev-publisher`.

## 7. Verify the CloudFront endpoint

Set `CLOUDFRONT_URL` to the `CloudFrontUrl` output:

```sh
export CLOUDFRONT_URL=https://<distribution>.cloudfront.net

curl -fsSI "$CLOUDFRONT_URL/"
curl -fsSI -H 'Accept: text/markdown' "$CLOUDFRONT_URL/"
diff \
  <(curl -fsS -H 'Accept: text/markdown' "$CLOUDFRONT_URL/about/") \
  <(curl -fsS "$CLOUDFRONT_URL/about.md")
curl -fsSI "$CLOUDFRONT_URL/llms.txt"
curl -fsSI "$CLOUDFRONT_URL/llms-full.txt"
curl -fsSI "$CLOUDFRONT_URL/api/catalog.json"
curl -fsSI "$CLOUDFRONT_URL/api/openapi.json"
curl -fsSI "$CLOUDFRONT_URL/.well-known/agent-readiness.json"
curl -fsSI "$CLOUDFRONT_URL/.well-known/mcp/server-card.json"
curl -fsSI "$CLOUDFRONT_URL/.well-known/skills/index.json"
curl -fsSI "$CLOUDFRONT_URL/skills/read-salih-dev/SKILL.md"
curl -fsSI "$CLOUDFRONT_URL/rss.xml"
curl -fsSI "$CLOUDFRONT_URL/sitemap.xml"
```

Negotiated HTML and Markdown responses must include `Content-Signal`, `Link`,
and `Vary: Accept`. Canonical links intentionally continue to identify
`https://salih.dev`.

## 8. Operations and rollback

The `salih-dev-operations` dashboard contains selected-Region homepage-check
metrics. EventBridge invokes the lightweight Lambda check every 15 minutes.
Build and homepage-check alarms publish to `BuildAlarmTopicArn`.

```sh
aws cloudwatch get-dashboard \
  --profile starter-home \
  --region eu-north-1 \
  --dashboard-name salih-dev-operations
aws lambda get-function-configuration \
  --profile starter-home \
  --region eu-north-1 \
  --function-name <homepage-check-function-name>
aws events describe-rule \
  --profile starter-home \
  --region eu-north-1 \
  --name <homepage-check-schedule-name>
aws cloudwatch describe-alarms \
  --profile starter-home \
  --region eu-north-1 \
  --alarm-name-prefix SalihDevDelivery
```

Manually rerun synchronization with `aws codebuild start-build`. Inspect the
scheduler DLQ and CodeBuild logs when publication fails. Roll back site content
by restoring previous S3 object versions or publishing a previously verified
source revision. The retained buckets survive stack deletion; never delete them
or disable termination protection without explicit approval.
