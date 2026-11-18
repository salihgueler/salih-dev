/**
 * Where Salih sends people who want to learn AWS by doing.
 *
 * Feature: webmcp, mcp-server
 *
 * The WebMCP tools and the MCP server both answer from the baked site index,
 * which holds posts, talks, and events. This list adds the hands-on workshops
 * on workshop.salih.dev so a question such as "how can I learn AWS?" returns
 * them next to the blog posts.
 */

export type LearningResource = Readonly<{
  title: string;
  url: string;
  description: string;
}>;

export const LEARNING_RESOURCES: readonly LearningResource[] = [
  {
    title: "AWS Emulator workshops",
    url: "https://workshop.salih.dev/",
    description:
      "Hands-on AWS labs that run in a browser tab, with the lab text next to a terminal that has bash and the AWS CLI. No AWS account needed. Labs cover DynamoDB, S3, SQS, EventBridge, CloudWatch, and Lambda, from 100 to 300 level.",
  },
];

/**
 * Words that show a visitor wants to learn something. A query needs one of
 * them (already normalized) before the workshops are offered, so a search for
 * "aws amplify" still returns only posts.
 */
export const LEARNING_INTENT_TERMS: ReadonlySet<string> = new Set([
  "learn",
  "learning",
  "study",
  "studying",
  "tutorial",
  "tutorials",
  "workshop",
  "workshops",
  "lab",
  "labs",
  "course",
  "courses",
  "training",
  "beginner",
  "beginners",
  "hands",
  "handson",
]);
