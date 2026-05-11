Non-functional requirements

- Privacy: prefer local processing; PII minimization
- Performance: PDF parsing should complete within acceptable UX bounds (configurable)
- Reliability: idempotent import operations
- Testability: end-to-end tests for ingestion and persistence
- Observability: logs, metrics for ingestion success and failures