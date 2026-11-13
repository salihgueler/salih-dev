import {
  CfnOutput,
  Duration,
  Fn,
  RemovalPolicy,
  Stack,
  type StackProps,
} from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as kms from "aws-cdk-lib/aws-kms";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as s3 from "aws-cdk-lib/aws-s3";
import { NagSuppressions } from "cdk-nag";
import type { Construct } from "constructs";

export interface SalihDevStateStackProps extends StackProps {
  readonly domainName: string;
}

export class SalihDevStateStack extends Stack {
  public readonly contentBucket: s3.Bucket;
  public readonly hostedZone: route53.PublicHostedZone;
  public readonly readerCountsTable: dynamodb.TableV2;
  public readonly commentsTable: dynamodb.TableV2;
  public readonly talkLiveTable: dynamodb.TableV2;

  public constructor(
    scope: Construct,
    id: string,
    props: SalihDevStateStackProps,
  ) {
    super(scope, id, props);

    this.contentBucket = new s3.Bucket(this, "ContentBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [
        {
          noncurrentVersionExpiration: Duration.days(90),
        },
        {
          expiration: Duration.days(1),
          prefix: "talks/pending/",
        },
      ],
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      versioned: true,
    });

    // Reader counts ("reading now" and "read so far") for blog posts. One
    // partition per post; `now#` rows expire after 75 s and `read#` rows after
    // a year, through TTL on `expiresAt`. TTL deletes within days, so the code
    // filters on `expiresAt` itself. See .kiro/specs/reader-counts/design.md.
    this.readerCountsTable = new dynamodb.TableV2(this, "ReaderCounts", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      removalPolicy: RemovalPolicy.RETAIN,
    });
    NagSuppressions.addResourceSuppressions(this.readerCountsTable, [
      {
        id: "AwsSolutions-DDB3",
        reason:
          "Reader counts are a public, approximate signal that rebuilds itself from new visits; point-in-time recovery would cost more than the data is worth.",
      },
    ]);

    // Blog comments, held for moderation (comments feature). Pending comments
    // and rate-limit rows expire through TTL on `expiresAt`; approved comments
    // have no TTL and stay until removed. Retained: approved comments are
    // content and can't be rebuilt. See .kiro/specs/comments/design.md.
    this.commentsTable = new dynamodb.TableV2(this, "Comments", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // Live talk state: the slide on screen, check-in answers and reactions
    // (talk-live feature). Answers and cooldowns expire through TTL on
    // `expiresAt`; the talk's position row has no TTL.
    this.talkLiveTable = new dynamodb.TableV2(this, "TalkLive", {
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: "expiresAt",
      removalPolicy: RemovalPolicy.RETAIN,
    });
    NagSuppressions.addResourceSuppressions(this.talkLiveTable, [
      {
        id: "AwsSolutions-DDB3",
        reason:
          "Live talk answers and reactions are anonymous, short-lived counts for one session; point-in-time recovery would cost more than the data is worth.",
      },
    ]);

    this.hostedZone = new route53.PublicHostedZone(this, "HostedZone", {
      zoneName: props.domainName,
    });
    this.hostedZone.applyRemovalPolicy(RemovalPolicy.RETAIN);

    // --- DNSSEC (DNS-AID asks for a signed discovery zone) ---
    // Route 53 signs the zone with a key-signing key backed by this KMS key.
    // Signing is harmless until the DS record is published at the registrar
    // (Squarespace): only then do validating resolvers enforce it. After that,
    // disabling or deleting this key breaks resolution of salih.dev, so it is
    // retained and must never be scheduled for deletion while the DS record
    // exists (DEPLOY.md, DNSSEC section).
    const dnssecKey = new kms.Key(this, "DnssecSigningKey", {
      description: "Route 53 DNSSEC key-signing key for the salih.dev zone.",
      keySpec: kms.KeySpec.ECC_NIST_P256,
      keyUsage: kms.KeyUsage.SIGN_VERIFY,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    NagSuppressions.addResourceSuppressions(dnssecKey, [
      {
        id: "AwsSolutions-KMS5",
        reason:
          "Route 53 DNSSEC requires an asymmetric ECC_NIST_P256 key, and KMS cannot rotate asymmetric keys. Rotation is a KSK rollover in Route 53.",
      },
    ]);
    this.hostedZone.enableDnssec({
      kmsKey: dnssecKey,
      keySigningKeyName: "salihdevksk",
    });

    // --- DNS for AI Discovery (DNS-AID) ---
    // The organization index and the MCP agent both point at the site itself;
    // agents find the details in /.well-known/ai-catalog.json and
    // /.well-known/mcp/server-card.json.
    new route53.SvcbRecord(this, "AgentIndexRecord", {
      zone: this.hostedZone,
      recordName: `_index._agents.${props.domainName}`,
      ttl: Duration.hours(1),
      values: [
        route53.SvcbRecordValue.service({
          priority: 1,
          targetName: `${props.domainName}.`,
          alpn: [route53.Alpn.H3, route53.Alpn.H2],
          port: 443,
          mandatory: ["alpn", "port"],
        }),
      ],
    });
    new route53.SvcbRecord(this, "AgentMcpRecord", {
      zone: this.hostedZone,
      recordName: `_mcp._agents.${props.domainName}`,
      ttl: Duration.hours(1),
      values: [
        route53.SvcbRecordValue.service({
          priority: 1,
          targetName: `${props.domainName}.`,
          alpn: [route53.Alpn.of("mcp"), route53.Alpn.H3, route53.Alpn.H2],
          port: 443,
          mandatory: ["alpn", "port"],
        }),
      ],
    });
    // ARD's DNS pointer to the capability manifest.
    new route53.TxtRecord(this, "AgentCatalogRecord", {
      zone: this.hostedZone,
      recordName: `_catalog._agents.${props.domainName}`,
      ttl: Duration.hours(1),
      values: [`url=https://${props.domainName}/.well-known/ai-catalog.json`],
    });

    NagSuppressions.addResourceSuppressions(this.contentBucket, [
      {
        id: "AwsSolutions-S1",
        reason:
          "The private content bucket is accessed only by the publisher role. CodeBuild logs all synchronization activity, so S3 request logging would duplicate operational data.",
      },
    ]);

    new CfnOutput(this, "HostedZoneId", {
      value: this.hostedZone.hostedZoneId,
    });
    new CfnOutput(this, "HostedZoneNameServers", {
      description:
        "Set these nameservers at Squarespace only after copying every existing DNS record.",
      value: this.hostedZone.hostedZoneNameServers
        ? Fn.join(",", this.hostedZone.hostedZoneNameServers)
        : "Available after deployment",
    });
    new CfnOutput(this, "ContentBucketName", {
      value: this.contentBucket.bucketName,
    });
  }
}
