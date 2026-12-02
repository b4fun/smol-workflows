use base64::{engine::general_purpose::STANDARD, Engine as _};
use std::io::{self, IsTerminal, Write};

const MAX_MESSAGE_BYTES: usize = 2048;

pub(crate) enum State {
    Working,
    Done,
    Error,
    Idle,
}

#[derive(Clone, Copy)]
pub(crate) struct ProgramStatus(bool);

impl ProgramStatus {
    pub(crate) fn for_run(events: bool) -> Self {
        Self(!events && io::stderr().is_terminal())
    }

    pub(crate) fn report(self, mut stderr: impl Write, state: State, message: &str) {
        if !self.0 {
            return;
        }
        let sequence = encode_report(state, message);
        // Terminal status is advisory; writing it must not change the run result.
        let _ = stderr
            .write_all(sequence.as_bytes())
            .and_then(|_| stderr.flush());
    }
}

// OSC 7501 protocol: https://www.superlogical.com/rex/docs/build/program-status
fn encode_report(state: State, message: &str) -> String {
    let state = match state {
        State::Working => "working",
        State::Done => "done",
        State::Error => "error",
        State::Idle => "idle",
    };
    let mut text = String::new();
    for ch in message.chars() {
        let ch = if ch.is_control() { ' ' } else { ch };
        if text.len() + ch.len_utf8() > MAX_MESSAGE_BYTES {
            break;
        }
        text.push(ch);
    }
    let encoded = STANDARD.encode(text);
    format!("\x1b]7501;state={state}:app=smol-wf:msg={encoded}\x1b\\")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_root_report_with_base64_message() {
        let mut output = Vec::new();
        ProgramStatus(true).report(&mut output, State::Working, "Build: prêt");
        assert_eq!(
            output,
            b"\x1b]7501;state=working:app=smol-wf:msg=QnVpbGQ6IHByw6p0\x1b\\"
        );
    }

    #[test]
    fn normalizes_controls_and_truncates_at_utf8_boundary() {
        let prefix = format!("a\n\x1b\u{85}{}", "x".repeat(MAX_MESSAGE_BYTES - 5));
        let report = encode_report(State::Working, &format!("{prefix}é"));
        let message = report
            .strip_prefix("\x1b]7501;state=working:app=smol-wf:msg=")
            .unwrap()
            .strip_suffix("\x1b\\")
            .unwrap();
        assert_eq!(
            STANDARD.decode(message).unwrap(),
            format!("a   {}", "x".repeat(MAX_MESSAGE_BYTES - 5)).as_bytes(),
        );
    }
}
