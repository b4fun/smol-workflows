import * as schemaBuilder from "workflow:json-schema";

export const meta = {
  name: "schema-builders",
  description: "Use SDK schema builders for a structured agent result",
};

const text = schemaBuilder.string({ minLength: 1 });
const positiveInteger = schemaBuilder.integer({ minimum: 1 });
const claimRef = schemaBuilder.object({ claim_id: text, revision: positiveInteger });
const schema = schemaBuilder.object({
  target: schemaBuilder.union([claimRef, schemaBuilder.ref("#/$defs/unassigned")]),
  lines: schemaBuilder.nullable(schemaBuilder.array(positiveInteger, { minItems: 1, maxItems: 2 })),
  verdict: schemaBuilder.enumeration(["supported", "refuted", "inconclusive"], {
    description: "Whether the evidence supports the claim.",
  }),
}, {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $defs: { unassigned: schemaBuilder.literal("unassigned") },
});

export default { schema, result: await agent("Verify the claim", { schema }) };
