# Verification — v0.1.1
Environment: Linux, Node 24.24.0, Chromium 158.0.8127.0 (headless Chromium distribution from @sparticuz/chromium, used only for QA).
- 11 automated Node tests (10 pure core + one minimal DOM interaction).
- Real Chromium tests at 1440 × 1080 and 390 × 844: sample load, local file import, aggregate JSON download, clear, malformed input, no horizontal overflow, no HTTP(S) requests observed.
- Synthetic baseline/candidate: P95 span duration 1,100 → 1,900 ms, input tokens 1,550 → 2,050, errors 0 → 1, five review flags.
- CLI gate exit 0 on identical baseline; 2 on synthetic regression.
- Browser tests wait for asynchronous local reads before assertions. The first browser test attempt had an asynchronous assertion race; the test was fixed and rerun.
- Native mobile, Firefox, WebKit and production telemetry have not been tested; no penetration test. Field flags are heuristic.
- No third-party runtime dependencies. AI-assisted development.
