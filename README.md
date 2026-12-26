# llm-structured-output-starter (Zero-Dependency Node.js 18+, MIT)

[![CI](https://github.com/wei1212wei/llm-structured-output-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/wei1212wei/llm-structured-output-starter/actions/workflows/ci.yml)

A clean, **0-dependency Node.js 18+** structured JSON output harness for **OpenAI, Anthropic, and Gemini** — extracts JSON from markdown-fenced or prose-wrapped LLM responses, repairs trailing commas, validates recursively against OpenAI-strict JSON Schema (`additionalProperties: false`, `required`, `enum`, `minimum`/`maximum`), and automatically runs a **surgical retry-with-repair loop** when a model slips.

- **Design Provider Schemas Visually (100% Browser-Local, Zero Uploads):** [AI Structured Outputs JSON Schema Studio](https://wei1212wei.github.io/ai-json-schema-studio/) (OpenAI `strict:true`, Anthropic `tool_use`, Gemini `responseSchema`, TypeScript & Zod)
- **All 30 Free Zero-Backend Dev Tools:** https://wei1212wei.github.io/

---

## Why Use a Zero-Dependency Structured Output Harness?

Even with JSON mode enabled, real-world LLM calls still break parsers:
1. Models wrap JSON in ```` ```json ```` fences or polite preamble text.
2. Models emit trailing commas (`{"a": 1,}`) that crash `JSON.parse()`.
3. Models hallucinate extra keys, drop required fields, or pick out-of-range enum values.

`generateStructured()` extracts, validates, and feeds **exact path-level validation errors** (`$.priority: value "urgent" is not in enum ["low", "medium", "high"]`) back to the model so it self-corrects on retry — with **0 npm packages** to install or audit.

---

## 20-Second Quickstart

```bash
# 1. Clone (zero npm install!)
git clone https://github.com/wei1212wei/llm-structured-output-starter.git
cd llm-structured-output-starter

# 2. Run unit tests & live retry-with-repair demo (Node 18+)
npm test
npm run demo
```

```js
import { generateStructured } from './src/structured.mjs';

const result = await generateStructured({
  prompt: 'Classify support ticket SUP-99.',
  schema: myStrictSchema,
  maxRetries: 2,
  invokeModel: async (prompt) => callYourLlmProvider(prompt),
});
```

---

## Full Zero-Dependency MIT Dev Starter Suite (All 8 Green CI)

| Repository | Purpose |
| :--- | :--- |
| [llm-structured-output-starter](https://github.com/wei1212wei/llm-structured-output-starter) | Zero-dep LLM JSON extractor, strict schema validator & retry-with-repair harness |
| [mcp-ci-inspector](https://github.com/wei1212wei/mcp-ci-inspector) | Zero-dep stdio MCP server CI auditor (`stdout` framing, `DeprecationWarning` & secret leaks, `v1.1.0`) |
| [mcp-server-minimal-starter](https://github.com/wei1212wei/mcp-server-minimal-starter) | Pure Node 18+ JSON-RPC 2.0 stdio MCP server (`0` npm deps) with E2E stdio tests |
| [git-agent-hooks](https://github.com/wei1212wei/git-agent-hooks) | Native `.githooks` (`pre-commit` secrets/conflicts + `pre-push` main guard — zero Husky) |
| [claude-code-guardrails-kit](https://github.com/wei1212wei/claude-code-guardrails-kit) | Hardened `.claude/settings.json` + fail-closed `guard-bash.sh` & `guard-main-push.sh` (`v1.0.1`) |
| [llm-prompt-eval-starter](https://github.com/wei1212wei/llm-prompt-eval-starter) | Zero-dep LLM prompt regression runner with hard-fail `assert` vs soft `warn` severities (`v1.1.0`) |
| [ai-context-budget-cli](https://github.com/wei1212wei/ai-context-budget-cli) | Terminal & CI repo LLM token budget, agent-rule bloat & secret-leak auditor |
| [chrome-mv3-zero-backend-starter](https://github.com/wei1212wei/chrome-mv3-zero-backend-starter) | Review-friendly Chrome MV3 boilerplate + `privacy.html` + CWS preflight CLI |

---

## Want 50 Production AI Coding Prompts + 10 Lean Stack Rules + CLI Secret Redactor?

Grab our **[2026 AI Coding Agent Playbook & 50-Prompt Vault](https://weiwave3.gumroad.com/l/ai-coding-vault/LAUNCH25)** (**$3.75 one-time** — 25% off $5 with code `LAUNCH25`):
- 10 lean (`<35`-line) stack-specific `AGENTS.md` / `CLAUDE.md` templates
- 50 copy-paste debugging, architecture, security review & TDD prompts (Markdown + PromptSlash JSON)
- Standalone zero-dependency Node CLI log secret redactor

*(Free `$0+` Starter Pack also available at https://weiwave3.gumroad.com/l/dpxrvc)*

## License
MIT
