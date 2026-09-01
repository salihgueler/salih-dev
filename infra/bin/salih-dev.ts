#!/usr/bin/env node

import { App, Aspects, Tags } from "aws-cdk-lib";
import { AwsSolutionsChecks } from "cdk-nag";

import { SalihDevDeliveryStack } from "../lib/delivery-stack";
import { SalihDevStateStack } from "../lib/state-stack";

const app = new App();
const domainName = app.node.tryGetContext("domainName") as string;
const selectedRegion = app.node.tryGetContext("selectedRegion") as string;

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: selectedRegion,
};

const state = new SalihDevStateStack(app, "SalihDevState", {
  env,
  terminationProtection: true,
});

const delivery = new SalihDevDeliveryStack(app, "SalihDevDelivery", {
  contentBucket: state.contentBucket,
  domainName,
  env,
  terminationProtection: true,
});
delivery.addStackDependency(state);

for (const stack of [state, delivery]) {
  Tags.of(stack).add("Application", "salih.dev");
  Tags.of(stack).add("ManagedBy", "AWS CDK");
}

Aspects.of(app).add(new AwsSolutionsChecks({ verbose: true }));
