pub mod claude_code;
mod cli_flags;
pub mod codex;
mod common;
pub mod debug;
pub mod github_copilot;
pub mod opencode;
pub mod pi;
pub mod types;

pub use claude_code::{ClaudeCodeAgentProvider, ClaudeCodeAgentProviderOptions};
pub(crate) use cli_flags::resolve_provider_cli_flags;
pub use cli_flags::{validate_provider_cli_flag, ProviderCliFlags};
pub use codex::{CodexAgentProvider, CodexAgentProviderOptions};
pub use debug::{generate_debug_value_from_schema, DebugAgentProvider};
pub use github_copilot::{GitHubCopilotAgentProvider, GitHubCopilotAgentProviderOptions};
pub use opencode::{OpenCodeAgentProvider, OpenCodeAgentProviderOptions};
pub use pi::{PiAgentProvider, PiAgentProviderOptions};
pub use types::*;

pub fn create_agent_provider(name: &str) -> anyhow::Result<Box<dyn AgentProvider>> {
    match name {
        debug::NAME => Ok(Box::new(DebugAgentProvider::new())),
        claude_code::NAME => Ok(Box::new(ClaudeCodeAgentProvider::new(Default::default()))),
        codex::NAME => Ok(Box::new(CodexAgentProvider::new(Default::default()))),
        github_copilot::NAME => Ok(Box::new(GitHubCopilotAgentProvider::default())),
        opencode::NAME => Ok(Box::new(OpenCodeAgentProvider::new(Default::default()))),
        pi::NAME => Ok(Box::new(PiAgentProvider::new(Default::default()))),
        other => anyhow::bail!("Unknown agent provider: {other}"),
    }
}
