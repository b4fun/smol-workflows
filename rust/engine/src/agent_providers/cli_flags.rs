use super::{common::option_schema, debug, github_copilot, pi};
use anyhow::{bail, Context};
use serde_json::{json, Value};
use std::collections::BTreeMap;

pub type ProviderCliFlags = BTreeMap<String, BTreeMap<String, Option<String>>>;

const OPTIONS_KEY: &str = "providerCliFlags";

pub fn validate_provider_cli_flag(provider: &str, flag: &str) -> anyhow::Result<()> {
    if provider == debug::NAME {
        bail!("agent provider {provider} has no CLI flags");
    }
    if !flag.starts_with('-')
        || matches!(flag, "-" | "--")
        || flag.contains('=')
        || flag.contains(char::is_whitespace)
    {
        bail!("invalid provider CLI flag name: {flag:?}");
    }
    Ok(())
}

pub(crate) fn resolve_provider_cli_flags(
    options: &mut Option<Value>,
    provider: &str,
    cli_flags: &ProviderCliFlags,
) -> anyhow::Result<()> {
    let mut flags = BTreeMap::<String, Option<String>>::new();
    if let Some(configured) = options
        .as_mut()
        .and_then(Value::as_object_mut)
        .and_then(|object| object.remove(OPTIONS_KEY))
    {
        let by_provider = configured
            .as_object()
            .context("providerCliFlags must be an object keyed by provider name")?;
        if let Some(entry) = by_provider.get(provider) {
            flags = serde_json::from_value(entry.clone()).with_context(|| {
                format!("providerCliFlags.{provider} must map flag names to strings or null")
            })?;
        }
    }
    if let Some(cli_flags) = cli_flags.get(provider) {
        flags.extend(cli_flags.clone());
    }
    for flag in flags.keys() {
        validate_provider_cli_flag(provider, flag)?;
    }
    if !flags.is_empty() {
        let object = options
            .get_or_insert_with(|| json!({}))
            .as_object_mut()
            .context("agent options must be an object")?;
        object.insert(OPTIONS_KEY.into(), json!({ provider: flags }));
    }
    Ok(())
}

pub(super) fn append_provider_cli_flags(
    args: &mut Vec<String>,
    options: &Option<Value>,
    provider: &str,
) {
    let Some(flags) = options
        .as_ref()
        .and_then(|options| options.get(OPTIONS_KEY))
        .and_then(|flags| flags.get(provider))
        .and_then(Value::as_object)
    else {
        return;
    };
    for (flag, value) in flags {
        args.push(flag.clone());
        if let Some(value) = value.as_str() {
            match (provider, flag.as_str()) {
                (pi::NAME, "--tools" | "-t") if option_schema(options).is_some() => {
                    args.push(pi::tools_with_structured_output(value));
                }
                (github_copilot::NAME, "--available-tools") => {
                    args.extend(value.split(',').map(|tool| tool.trim().to_owned()));
                }
                _ => args.push(value.to_owned()),
            }
        }
    }
}
