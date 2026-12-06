# Monitoring

## Observability stack

- **Logging:** structured JSON logs via `src/server/observability/logger.ts`.
  Sensitive keys are redacted. Enable with `STRUCTURED_LOGGING=true`.
- **Tracing:** correlation IDs (`x-correlation-id`) propagated through requests
  and jobs via `src/server/observability/tracing.ts`.
- **Error monitoring:** Sentry boundary in
  `src/server/infrastructure/monitoring/sentry.ts`. The SDK is not installed by
  default; set `SENTRY_DSN` and call `initSentry()` at process start.

## What to monitor

- Request latency and error rate per route.
- Generation status distribution and reconciliation volume.
- Provider error categories and retry rates.
- Rate-limit rejections.
- Audit events for security-relevant operations.

## Alerts

Configure alerts for:

- Elevated 5xx rates.
- A spike in `provider_unknown` or ambiguous generation statuses.
- Repeated auth failures or cross-workspace access attempts.
- Storage signed-URL creation failures.

## Local inspection

```bash
curl -s http://localhost:3000/api/health
```

Returns service status, environment, and Supabase configuration state.
