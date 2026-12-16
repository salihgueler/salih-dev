#!/usr/bin/env node

import { App, Aspects, Tags } from "aws-cdk-lib";
import { AwsSolutionsChecks } from "cdk-nag";

import { SalihDevDeliveryStack } from "../lib/delivery-stack";
import { SalihDevSamplesStack } from "../lib/samples-stack";
import { SalihDevStateStack } from "../lib/state-stack";
import { SalihDevWorkshopStack } from "../lib/workshop-stack";

const app = new App();
const domainName = app.node.tryGetContext("domainName") as string;
const account =
  (app.node.tryGetContext("selectedAccount") as string | undefined) ??
  process.env.CDK_DEFAULT_ACCOUNT;
const region =
  (app.node.tryGetContext("selectedRegion") as string | undefined) ??
  process.env.CDK_DEFAULT_REGION ??
  "us-east-1";

if (!account) {
  throw new Error(
    "Set CDK_DEFAULT_ACCOUNT (for example from aws sts get-caller-identity) before synthesizing salih.dev.",
  );
}
if (region !== "us-east-1") {
  throw new Error(
    "Deploy salih.dev in us-east-1 because CloudFront requires its ACM certificate there.",
  );
}

const env = {
  account,
  region,
};

const state = new SalihDevStateStack(app, "SalihDevState", {
  domainName,
  env,
  terminationProtection: true,
});

const delivery = new SalihDevDeliveryStack(app, "SalihDevDelivery", {
  contentBucket: state.contentBucket,
  domainName,
  env,
  hostedZone: state.hostedZone,
  readerCountsTable: state.readerCountsTable,
  commentsTable: state.commentsTable,
  talkLiveTable: state.talkLiveTable,
  terminationProtection: true,
});
delivery.addStackDependency(state);

// workshop.salih.dev: the AWS Emulator browser workshops. Its own stack, so
// deploying it never touches the site's distribution; it reuses the state
// stack's hosted zone through the export the delivery stack already imports.
const workshop = new SalihDevWorkshopStack(app, "SalihDevWorkshop", {
  domainName,
  env,
  hostedZone: state.hostedZone,
  terminationProtection: true,
});
workshop.addStackDependency(state);
// Its log delivery writes to the analytics bucket, whose policy (delivery
// stack) must admit the workshop's delivery source first.
workshop.addStackDependency(delivery);

for (const stack of [state, delivery]) {
  Tags.of(stack).add("Application", "salih.dev");
  Tags.of(stack).add("ManagedBy", "AWS CDK");
}
Tags.of(workshop).add("Application", "workshop.salih.dev");
Tags.of(workshop).add("ManagedBy", "AWS CDK");

// samples.salih.dev: the AWS CDK Blocks samples page. Its own stack, like the
// workshop, so deploying it never touches the site's distribution.
const samples = new SalihDevSamplesStack(app, "SalihDevSamples", {
  domainName,
  env,
  hostedZone: state.hostedZone,
  terminationProtection: true,
});
samples.addStackDependency(state);
Tags.of(samples).add("Application", "samples.salih.dev");
Tags.of(samples).add("ManagedBy", "AWS CDK");

Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }));
