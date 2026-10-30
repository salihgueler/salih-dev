import { CfnOutput, Duration, Expiration, Stack } from "aws-cdk-lib";
import * as appsync from "aws-cdk-lib/aws-appsync";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import { Construct } from "constructs";

import {
  answersHandlerCode,
  reactionsHandlerCode,
  slidesHandlerCode,
} from "./talk-live-handler-code";

export interface TalkLiveEventsProps {
  /** The live talk table from the state stack; answers are stored there. */
  readonly table: dynamodb.ITableV2;
}

/**
 * The live talk's real-time channel (talk-live feature, DEPLOY.md section 14):
 * an AppSync Event API. Phones keep one WebSocket open and AppSync pushes every
 * change to them, so no Lambda runs per phone or per request.
 *
 * - `/slides/<talk>`: where the talk is. Publish needs IAM, which only the
 *   presenter's laptop (`npm run talk:present`) has; anyone subscribes with
 *   the public API key.
 * - `/answers/<talk>`: check-in answers. Anyone with the API key publishes; the
 *   handler validates each one and stores it in the table before the screens
 *   get it.
 * - `/reactions/<talk>`: the drawn reactions. Validated, broadcast, not stored.
 *
 * The API key is public by design: it ships in the join page.
 */
export class TalkLiveEvents extends Construct {
  readonly api: appsync.EventApi;
  readonly apiKey: string;
  readonly httpUrl: string;
  readonly realtimeUrl: string;

  constructor(scope: Construct, id: string, props: TalkLiveEventsProps) {
    super(scope, id);

    this.api = new appsync.EventApi(this, "Api", {
      apiName: "salih-dev-talk-live",
      authorizationConfig: {
        authProviders: [
          {
            authorizationType: appsync.AppSyncAuthorizationType.API_KEY,
            apiKeyConfig: {
              name: "phones",
              description: "Public key for the live talk join page. Every deploy moves the expiry a year out.",
              // AppSync allows at most 365 days; 364 leaves room for the time
              // between synth and deploy.
              expires: Expiration.after(Duration.days(364)),
            },
          },
          { authorizationType: appsync.AppSyncAuthorizationType.IAM },
        ],
        connectionAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY],
        defaultPublishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
        defaultSubscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY],
      },
      // No AppSync log group: handler rejections come back to the publisher
      // as publish errors, which the pages show.
    });

    const apiKey = this.api.apiKeys.phones;
    if (apiKey === undefined) throw new Error("The talk-live API key was not created.");
    this.apiKey = apiKey.attrApiKey;
    this.httpUrl = `https://${this.api.httpDns}/event`;
    this.realtimeUrl = `wss://${this.api.realtimeDns}/event/realtime`;

    // The answers handler only writes rows (BatchPutItem). The data source's
    // own grant would be read-write on the whole table, so it gets an
    // immutable view of a role that holds exactly the write actions.
    const answersRole = new iam.Role(this, "AnswersRole", {
      assumedBy: new iam.ServicePrincipal("appsync.amazonaws.com", {
        conditions: {
          StringEquals: { "aws:SourceAccount": Stack.of(this).account },
        },
      }),
      description: "Stores live talk answers from the AppSync answers handler.",
    });
    answersRole.addToPolicy(
      new iam.PolicyStatement({
        actions: ["dynamodb:BatchWriteItem", "dynamodb:PutItem"],
        resources: [props.table.tableArn],
      }),
    );
    const answersSource = new appsync.AppSyncDynamoDbDataSource(this, "Answers", {
      api: this.api,
      // An imported reference: the data source's built-in read-write grant
      // would otherwise try a resource policy on the state stack's table (a
      // cross-stack cycle). With the immutable role it grants nothing, so the
      // role above holds the only permissions.
      table: dynamodb.Table.fromTableAttributes(this, "AnswersTable", {
        tableArn: props.table.tableArn,
      }),
      serviceRole: iam.Role.fromRoleArn(this, "AnswersRoleView", answersRole.roleArn, {
        mutable: false,
      }),
    });

    this.api.addChannelNamespace("slides", {
      code: appsync.Code.fromInline(slidesHandlerCode()),
    });
    this.api.addChannelNamespace("answers", {
      code: appsync.Code.fromInline(answersHandlerCode(props.table.tableName)),
      publishHandlerConfig: { dataSource: answersSource },
      authorizationConfig: {
        publishAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY],
      },
    });
    this.api.addChannelNamespace("reactions", {
      code: appsync.Code.fromInline(reactionsHandlerCode()),
      authorizationConfig: {
        publishAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY],
      },
    });

    const stack = Stack.of(this);
    new CfnOutput(stack, "TalkLiveHttpUrl", { value: this.httpUrl });
    new CfnOutput(stack, "TalkLiveRealtimeUrl", { value: this.realtimeUrl });
    new CfnOutput(stack, "TalkLiveApiKey", {
      description: "Public: it ships in the join page.",
      value: this.apiKey,
    });
    new CfnOutput(stack, "TalkLiveTableName", { value: props.table.tableName });
  }
}
