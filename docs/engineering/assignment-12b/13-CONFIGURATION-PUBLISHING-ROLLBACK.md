# 13 — Configuration publishing and rollback procedures

**Status:** NOT IMPLEMENTED as a unified engine  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

## Existing precedents

- Guide CMS: versions and rollback APIs under `/api/admin/guides/[id]/versions` and `/rollback`
- Legal Center: version + publish + re-acceptance
- Invitation template active/inactive publish

## Platform settings today

`AdminSetting` upserts the current JSON value. There is no draft, scheduled activation, approval workflow, or rollback table for general configuration.

Until a reviewed additive model exists, operators must not treat `/admin/services` as a versioned configuration publisher.

Live financial and biometric gates remain environment/regulatory controls, not casual admin publishes.
