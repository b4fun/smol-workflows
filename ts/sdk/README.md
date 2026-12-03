# @smol-workflows/sdk

Minimal TypeScript SDK package for smol-workflow.

The SDK provides types for workflow scripts. Runtime values are injected by the workflow runner.

## User script contract

A workflow script is an ES module.

It must export metadata as `export const meta = {...}`. Metadata must include `name` and `description` and may include `whenToUse` and phase metadata. The SDK separates Dynamic Workflow metadata fields from SDK/engine-specific extensions such as phase-level `provider` hints:

```ts
import type { WorkflowMetadata } from "@smol-workflows/sdk";

export const meta = {
  name: "stock-investment-analysis",
  description: "Analyze stocks and synthesize an investment report",
  whenToUse: "Use when the user wants a multi-agent stock analysis workflow",
  phases: [
    { title: "Analyze", detail: "Break the question into research dimensions" },
    { title: "Research", detail: "Run research agents in parallel", provider: "claude-code" },
    { title: "Synthesize", detail: "Create the final report", model: "opus", provider: "pi" },
  ],
} satisfies WorkflowMetadata;
```

It must default export either:

1. the final workflow result — preferred
2. a workflow function — supported

## Preferred: top-level ESM workflow

The preferred style is to write normal top-level ESM code and default export the final result:

```ts
phase("Analyze");
log("args", args);

const result = await agent("Do the work");

export default result;
```

This style relies on globals injected by the runner before the module is imported.

Top-level `await` is valid in ESM, but top-level `return` is not. Use `export default` for the final result:

```ts
const result = await agent("Do the work");
export default result;
```

Do not write:

```ts
const result = await agent("Do the work");
return result;
```

## Supported: default workflow function

A workflow may also default export a function:

```ts
import type { WorkflowHandler } from "@smol-workflows/sdk";

const workflow: WorkflowHandler = async (input, ctx) => {
  ctx.phase("Analyze");
  ctx.log("args", ctx.args);

  return await ctx.agent("Do the work");
};

export default workflow;
```

Or using globals:

```ts
export default async function workflow() {
  phase("Analyze");
  log("args", args);

  return await agent("Do the work");
}
```

## Input

Workflow input is provided as an untyped argument map:

```ts
type WorkflowArgs = Record<string, unknown>;
```

In the preferred top-level ESM style, input is available as the global `args`:

```ts
log("args", args);
```

In the function style, the same value is available in three places:

```ts
export default async function workflow(input, ctx) {
  input;    // workflow args
  ctx.args; // workflow args
  args;     // global workflow args
}
```

The runner should treat this value as read-only from the script side.

## Output

In the preferred top-level ESM style, the workflow output is the default export:

```ts
const output = {
  summary: "Done",
  items: [1, 2, 3],
};

export default output;
```

In the function style, the workflow output is the value returned by the default workflow function:

```ts
export default async function workflow() {
  return {
    summary: "Done",
    items: [1, 2, 3],
  };
}
```

Recommended output shape is JSON-serializable data.

If an agent call uses `schema`, the SDK can infer the TypeScript result type from a literal JSON Schema:

```ts
import type { JSONSchema } from "@smol-workflows/sdk";

const schema = {
  type: "object",
  properties: {
    summary: { type: "string" },
  },
  required: ["summary"],
  additionalProperties: false,
} as const satisfies JSONSchema;

const result = await agent("Summarize", { schema });
if (result) {
  result.summary; // string
}

export default result;
```

### Provider CLI flags

Set flags per call, keyed by provider name. Only the selected provider's flags apply; `providerCliFlags` does not select a provider.

```ts
await agent("Review the changes", {
  providerCliFlags: {
    pi: { "--tools": "read,grep", "--no-session": null },
    "claude-code": { "--tools": "Read,Grep" },
  },
});
```

Use a string for a flag value or `null` for a switch. Flags are passed to the harness without shell parsing. The CLI's `--agent-provider-cli-flag` overrides matching per-call flags.

### JSON Schema builders

Import `workflow:json-schema` to build plain JSON Schema without writing the keywords by hand. The runner provides the built-in module, and the SDK supplies its TypeScript types.

