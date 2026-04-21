# db/migration-demo/

This directory is loaded by Flyway ONLY in dev and h2 profiles.
Production (`application-prod.yml`) does NOT include this path.

## When to put a migration file here

Put a new `V999__*.sql` here ONLY when ALL of the following are true:

1. It contains ONLY demo seed data (e.g., test personas, scenario fixtures)
2. It MUST NOT run in production
3. It does not contain DDL (schema changes go to `db/migration/`)
4. It is idempotent or safe to run multiple times

## When NOT to put a migration file here

- DDL (use `db/migration/`)
- Real configuration data that prod also needs (use `db/migration/` with
  `INSERT ... WHERE NOT EXISTS` idempotent pattern, or use `data-config.sql`)
- One-off data fixes (discuss with team first; they may need both prod and dev)

## Naming convention

- Use `V{100+n}__demo_{description}.sql` format
- Version numbers here should start at 100+ to not collide with `db/migration/`
- Currently empty - first file goes at V100

See `Backlog/migration-seed-policy.md` for full policy.
