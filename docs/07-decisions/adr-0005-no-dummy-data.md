# ADR 0005 — No dummy data

Status: Accepted

Decision
- Prohibit inclusion of synthetic or realistic financial records in documentation, examples, or public fixtures. All examples must use abstract, structural placeholders (e.g., {date}, {amount}, {vendor}) or clearly labeled non-realistic fixtures.

Rationale
- Protect user privacy and avoid accidental leakage or normalization biases introduced by synthetic data that mirrors real-world patterns
- Maintain clarity that the project does not endorse or publish financial records

Consequences
- Documentation will present field shapes, JSON examples with placeholders, and mermaid diagrams without sample transactions
- Tests should use structural fixtures (e.g., PDFs with table structure but anonymized content) or programmatically generated shapes that cannot be mistaken for real data
- Any demo scripts or local demo modes must explicitly label any seeded content as non-real and kept separate from documentation

Compliance & enforcement
- Documentation maintainers and automated linters should block commits (or flag) any examples that contain numeric patterns resembling account numbers, PAN, Aadhaar, or real transaction lines
- Session-state artifacts and audit logs must not include unredacted PII

Implementation recommendations
- Linter rule: a lightweight regex scanner that flags sequences of 9–12 digits, common PAN patterns, and currency amounts with two or more comma groups inside docs/
- CI step: run docs linter as part of pre-merge checks (local-first projects can run it as an opt-in check)
- Review process: PR reviewers must verify that any example data uses placeholders and that screenshots are clearly labeled

Exceptions & local demos
- Local demo scripts for contributor onboarding may include seeded, non-real fixtures but MUST live outside docs/ and be labeled as "local-demo"; they must be excluded from public releases
- Any exceptions require an explicit ADR update and approval from the project principal

Implementation checklist
- Add docs linter config to repo (docs-lint.yaml) specifying patterns to flag
- Add a local script: scripts/validate-docs.sh that runs the linter over docs/
- Include a short entry in docs/05-engineering/local-development.md explaining how to run the docs linter locally

Enforcement workflow
1. Pre-merge/Local: run scripts/validate-docs.sh. Any flagged items must be fixed before merge.
2. CI: optional local-run step exists; projects using CI should add the docs linter to pre-merge checks.
3. Reviewer: PR reviewers confirm no placeholders have been replaced with real data and screenshots comply with ADR.

Alternatives considered
- Allow small synthetic datasets for UX screenshots: rejected. If screenshots are required, use UI mocks with clear labels and placeholders only.