```ts
import * as schemaBuilder from "workflow:json-schema";

const text = schemaBuilder.string({ minLength: 1 });
const positiveInteger = schemaBuilder.integer({ minimum: 1 });
const claimRef = schemaBuilder.object({ claim_id: text, revision: positiveInteger });
const target = schemaBuilder.union([claimRef, schemaBuilder.object({ evidence_id: text })]);

const schema = schemaBuilder.object({
  target,
  lines: schemaBuilder.nullable(schemaBuilder.array(positiveInteger, { minItems: 2, maxItems: 2 })),
  verdict: schemaBuilder.enumeration(["supported", "refuted", "inconclusive"], {
    description: "Whether the evidence supports the claim.",
  }),
}, { title: "Claim verification" });

export default await agent("Verify the claim", { schema });
```

`object` requires every listed property and disallows extra properties by default. Override those defaults with `required` and `additionalProperties`.

The builder options accept Draft 2020-12 keywords, including annotations such as `description`, `examples`, and `deprecated`. Use `schemaBuilder.schema({...})` for a literal schema, or compose raw fragments directly with builder results. The engine validates structured results; TypeScript inference and provider-native output may support a narrower subset of keywords.

## Sandbox isolation

An agent step may request sandbox isolation by referencing a sandbox profile configured in the workflow runner/project/user settings. Profiles use `<provider>/<profile>` names:

```ts
const result = await agent("Inspect the repository and summarize findings", {
  isolation: {
    type: "sandbox",
    profile: "exe-dev/default",
  },
});

export default result;
```

A sandbox-internal working directory override may be provided:

```ts
const result = await agent("Debug the API package", {
  isolation: {
    type: "sandbox",
    profile: "exe-dev/default",
    cwd: "/workspace/packages/api",
  },
});
```

Detailed sandbox provisioning is intentionally outside the SDK call. Profiles/settings own provider selection, templates/images, environment variables, secrets, resource limits, network policy, workspace sync behavior, and lifecycle policy.

Workflows that need deterministic command output from a sandbox, without running an LLM inside that sandbox, can use the host-provided virtual module `workflow:sandbox`:

```ts
import { exec } from "workflow:sandbox";

const result = await exec("exe-dev/default", {
  command: "sh",
  args: ["-lc", "npm test"],
});

if (result.exitCode !== 0) {
  throw new Error(result.stderr);
}

export default result.stdout;
```

Advanced workflows that need multiple agent steps to share one sandbox can use the same module's lifecycle helpers:

```ts
import sandbox from "workflow:sandbox";

const result = await sandbox.with("exe-dev/default", async (box) => {
  await agent("Inspect the repository", { isolation: box });
  return await agent("Summarize the findings", { isolation: box });
});

export default result;
```

Named imports are also available:

```ts
import { exec, open, withSandbox } from "workflow:sandbox";
```

`workflow:sandbox` is provided by the workflow runtime. The SDK package provides types and a stub module that throws if used outside the workflow runtime.

## Workflow tool input

External Workflow tool invocations can be typed with `WorkflowToolInput`:

```ts
import type { WorkflowToolInput } from "@smol-workflows/sdk";

const input: WorkflowToolInput = {
  scriptPath: "./workflow.js",
  args: { item: "alpha" },
};
```

When multiple workflow sources are provided, runners should prefer `scriptPath` over `script` and `name`.

## Runtime globals

The runner injects these globals:

- `args` — untyped workflow args
- `agent(prompt, options?)` — AI call primitive; returns `null` if the run is skipped
- `parallel(tasks)` — run tasks concurrently with a barrier; thrown tasks resolve to `null`
- `pipeline(items, ...stages)` — run each item through stages without barriers between stages
- `workflow(nameOrRef, args?)` — run another workflow inline as a sub-step
- `budget` — shared output-token budget with `total`, `spent()`, and `remaining()`
- `log(...values)` — write workflow logs
- `phase(name)` — mark workflow phase
- `SW.extra.sleep(ms)` / `ctx.extra.sleep(ms)` / `import { sleep } from "workflow:extra"` — pause workflow execution
- `SW.sandbox` / `ctx.sandbox` / `import sandbox from "workflow:sandbox"` — sandbox command execution and advanced sandbox lifecycle helpers

## Scripts

- `npm run build` - compile TypeScript to `dist/`
- `npm run typecheck` - type-check without emitting files
- `npm run clean` - remove build output
