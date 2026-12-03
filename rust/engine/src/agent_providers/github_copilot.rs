use super::cli_flags::append_provider_cli_flags;
use super::common::*;
use super::types::*;
use crate::environment::EnvironmentPath;
use anyhow::Context;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;

pub(super) const NAME: &str = "github-copilot";

#[derive(Debug, Clone, Default)]
pub struct GitHubCopilotAgentProviderOptions {
    pub command: Option<String>,
    pub subcommand: Vec<String>,
    pub args: Vec<String>,
    pub cwd: Option<PathBuf>,
    pub env: HashMap<String, String>,
    pub timeout_ms: Option<u64>,
}

#[derive(Debug, Clone, Default)]
pub struct GitHubCopilotAgentProvider {
    options: GitHubCopilotAgentProviderOptions,
}

impl GitHubCopilotAgentProvider {
    pub fn new(options: GitHubCopilotAgentProviderOptions) -> Self {
        Self { options }
    }
}

#[async_trait::async_trait]
impl AgentProvider for GitHubCopilotAgentProvider {
    fn name(&self) -> &str {
        NAME
    }

    fn schema_mode(&self) -> AgentProviderSchemaMode {
        AgentProviderSchemaMode::Prompt
    }

    fn usage_mode(&self) -> AgentProviderUsageMode {
        AgentProviderUsageMode::Builtin
    }

    async fn run(&self, input: AgentProviderRunInput) -> anyhow::Result<AgentProviderResult> {
        let options = &self.options;
        let temp = input
            .environment
            .create_temp_dir("smol-wf-copilot-")
            .await?;
        let usage_path = EnvironmentPath(format!(
            "{}/usage.json",
            temp.as_str().trim_end_matches('/')
        ));
        let schema = option_schema(&input.options);
        let prompt = match schema {
            Some(schema) => format!(
                "{}\n\nReturn only valid JSON matching this JSON Schema, without Markdown fences or explanatory text:\n{schema}",
                input.prompt,
            ),
            None => input.prompt,
        };
        let model = option_model(&input.options);
        let model = model
            .as_deref()
            .map(|model| model.strip_prefix("github-copilot/").unwrap_or(model));
        let mut args = options.subcommand.clone();
        args.extend(options.args.clone());
        append_provider_cli_flags(&mut args, &input.options, NAME);
        args.extend([
            "--output-format".into(),
            "json".into(),
            "--usage-output-file".into(),
            usage_path.0.clone(),
        ]);
        if let Some(model) = model {
            args.extend(["--model".into(), model.into()]);
        }
        if let Some(thinking) = option_str(&input.options, "thinking") {
            args.extend(["--reasoning-effort".into(), thinking]);
        }
        if let Some(agent_type) = option_str(&input.options, "agentType") {
            args.extend(["--agent".into(), agent_type]);
        }

        let (stdout, stderr) = run_command(RunCommandRequest {
            provider: "GitHub Copilot",
            command: options.command.as_deref().unwrap_or("copilot"),
            args: &args,
            stdin: Some(&prompt),
            cwd: input.context.cwd.as_deref().or(options.cwd.as_deref()),
            env: &options.env,
            timeout_ms: options.timeout_ms,
            environment: input.environment.as_ref(),
        })
        .await?;
        let events = parse_json_lines(&stdout);
        let events_of_type = |kind| {
            events
                .iter()
                .rev()
                .filter(move |event| event["type"].as_str() == Some(kind))
        };
        let result = events_of_type("result")
            .next()
            .context("GitHub Copilot provider did not return a result event")?;
        let session_id = result["sessionId"]
            .as_str()
            .context("GitHub Copilot provider response did not include a session ID")?;
        let (message, text) = events_of_type("assistant.message")
            .find_map(|event| {
                let text = event["data"]["content"].as_str()?.trim_end();
                (!text.is_empty()).then_some((&event["data"], text))
            })
            .context("GitHub Copilot provider did not return a final assistant message")?;
        let output = if schema.is_some() {
            serde_json::from_str(text)
                .context("GitHub Copilot provider did not return valid JSON for schema output")?
        } else {
            Value::String(text.to_owned())
        };
        let usage: Value = serde_json::from_slice(&input.environment.read_file(&usage_path).await?)
            .context("GitHub Copilot provider did not write valid usage JSON")?;

        Ok(AgentProviderResult {
            output,
            session_id: Some(session_id.to_owned()),
            model: message["model"]
                .as_str()
                .or(usage["currentModel"].as_str())
                .or(model)
                .map(str::to_owned),
            usage: extract_usage(&usage),
            isolation: None,
            raw: Some(json!({ "events": events, "stderr": stderr })),
        })
    }
}

fn extract_usage(usage: &Value) -> Option<AgentUsage> {
    usage["modelMetrics"]
        .as_object()?
        .values()
        .filter_map(|metrics| metrics["usage"].as_object())
        .filter(|record| looks_like_usage(record))
        .fold(None, |total, record| {
            let mut usage = normalize_usage(record);
            // Copilot's inputTokens already includes cache reads and writes.
            usage.total_tokens = sum_defined(&[usage.input_tokens, usage.output_tokens]);
            Some(merge_usage_sum(total, usage))
        })
}
