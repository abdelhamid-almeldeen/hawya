# Incident Response

## Severity levels

| Level | Example | Response |
| --- | --- | --- |
| P1 | Data breach, production down, RLS bypass | Immediate; page on-call |
| P2 | Provider outage, elevated 5xx, generation failures | Within 1 hour |
| P3 | Degraded feature, single-tenant issue | Next business day |

## Immediate actions

1. **Stop the bleeding.** Roll back the last deployment (Vercel) or disable the
   affected feature.
2. **Preserve evidence.** Export logs and audit events before rotating
   anything.
3. **Communicate.** Post a status update if customers are affected.

## Security incidents

If you suspect a data breach or credential exposure:

1. Rotate the affected credentials immediately (Supabase service role key,
   provider secrets via the secrets store).
2. Revoke active sessions in the Supabase dashboard.
3. Review `audit_events` for the affected workspace.
4. Do not delete evidence; export it first.

## Provider incidents

If a provider is failing:

1. Check the provider's status page.
2. Route traffic to a fallback provider via `ProviderRegistry` if configured.
3. Reconcile ambiguous generations before retrying.

## Post-incident

- Write a blameless postmortem.
- Add a regression test that would have caught the issue.
- Update runbooks and alerts.

## Contacts

Define on-call contacts and escalation paths in the team's incident channel.
