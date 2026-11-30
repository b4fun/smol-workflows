import type { AgentRunFn } from "../src/index.js";
import * as schemaBuilder from "workflow:json-schema";

declare const agent: AgentRunFn;

const schema = schemaBuilder.object({
  target: schemaBuilder.union([
    schemaBuilder.object({ claim_id: schemaBuilder.string({ minLength: 1 }) }),
    schemaBuilder.literal("unassigned"),
  ]),
  lines: schemaBuilder.nullable(schemaBuilder.array(schemaBuilder.integer({ minimum: 1 }), {
    minItems: 1,
    maxItems: 2,
  })),
  verdict: schemaBuilder.enumeration(["supported", "refuted", "inconclusive"], {
    description: "Whether the evidence supports the claim.",
  }),
});

const result = await agent("Verify the claim", { schema });

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Assert<T extends true> = T;

type Result = NonNullable<typeof result>;
type Target = Assert<Equal<Result["target"], { claim_id: string } | "unassigned">>;
type Lines = Assert<Equal<Result["lines"], number[] | null>>;
type Verdict = Assert<Equal<Result["verdict"], "supported" | "refuted" | "inconclusive">>;

const optionsSchema = schemaBuilder.object({
  status: schemaBuilder.enumeration([true, null, 2]),
  archived: schemaBuilder.boolean(),
}, { required: ["status"], additionalProperties: false });
const optionsResult = await agent("Return the status", { schema: optionsSchema });
type OptionsResult = NonNullable<typeof optionsResult>;
type Status = Assert<Equal<OptionsResult["status"], true | null | 2>>;
type Archived = Assert<Equal<OptionsResult["archived"], boolean | undefined>>;

const advanced = schemaBuilder.schema({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $dynamicAnchor: "node",
  dependentRequired: { children: ["label"] },
  unevaluatedProperties: false,
  properties: {
    children: schemaBuilder.array({ $dynamicRef: "#node" }, {
      contains: schemaBuilder.not(schemaBuilder.null()),
      minContains: 1,
    }),
    label: schemaBuilder.string({ readOnly: true, description: "Node label" }),
  },
});
type LabelDescription = Assert<Equal<typeof advanced.properties.label.description, "Node label">>;
