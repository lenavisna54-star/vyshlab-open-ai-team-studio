# Contributing

Welcome! Team Studio is an early-stage, local-first project. Useful contributions include reproducible behavior-contract examples, accessibility improvements, validation and test coverage.

1. Open an issue describing the problem, expected behavior and a minimal reproduction (use synthetic data).
2. Fork the repository, make a focused change, and run `node --test core.test.js resilience.test.js contracts.test.js review.test.js audit.test.js`.
3. For UI changes, serve the project locally and exercise the English and Russian interfaces at desktop and mobile widths. See the README for the browser smoke test.
4. Submit a pull request explaining what changed, how you tested it, and any remaining limitations.

Preserve the local-first, dependency-free runtime and deterministic contract semantics. Do not make a rejected human approval pass by substituting an agent. Do not describe simulated behavior as actual model execution or a security guarantee. Avoid publishing private projects, credentials, personal information or proprietary prompts in issues, examples or pull requests.

Contributions are provided under the project's MIT License. Please only submit material you have the right to share.
