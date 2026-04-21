# Migration & Seed Data Policy

> Created: 2026-04-12 (S49)
> Owner: Backend team
> Audience: Every developer who adds migrations or seed data

## Core Principle

**Flyway history is immutable.** Once a migration file is merged and has been
executed in any environment, its content must not be edited. Production
cleanliness must be achieved by:

1. Auditing what already exists
2. Accepting historical demo pollution as known debt
3. Preventing future pollution
4. Using deployment strategy (`baseline`, `sql.init.mode`, `flyway.locations`)
   to bypass historical demo seed in real environments

Audit source of truth: [migration-seed-audit.md](/Users/qq.huang/COPY-practice/Backlog/migration-seed-audit.md)

## Directory & Naming Conventions

| Directory | File pattern | Purpose | Runs in |
|---|---|---|---|
| `db/migration/` | `V{n}__{desc}.sql` | DDL + idempotent config seed | dev, h2, prod |
| `db/migration-demo/` | `V{100+n}__demo_{desc}.sql` | Demo/test persona seed | dev, h2 only |

## Rules For New Migration Files

### Always applies

1. Version number must be unique and strictly increasing
2. Never edit an already merged migration
3. DDL always goes to `db/migration/`
4. Any config `INSERT` must be idempotent (`WHERE NOT EXISTS`, `MERGE`, or equivalent)

### Config data

Put it in `db/migration/` if all of the following are true:

- It is real business configuration
- Production also needs it
- It is reviewable and idempotent

Examples:
- city parameters
- product catalogs
- rules / metrics / template dictionaries

### Demo data

Put it in `db/migration-demo/` only if all of the following are true:

- It contains persona/test/scenario seed
- Production must never run it
- It contains no DDL
- It is safe to rerun

Examples:
- `li_*`, `bf04_*`, `bf05_*`
- scenario fixtures for local QA

### data-*.sql files

| File | Loaded by | Purpose |
|---|---|---|
| `data-config.sql` | dev, h2 | Idempotent config seed not yet in a migration |
| `data-demo.sql` | dev, h2 | Demo persona + scenario seed |
| `data.sql` | — | Do not re-introduce. It was split in S49. |

## Deployment Strategy

### Hard Rule

**Production must not run `V1..V<latest>` from scratch on an empty database.**

Historical migrations contain demo seed. If Flyway applies them to an empty
production database, demo data will be injected into real environments.

This is a release gate, not a suggestion.

### Approved production paths

#### Path 1: Baseline from existing real database

Preferred for医保局 / real-data integration:

1. Start from an existing target database
2. Set `baseline-on-migrate: true`
3. Set `baseline-version` to the already-present schema version
4. Only run migrations newer than baseline

#### Path 2: Baseline from isolated pilot snapshot

1. Import reviewed snapshot into pilot environment
2. Set the same baseline strategy
3. Verify no demo records leaked before go-live

#### Path 3: DDL extract for rare greenfield cases

1. Extract DDL-only statements from history
2. Apply DDL manually
3. Baseline Flyway to current version
4. Continue with normal incremental migrations

### Absolutely prohibited in production

- `baseline-on-migrate: false` against an empty prod database
- `sql.init.mode: always`
- `flyway.locations` including `db/migration-demo`
- Any deploy path that would execute `V2__seed_demo_data.sql` on prod

## Environment Checklist

| Variable / Setting | Production expectation |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `spring.sql.init.mode` | `never` |
| `spring.flyway.locations` | `classpath:db/migration` |
| `spring.flyway.validate-on-migrate` | `true` |
| `spring.flyway.baseline-on-migrate` | `false` by default, only enable intentionally during baseline |

## Review Checklist

Before merging any PR that adds a migration or modifies `data-*.sql`:

- [ ] Does the file belong in `db/migration/` or `db/migration-demo/`?
- [ ] If it contains `INSERT`, is it idempotent?
- [ ] If it is demo data, is it clearly excluded from prod?
- [ ] If it is config data, is it safe for production?
- [ ] Has H2 startup been smoked?
- [ ] Has the change been reflected in audit/policy docs if it adds a new seed pattern?
