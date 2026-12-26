// Zero-Dependency LLM Structured JSON Extractor, Strict Validator & Retry-With-Repair Engine (Node 18+, MIT)

/**
 * Extracts a JSON object/array cleanly from noisy LLM text:
 * - Strips markdown ```json ... ``` fences
 * - Strips leading/trailing conversational prose around the outermost {...} or [...]
 * - Safely removes trailing commas before } or ] (a top LLM syntax glitch)
 */
export function extractJsonString(rawText) {
  let text = String(rawText ?? '').trim();
  if (!text) return '';

  // 1. Prefer fenced JSON block if present
  const fenceMatch = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  // 2. Slice outermost JSON container if conversational prose surrounds it
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  let start = -1;
  let closeChar = '';
  if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
    start = firstObj;
    closeChar = '}';
  } else if (firstArr !== -1) {
    start = firstArr;
    closeChar = ']';
  }
  if (start !== -1) {
    const end = text.lastIndexOf(closeChar);
    if (end > start) {
      text = text.slice(start, end + 1);
    }
  }

  // 3. Remove trailing commas before closing braces/brackets
  text = text.replace(/,\s*([}\]])/g, '$1');
  return text.trim();
}

export function parseLlmJson(rawText) {
  const candidate = extractJsonString(rawText);
  if (!candidate) {
    return { ok: false, error: 'Empty or non-JSON response from model', data: null };
  }
  try {
    return { ok: true, error: null, data: JSON.parse(candidate) };
  } catch (err) {
    return { ok: false, error: `JSON.parse failed: ${err.message}`, data: null };
  }
}

/**
 * Recursive strict JSON Schema validator (supports OpenAI strict:true rules:
 * type / union types, required[], additionalProperties:false, enum, min/max, nested objects & arrays).
 */
export function validateStrictSchema(value, schema, path = '$') {
  const errors = [];
  if (!schema || typeof schema !== 'object') return errors;

  const actualType =
    value === null
      ? 'null'
      : Array.isArray(value)
        ? 'array'
        : typeof value === 'number'
          ? Number.isInteger(value)
            ? 'integer'
            : 'number'
          : typeof value;

  if (schema.type !== undefined) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const okType = allowed.includes(actualType) || (actualType === 'integer' && allowed.includes('number'));
    if (!okType) {
      errors.push(`${path}: expected ${allowed.join(' | ')}, got ${actualType}`);
      return errors;
    }
  }

  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${path}: value ${JSON.stringify(value)} is not in enum [${schema.enum.map((x) => JSON.stringify(x)).join(', ')}]`);
  }

  if (typeof value === 'number') {
    if (typeof schema.minimum === 'number' && value < schema.minimum) {
      errors.push(`${path}: ${value} is less than minimum ${schema.minimum}`);
    }
    if (typeof schema.maximum === 'number' && value > schema.maximum) {
      errors.push(`${path}: ${value} exceeds maximum ${schema.maximum}`);
    }
  }

  if (actualType === 'object' && schema.properties) {
    for (const reqKey of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, reqKey)) {
        errors.push(`${path}.${reqKey}: missing required property`);
      }
    }
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(schema.properties, k)) {
          errors.push(`${path}.${k}: unexpected additional property (strict mode)`);
        }
      }
    }
    for (const [k, propSchema] of Object.entries(schema.properties)) {
      if (Object.prototype.hasOwnProperty.call(value, k)) {
        errors.push(...validateStrictSchema(value[k], propSchema, `${path}.${k}`));
      }
    }
  } else if (actualType === 'array' && schema.items) {
    for (let i = 0; i < value.length; i += 1) {
      errors.push(...validateStrictSchema(value[i], schema.items, `${path}[${i}]`));
    }
  }

  return errors;
}

export function buildRepairPrompt(originalPrompt, badOutput, errors) {
  return [
    originalPrompt,
    '',
    'Your previous output failed strict JSON Schema validation:',
    ...errors.map((e) => `- ${e}`),
    '',
    'Previous output:',
    String(badOutput ?? '').slice(0, 1200),
    '',
    'Return ONLY a single valid JSON object matching the exact schema with zero markdown fences or extra commentary.',
  ].join('\n');
}

/**
 * Executes an LLM call with automatic extraction, strict validation, and surgical repair retries.
 * @param {object} opts
 * @param {string} opts.prompt
 * @param {object} opts.schema
 * @param {(prompt: string, attempt: number) => Promise<string>} opts.invokeModel
 * @param {number} [opts.maxRetries=2]
 */
export async function generateStructured({ prompt, schema, invokeModel, maxRetries = 2 }) {
  const attempts = [];
  let currentPrompt = prompt;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    const raw = await invokeModel(currentPrompt, attempt);
    const parsed = parseLlmJson(raw);

    if (!parsed.ok) {
      attempts.push({ attempt, ok: false, errors: [parsed.error] });
      currentPrompt = buildRepairPrompt(prompt, raw, [parsed.error]);
      continue;
    }

    const schemaErrors = validateStrictSchema(parsed.data, schema);
    if (schemaErrors.length === 0) {
      attempts.push({ attempt, ok: true, errors: [] });
      return { ok: true, data: parsed.data, attempts };
    }

    attempts.push({ attempt, ok: false, errors: schemaErrors });
    currentPrompt = buildRepairPrompt(prompt, raw, schemaErrors);
  }

  return {
    ok: false,
    data: null,
    attempts,
    errors: attempts[attempts.length - 1]?.errors || ['Exceeded retry limit'],
  };
}
