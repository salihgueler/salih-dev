import { CfnOutput, Duration, Expiration, RemovalPolicy, Stack } from "aws-cdk-lib";
import * as appsync from "aws-cdk-lib/aws-appsync";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";
import { NagSuppressions } from "cdk-nag";
import { Construct } from "constructs";

import {
  answersHandlerCode,
  reactionsHandlerCode,
  slidesHandlerCode,
  syncHandlerCode,
} from "./talk-live-handler-code";

export interface TalkLiveEventsProps {
  /** The live talk table from the state stack. */
  readonly table: dynamodb.ITableV2;
  /** The site's domain, for the presenter sign-in callback URLs. */
  readonly domainName: string;
}

/** The talk pages a presenter signs in from. */
const PRESENTER_PAGES = ["present/", "clicker/"] as const;
const TALK_PATH = "/talks/who-teaches-the-developers/";
const AUTH_DOMAIN_PREFIX = "salihdev-talk-live";

/**
 * The live talk's real-time channel (talk-live feature, DEPLOY.md section 14):
 * an AppSync Event API, and the presenter's sign-in.
 *
 * Every page keeps one WebSocket open and AppSync pushes each change to it, so
 * no Lambda runs per phone or per request, and nothing runs on the presenter's
 * laptop: the slides are the pages on salih.dev.
 *
 * - `/slides/<talk>`: where the talk is. Publishing needs a sign-in from the
 *   presenter user pool (one user, no self sign-up), so only Salih moves the
 *   slides, from any device. Anyone subscribes with the public API key.
 * - `/answers/<talk>`, `/reactions/<talk>`: anyone with the API key publishes;
 *   handlers validate, store answers, and broadcast.
 * - `/sync/<talk>/<request>`: a page that just opened reads the stored state or
 *   a session's answers.
 *
 * The API key is public by design: it ships in the talk pages.
 */
export class TalkLiveEvents extends Construct {
  readonly api: appsync.EventApi;
  readonly apiKey: string;
  readonly httpUrl: string;
  readonly realtimeUrl: string;
  readonly authUrl: string;
  readonly clientId: string;

  constructor(scope: Construct, id: string, props: TalkLiveEventsProps) {
    super(scope, id);
    const stack = Stack.of(this);

    // --- Presenter sign-in ---
    const presenters = new cognito.UserPool(this, "Presenters", {
      userPoolName: "salih-dev-talk-presenters",
      selfSignUpEnabled: false,
      featurePlan: cognito.FeaturePlan.LITE,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: {
        minLength: 12,
        requireDigits: true,
        requireLowercase: true,
        requireUppercase: true,
        requireSymbols: true,
      },
      mfa: cognito.Mfa.OPTIONAL,
      mfaSecondFactor: { otp: true, sms: false },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      deletionProtection: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const domain = presenters.addDomain("SignIn", {
      cognitoDomain: { domainPrefix: AUTH_DOMAIN_PREFIX },
    });
    const pages = PRESENTER_PAGES.map((page) => `https://${props.domainName}${TALK_PATH}${page}`);
    const client = presenters.addClient("Pages", {
      userPoolClientName: "talk-pages",
      generateSecret: false,
      preventUserExistenceErrors: true,
      authFlows: { userSrp: true },
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.OPENID],
        callbackUrls: pages,
        logoutUrls: pages,
      },
      supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO],
      // Long enough that a talk never has to refresh mid-way; the pages still
      // refresh with the 30-day refresh token.
      idTokenValidity: Duration.hours(12),
      accessTokenValidity: Duration.hours(12),
      refreshTokenValidity: Duration.days(30),
    });
    this.authUrl = domain.baseUrl();
    this.clientId = client.userPoolClientId;

    NagSuppressions.addResourceSuppressions(presenters, [
      {
        id: "AwsSolutions-COG2",
        reason:
          "MFA is optional: the pool's one user can only move the slides of a live talk. There is no self sign-up, and the content API stays root-only.",
      },
      {
        id: "AwsSolutions-COG3",
        reason:
          "Threat protection needs the Plus plan; the pool has one invited user and no sign-up, so Lite is enough.",
      },
      {
        id: "AwsSolutions-COG8",
        reason:
          "Lite plan on purpose: one invited user who can only move a talk's slides. Plus (threat protection) costs per user and adds nothing for a pool nobody can sign up to.",
      },
    ]);

