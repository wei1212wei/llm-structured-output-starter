import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonString, parseLlmJson, validateStrictSchema, generateStructured } from '../src/structured.mjs';

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'status', 'score', 'tags'],
  properties: {
    id: { type: 'string' },
    status: { type: 'string', enum: ['pass', 'fail'] },
    score: { type: 'number', minimum: 0, maximum: 100 },
    tags: { type: 'array', items: { type: 'string' } },
  },
};

test('extractJsonString & parseLlmJson strip prose, markdown fences & trailing commas', () => {
  const dirty = `Here is your JSON:\n\`\`\`json\n{\n  "id": "A-1",\n  "status": "pass",\n  "score": 95,\n  "tags": ["fast",],\n}\n\`\`\`\nHope that helps!`;
  assert.ok(extractJsonString(dirty).startsWith('{'));
  const parsed = parseLlmJson(dirty);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.data, { id: 'A-1', status: 'pass', score: 95, tags: ['fast'] });
});

test('validateStrictSchema catches enum, range, missing required & extra strict properties', () => {
  const errs = validateStrictSchema(
    { status: 'maybe', score: 150, tags: ['ok', 42], sneaky: true },
    SCHEMA
  );
  assert.ok(errs.some((e) => e.includes('$.id: missing required property')));
  assert.ok(errs.some((e) => e.includes('$.sneaky: unexpected additional property')));
  assert.ok(errs.some((e) => e.includes('$.status: value "maybe" is not in enum')));
  assert.ok(errs.some((e) => e.includes('$.score: 150 exceeds maximum 100')));
  assert.ok(errs.some((e) => e.includes('$.tags[1]: expected string, got integer')));
});

test('generateStructured automatically feeds exact schema errors back to repair on retry', async () => {
  const seenPrompts = [];
  const res = await generateStructured({
    prompt: 'Return evaluation JSON.',
    schema: SCHEMA,
    maxRetries: 2,
    invokeModel: async (prompt, attempt) => {
      seenPrompts.push(prompt);
      if (attempt === 1) {
        return '```json\n{"id":"E-1","status":"invalid_enum","score":88,"tags":["ci"]}\n```';
      }
      return '{"id":"E-1","status":"pass","score":88,"tags":["ci"]}';
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.attempts.length, 2);
  assert.equal(res.attempts[0].ok, false);
  assert.equal(res.attempts[1].ok, true);
  assert.ok(seenPrompts[1].includes('invalid_enum'));
  assert.deepEqual(res.data, { id: 'E-1', status: 'pass', score: 88, tags: ['ci'] });
});

test('generateStructured returns ok:false cleanly when retry budget is exhausted', async () => {
  const res = await generateStructured({
    prompt: 'Return JSON.',
    schema: SCHEMA,
    maxRetries: 1,
    invokeModel: async () => 'Sorry, I cannot return JSON.',
  });
  assert.equal(res.ok, false);
  assert.equal(res.attempts.length, 2);
  assert.ok(res.errors[0].includes('JSON.parse failed'));
});
