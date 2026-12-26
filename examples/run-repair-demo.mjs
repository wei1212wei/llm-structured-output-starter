// Offline demo showing dirty LLM output -> automatic surgical repair -> strict schema pass
import { generateStructured } from '../src/structured.mjs';

const TRIAGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ticket_id', 'priority', 'needs_escalation', 'confidence'],
  properties: {
    ticket_id: { type: 'string' },
    priority: { type: 'string', enum: ['low', 'medium', 'high'] },
    needs_escalation: { type: 'boolean' },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
  },
};

// Simulated model that makes classic LLM errors on Attempt 1, then fixes them from our repair feedback on Attempt 2
async function mockModel(_prompt, attempt) {
  if (attempt === 1) {
    return `Sure! Here is the classification:\n\`\`\`json\n{"ticket_id":"SUP-99","priority":"urgent","needs_escalation":true,"confidence":1.4,"extra_note":"oops",}\n\`\`\``;
  }
  return `{"ticket_id":"SUP-99","priority":"high","needs_escalation":true,"confidence":0.93}`;
}

const result = await generateStructured({
  prompt: 'Classify support ticket SUP-99.',
  schema: TRIAGE_SCHEMA,
  invokeModel: mockModel,
  maxRetries: 2,
});

console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exit(1);
