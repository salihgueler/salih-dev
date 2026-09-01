# AWS deployment plan

## Architecture decision

The site is deployed as a static Astro build because its pages are public,
content changes at most daily, and no request-specific rendering is required.
The target is the `starter-home` AWS project in its selected Region,
`eu-north-1`.

The architecture uses:

- Amazon S3 for a private, versioned website origin.
- Amazon CloudFront with origin access control and its generated HTTPS hostname.
- CloudFront Functions for clean URLs, Markdown negotiation, and representation
  headers.
- A separate, private, retained S3 bucket for normalized content, copied
  banners, and synchronization state.
- AWS CodeBuild with small on-demand Linux compute for synchronization and
  static builds.
- Amazon EventBridge Scheduler for the daily trigger.
- Amazon SQS as the scheduler dead-letter queue.
- CloudWatch and Amazon SNS for build and availability alarms.
- EventBridge and an arm64 Lambda function for a 15-minute homepage HTTP status
  and title check without a browser runtime.

All Regional resources are created in `eu-north-1`. CloudFront and CloudFront
Functions are global. The deployment intentionally excludes ACM, Route 53,
registrar changes, DNS records, Lambda@Edge, Athena, Glue, CloudFront request
logging, and cross-Region CloudFront alarms.

The private S3 origin remains protected by Block Public Access and is readable
only through CloudFront origin access control. The serving path has no
container, public bucket, or permanently running server.

## Daily DEV synchronization

EventBridge Scheduler invokes CodeBuild `StartBuild` every day at 03:15 UTC.
Scheduler retries twice for up to one hour and sends undeliverable events to an
encrypted SQS dead-letter queue.

The build downloads the versioned synchronization manifest, normalized
Markdown, and existing banners from the private content bucket. The sync script
lists published posts from DEV, compares article IDs and edit timestamps, and
fetches details only for new or changed posts. Known posts retain reviewed
category and summary metadata.

For new or changed articles, the importer validates and downloads the DEV banner
to a deterministic local path. Generated frontmatter continues to use
`https://salih.dev/images/blog/...`; the CloudFront deployment is an AWS
endpoint, while `salih.dev` remains the canonical content identity.

After synchronization, CodeBuild runs tests and Astro diagnostics, builds the
site, updates the private website bucket, and invalidates CloudFront.
Publication stops if any validation or build command fails.

## Deployment sequence

1. Run the complete local application and infrastructure validation gate.
2. Authenticate `starter-home` and verify its project identity and
   `eu-north-1` selected Region.
3. Confirm CDK bootstrap version 32 or newer.
4. Run strict no-change-set diffs for both stacks.
5. Review the resources and estimated cost, then obtain explicit approval.
6. Deploy `SalihDevState` to create retained content storage.
7. Deploy `SalihDevDelivery` to create the private origin, CloudFront
   distribution, publisher, scheduler, DLQ, alarms, and homepage checker.
8. Start the first CodeBuild publication manually.
9. Verify the generated CloudFront URL and agent-readiness behavior.
10. Confirm the next scheduled build and homepage checks succeed.

No domain or DNS phase is part of this deployment.

## Acceptance criteria

The deployment is complete when:

1. Both CloudFormation stacks reach `CREATE_COMPLETE`.
2. The initial CodeBuild publication reaches `SUCCEEDED`.
3. Canonical HTML pages return through the CloudFront hostname.
4. `Accept: text/markdown` matches the companion `.md` representation.
5. Negotiated responses include `Vary: Accept`, canonical and alternate `Link`
   headers, and `Content-Signal: search=yes, ai-input=yes, ai-train=no`.
6. `/llms.txt`, `/llms-full.txt`, `/api/catalog.json`, `/api/openapi.json`,
   `/.well-known/agent-readiness.json`, RSS, sitemap, robots, WebMCP, MCP
   status, and the public skill are available.
7. The scheduled homepage checker reports success.
8. No request analytics, client identifiers, or browser storage are introduced.

The exact commands are maintained in `DEPLOY.md`.

## Estimated monthly cost

Assumptions: 100,000 viewer requests, 10 GB transfer, 2 GB combined S3 storage,
31 daily builds of no more than 180 seconds on small Linux compute, and a
15-minute arm64 Lambda homepage check. Prices are estimates for August 2026 and
exclude tax.

| Service | Likely with ongoing allowances | Conservative paid usage |
| --- | ---: | ---: |
| CloudFront transfer and requests | $0.00 | about $0.95 |
| S3 storage and requests | about $0.05 | about $0.05 |
| CodeBuild small Linux compute, 93 minutes | $0.00 | about $0.47 |
| EventBridge schedules and rules | $0.00 | less than $0.01 |
| SQS dead-letter queue | $0.00 | less than $0.01 |
| CloudWatch logs, dashboard, alarms, and SNS | about $0.01 | about $3.50 |
| Scheduled arm64 Lambda homepage check | $0.00 | less than $0.01 |
| **Estimated total** | **about $0.06/month** | **about $5.00/month** |

The likely estimate assumes the dashboard and alarm metrics remain within
account-level allowances. Actual charges depend on traffic, retained objects,
build duration, and allowances already consumed by other workloads.

Pricing references:

- <https://aws.amazon.com/cloudfront/pricing/>
- <https://aws.amazon.com/codebuild/pricing/>
- <https://aws.amazon.com/s3/pricing/>
- <https://aws.amazon.com/eventbridge/pricing/>
- <https://aws.amazon.com/lambda/pricing/>
- <https://aws.amazon.com/cloudwatch/pricing/>

## Operational tradeoffs

- The CloudFront hostname is suitable for deployment verification but does not
  replace the canonical `salih.dev` domain.
- CloudFront's generated hostname uses the default viewer certificate, whose
  minimum TLS policy cannot be customized. Modern clients negotiate current
  TLS, but disabling legacy protocol support requires a custom domain and ACM
  certificate.
- CloudFront request logs are disabled. This avoids retaining visitor-level
  records and avoids cross-Region log-delivery resources in a Region-locked
  project.
- CloudFront error alarms are omitted because CloudFront metrics live in
  `us-east-1`; the selected-Region scheduled homepage checker provides direct
  availability coverage instead.
- The homepage checker validates HTTP status and the expected title without a
  browser runtime. It does not validate client-side rendering or capture
  screenshots.
- AWS WAF is not provisioned because the origin is private and the site has no
  dynamic request-processing backend.
- CodeBuild uses AWS-managed encryption instead of a customer-managed KMS key,
  avoiding a recurring key charge.
- The current `aws-cdk-lib@2.262.1` package bundles
  `brace-expansion@5.0.7`, which npm reports under
  `GHSA-mh99-v99m-4gvg`. This dependency runs only while synthesizing
  infrastructure and is not deployed to the site or publisher.