    // --- Event API ---
    this.api = new appsync.EventApi(this, "Api", {
      apiName: "salih-dev-talk-live",
      authorizationConfig: {
        authProviders: [
          {
            authorizationType: appsync.AppSyncAuthorizationType.API_KEY,
            apiKeyConfig: {
              name: "phones",
              description: "Public key for the live talk pages. Every deploy moves the expiry a year out.",
              // AppSync allows at most 365 days; 364 leaves room for the time
              // between synth and deploy.
              expires: Expiration.after(Duration.days(364)),
            },
          },
          {
            authorizationType: appsync.AppSyncAuthorizationType.USER_POOL,
            cognitoConfig: { userPool: presenters, appIdClientRegex: client.userPoolClientId },
          },
        ],
        connectionAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY],
        defaultPublishAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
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

    // Two data sources with their own roles: one only writes (moves and
    // answers), one only reads (sync). The data source's built-in read-write
    // grant would otherwise reach into the state stack (a cross-stack cycle),
    // so each gets an imported table reference and an immutable role view.
    const tableRef = dynamodb.Table.fromTableAttributes(this, "TableRef", {
      tableArn: props.table.tableArn,
    });
    const dataSource = (name: string, actions: string[], description: string): appsync.AppSyncDynamoDbDataSource => {
      const role = new iam.Role(this, `${name}Role`, {
        assumedBy: new iam.ServicePrincipal("appsync.amazonaws.com", {
          conditions: { StringEquals: { "aws:SourceAccount": stack.account } },
        }),
        description,
      });
      role.addToPolicy(new iam.PolicyStatement({ actions, resources: [props.table.tableArn] }));
      return new appsync.AppSyncDynamoDbDataSource(this, name, {
        api: this.api,
        table: tableRef,
        serviceRole: iam.Role.fromRoleArn(this, `${name}RoleView`, role.roleArn, { mutable: false }),
      });
    };
    const writer = dataSource(
      "Writer",
      ["dynamodb:PutItem", "dynamodb:BatchWriteItem"],
      "Stores live talk moves and answers from the AppSync handlers.",
    );
    const reader = dataSource(
      "Reader",
      ["dynamodb:GetItem", "dynamodb:Query"],
      "Reads the live talk state and answers for a page that just opened.",
    );

    this.api.addChannelNamespace("slides", {
      code: appsync.Code.fromInline(slidesHandlerCode(props.table.tableName)),
      publishHandlerConfig: { dataSource: writer },
    });
    this.api.addChannelNamespace("answers", {
      code: appsync.Code.fromInline(answersHandlerCode(props.table.tableName)),
      publishHandlerConfig: { dataSource: writer },
      authorizationConfig: { publishAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY] },
    });
    this.api.addChannelNamespace("reactions", {
      code: appsync.Code.fromInline(reactionsHandlerCode()),
      authorizationConfig: { publishAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY] },
    });
    this.api.addChannelNamespace("sync", {
      code: appsync.Code.fromInline(syncHandlerCode(props.table.tableName)),
      publishHandlerConfig: { dataSource: reader },
      authorizationConfig: { publishAuthModeTypes: [appsync.AppSyncAuthorizationType.API_KEY] },
    });

    new CfnOutput(stack, "TalkLiveHttpUrl", { value: this.httpUrl });
    new CfnOutput(stack, "TalkLiveRealtimeUrl", { value: this.realtimeUrl });
    new CfnOutput(stack, "TalkLiveApiKey", { description: "Public: it ships in the talk pages.", value: this.apiKey });
    new CfnOutput(stack, "TalkLiveTableName", { value: props.table.tableName });
    new CfnOutput(stack, "TalkLiveAuthUrl", { value: this.authUrl });
    new CfnOutput(stack, "TalkLiveClientId", { value: this.clientId });
    new CfnOutput(stack, "TalkLivePresenterPoolId", { value: presenters.userPoolId });
  }
}
