import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const prompt = readFileSync(0, 'utf8');
const arg = (flag) => args[args.indexOf(flag) + 1];
if (arg('--output-format') !== 'json' || !args.includes('--usage-output-file')) {
  process.exit(1);
}

writeFileSync(arg('--usage-output-file'), JSON.stringify({
  currentModel: 'actual-model',
  modelMetrics: {
    'first-model': { usage: { inputTokens: 10, outputTokens: 2, cacheReadTokens: 3 } },
    'actual-model': { usage: { inputTokens: 20, outputTokens: 5, cacheWriteTokens: 4 } },
  },
}));

const emit = (event) => console.log(JSON.stringify(event));
const content = prompt.includes('JSON Schema')
  ? JSON.stringify({ summary: 'structured Copilot summary', count: 1 })
  : `fake Copilot: ${prompt}`;
emit({ type: 'user.message', data: { content: prompt, args, cwd: process.cwd() } });
emit({ type: 'assistant.message', data: { content: 'Working on it', toolRequests: [{ name: 'view' }] } });
emit({ type: 'assistant.message_delta', data: { deltaContent: content } });
emit({ type: 'assistant.message', data: { content, model: 'actual-model' } });
emit({ type: 'result', sessionId: 'copilot-session-1', exitCode: 0 });
