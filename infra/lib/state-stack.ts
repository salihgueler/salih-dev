import {
  CfnOutput,
  Duration,
  RemovalPolicy,
  Stack,
  type StackProps,
} from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import { NagSuppressions } from "cdk-nag";
import type { Construct } from "constructs";

export class SalihDevStateStack extends Stack {
  public readonly contentBucket: s3.Bucket;

  public constructor(
    scope: Construct,
    id: string,
    props: StackProps,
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
      ],
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: RemovalPolicy.RETAIN,
      versioned: true,
    });

    NagSuppressions.addResourceSuppressions(this.contentBucket, [
      {
        id: "AwsSolutions-S1",
        reason:
          "The private content bucket is accessed only by the publisher role. CodeBuild logs all synchronization activity, so S3 request logging would duplicate operational data.",
      },
    ]);

    new CfnOutput(this, "ContentBucketName", {
      value: this.contentBucket.bucketName,
    });
  }
}
