import { CfnOutput, Duration } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as sns from "aws-cdk-lib/aws-sns";
import type { Construct } from "constructs";

import { createHomepageMonitoring } from "./homepage-monitoring";

export interface MonitoringProps {
  readonly alarmTopic: sns.ITopic;
  readonly endpointHost: string;
}

/** Adds a selected-Region dashboard and low-cost homepage check. */
export class Monitoring {
  public constructor(scope: Construct, props: MonitoringProps) {
    const homepage = createHomepageMonitoring(
      scope,
      props.endpointHost,
      props.alarmTopic,
    );
    const dashboard = new cloudwatch.Dashboard(
      scope,
      "OperationsDashboard",
      { dashboardName: "salih-dev-operations" },
    );
    dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        left: [homepage.invocations, homepage.errors],
        right: [homepage.duration],
        title: "Homepage checks and p95 duration",
        width: 24,
      }),
      new cloudwatch.AlarmStatusWidget({
        alarms: [
          homepage.failureAlarm,
          homepage.scheduleAlarm,
        ],
        title: "Operational alarm states",
        width: 24,
      }),
    );

    new CfnOutput(scope, "OperationsDashboardName", {
      value: dashboard.dashboardName,
    });
    new CfnOutput(scope, "HomepageCheckFunctionName", {
      value: homepage.function.functionName,
    });
    new CfnOutput(scope, "HomepageCheckScheduleName", {
      value: homepage.schedule.ruleName,
    });
  }
}
