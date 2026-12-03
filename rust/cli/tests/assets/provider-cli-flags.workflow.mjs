export const meta = {
  name: "provider-cli-flags",
  description: "Exercise CLI flag resolution for mixed providers",
  phases: [{ title: "review", provider: "claude-code" }],
};

export default async function workflow() {
  if (args.invalid) {
    return await agent("Reject the end-of-options marker", {
      provider: "pi",
      providerCliFlags: { pi: { "--": null } },
    });
  }

  const providerCliFlags = {
    pi: { "--name": "Workflow review", "--no-session": null, "--tools": "read,grep" },
    "claude-code": { "--tools": "Read,Grep,Glob" },
    codex: { "--sandbox": "workspace-write" },
    "github-copilot": { "--available-tools": "view,glob" },
    opencode: { "--log-level": "WARN" },
  };
  return {
    pi: await agent("Use the default provider", { providerCliFlags }),
    claude: await agent("Use the phase provider", { phase: "review", providerCliFlags }),
    codex: await agent("Use Codex", { provider: "codex", providerCliFlags }),
    copilot: await agent("Use Copilot", { provider: "github-copilot", providerCliFlags }),
    opencode: await agent("Use OpenCode", { provider: "opencode", providerCliFlags }),
    structured: await agent("Use Pi despite the phase provider", {
      phase: "review",
      provider: "pi",
      providerCliFlags,
      schema: {
        type: "object",
        properties: { argv: { type: "array", items: { type: "string" } } },
        required: ["argv"],
      },
    }),
  };
}
