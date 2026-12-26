# TraceLens Local

**Compare AI agent runs without sending your traces anywhere.**

[**Try the live demo →**](https://kiza120.github.io/tracelens-local/) · [Latest preview release](https://github.com/Kiza120/tracelens-local/releases/tag/v0.1.1)

Load the synthetic example instantly. The demo is hosted on GitHub Pages; imported trace contents are processed in the browser, not uploaded.



A dependency-free offline browser tool and Node.js CLI for reviewing OpenTelemetry GenAI trace exports before sharing or shipping changes.
 
![Actual desktop dashboard with synthetic traces](dashboard.png)


## Why this exists

OpenTelemetry makes AI application traces useful for debugging latency, token consumption and errors, but captured prompt and tool-call content can be sensitive. This project focuses on **local comparison** rather than collecting, transmitting or executing traces.

- [OpenTelemetry GenAI observability guide](https://opentelemetry.io/blog/2026/genai-observability/)
- [Official MCP Inspector](https://github.com/modelcontextprotocol/inspector) — live server debugging, a complementary tool.

This is a small new utility, not a replacement for full observability platforms or a security scanner. Demand, adoption and novelty have not been independently established.

## Quick start

Download or clone this repository. Open **index.html** in a browser and click **Load synthetic demo**. No account, API key, server, dependencies or installation required to use the browser application. Select two OTLP JSON exports to compare your own data.

For CI, with Node.js 20+:

```sh
node cli.mjs baseline.json candidate.json
node cli.mjs baseline.json candidate.json --gate
npm test
npm run build
```

The example gate intentionally exits **2** (review findings); exit 0 means no configured findings, and exit 1 means invalid input. Default thresholds are 20% for p95 and input/output totals. The web application allows user-configurable thresholds. No API cost rates are assumed.

## Supported input

OpenTelemetry OTLP JSON containing `resourceSpans[].scopeSpans[].spans[]`, or a flat array of spans. Timestamps are decimal Unix nanoseconds; duration is calculated with BigInt subtraction before conversion to milliseconds. Supported attributes include `gen_ai.operation.name`, `gen_ai.tool.name`, `gen_ai.usage.input_tokens` and `gen_ai.usage.output_tokens`. See examples. Limits: up to 5 MiB and 20,000 spans. No gRPC, protobuf or JSONL at present.

## What is compared?

- Span p50 and p95 (nearest rank) and timestamp coverage; these are not request-level latency.
- Reported model token totals and coverage (missing values remain missing).
- Error-status spans, content-field flags and credential-like field-name flags.
- Both total counts and the span mix; use matched workloads and instrumentation. Duplicate/nested spans can inflate totals.
- An aggregate-only JSON report (no original values, IDs, filenames, tool names or prompt text). Aggregates can still be sensitive: review before sharing.

### Architecture

```mermaid
flowchart LR
  A[OTLP baseline] --> P[Bounded parser]
  B[OTLP candidate] --> P
  P --> N[Numeric metadata only]
  N --> C[Comparison engine]
  C --> D[Offline dashboard]
  C --> E[Node CLI / CI gate]
  C --> F[Aggregate JSON]
```

The dashboard is generated from the same pure JavaScript core as the CLI. The example traces are synthetic and intentionally contain a regression. The browser has a restrictive Content Security Policy and no network/storage code; no raw values are used in reports. Imported files are read locally. Clear discards the application state but is not a guarantee of secure memory erasure.

## Limitations and responsible use

Field-name flags are limited heuristics, not credential detection or anonymization. They can miss secrets in arbitrary data; their presence does not establish a leak. Resource attributes are not scanned. Up to the first 1,000 valid span/event attributes are examined. Inputs should be trusted as files, not as instructions. No external API or tool calls are executed. Schema handling is not a full OTLP validator, and current GenAI conventions evolve. Cost and causal attribution are not estimated. The gate is an aid to review, not a production safety guarantee.

## Verification

`npm test`: 10 deterministic core tests plus one minimal-DOM UI test. `python browser_test.py`: optional Playwright and Chromium (Linux) tests for desktop/mobile viewport and download/import. Core and CLI checked using synthetic data. Chromium desktop and mobile-width browser checks passed; Firefox and WebKit not tested. See `verification.md`. Contributions and issue reports welcome (do not include real traces or credentials).

## Development

Created as an AI-assisted engineering portfolio project by Renata Golisz; design, implementation and testing assisted by ChatGPT. Version v0.1.1; no claims of adoption or proven real-world impact.
