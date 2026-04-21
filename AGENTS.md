# AGENTS.md — GRYBY E2E Testing Agent Instructions

> This file is read by **OpenAI Codex CLI** as system instructions.
> It is the Codex equivalent of `CLAUDE.md`. Both files coexist; Claude reads CLAUDE.md, Codex reads this file.

---

## Part A: Project Context

> **Full project rules are in `CLAUDE.md`** at the repo root. Read it in full before any work.
> Below is a condensed summary for quick orientation.

### Tech Stack
- **Frontend**: React 19 + TypeScript + Tailwind CSS + Vite → `frontend/`
- **Backend**: Spring Boot 3 + JPA + H2 (dev) / MySQL 8 (prod) + Flyway → `backend/`
- **Admin**: `frontend/admin/`, Doctor: `frontend/doctor/`, Caregiver: `frontend/caregiver/`

### How to Start the System
```bash
# 1. Start backend (H2 in-memory DB for dev)
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=h2 &

# 2. Start frontend
cd frontend && npm run dev:shanghai
```
- Patient UI: `http://localhost:3000/`
- Admin UI: `http://localhost:3000/admin.html`
- Login: `POST /api/v1/auth/login` with `{ phone: "13900139000", password: "admin123" }`

### Core Personas (Mock Data)
| Key | Name | Type | Disease |
|-----|------|------|---------|
| `li_main` | Li (primary) | Healthy | None |
| `li_father` | Li Daye | Sick R3 | Stroke + HTN |
| `li_mother` | Wang Dama | Sick R2 | T2DM + HTN |
| `li_wife` | Zhang | Healthy | None |
| `li_child` | Child | Healthy | None |

### Rule Documents (MUST READ before changing algorithm code)
- Rule index: `frontend/rules/README.md` (17 documents)
- Source-of-truth priority: `docs/H分.md` > `frontend/rules/*.md` > `frontend/docs/algorithm/*.md`

### Critical Constraints (from CLAUDE.md)
- **NEVER** invent H-score dimension names (correct structure: M1/M2/M3_PDC/M3_CHECK/M4)
- **NEVER** modify L0-L5 layer codes, GapType/ScheduleMode enums, or DiseaseCode enums
- **NEVER** modify data.sql seed data structure (append-only for test data)
- After modifying Java files, **backend must be restarted** (kill old process, rebuild, restart)

---

## Part B: E2E Testing Methodology

> Full methodology: `Backlog/test-docs/E2E-METHODOLOGY.md`
> Read that file before executing any test task.

### Quick Reference: Three Verification Modes

| Mode | When to Use | Done When |
|------|-------------|-----------|
| **A: Algorithm Harness** | Score calculation, rule execution, formula with a single correct answer | All assertions green |
| **B: Feature AutoResearch** | Page, API endpoint, component, binary works/doesn't | All scenarios pass |
| **C: Experience Loop** | Personalized content, subjective "appropriate for user" | User says "good enough" |

### Existing Test Infrastructure
```
Backlog/
  harness_run.py              # Main harness runner (--category, --persona, --original)
  h_score_calculator.py       # Python H-score v1.6 (source of truth)
  p_score_calculator.py       # Python P-score v1.5 (Monte Carlo)
  stratification_calculator.py # Stratification harness
  caregap_calculator.py       # CareGap harness
  caregap_harness.py          # CareGap assertion runner
  pathway_harness.py          # Pathway engine harness
  pipeline_harness.py         # Full pipeline (CFE→Strat→Gap→Pathway)
  bf05_harness.py             # Task engine harness
  expanded_baselines.json     # 65-persona baselines
  expanded_data.sql           # 55-persona H2 seed data

Backlog/test-harness/
  p0_contract_test.py         # 3 P0 contract tests
  anomaly_monitor.py          # 6 anomaly detection indicators
```

### Running a Harness
```bash
# Login + run full pipeline for a persona
curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r .token

# Run pipeline
curl -s -X POST http://localhost:8080/api/v1/admin/pipeline/{persona}/run-full \
  -H "Authorization: Bearer $TOKEN"

# Or use Python harness directly
cd Backlog && python3 harness_run.py --category h_score
cd Backlog && python3 pipeline_harness.py
cd Backlog && python3 bf05_harness.py
```

### AutoResearch Loop (Mode A Core Pattern)
```
1. Run harness → get FAIL list
2. Classify FAILs: EXTRA (unexpected output) vs MISSING (expected but absent)
3. Find systemic root cause (don't fix one-by-one)
4. Fix Java code
5. RESTART BACKEND (kill + rebuild + restart)
6. Re-run harness
7. Repeat until ALL GREEN
```

---

## Part C: Collaboration Protocol (Claude ↔ Codex)

### Role Assignment
| Role | Best For | Reason |
|------|----------|--------|
| **Claude** | Plan design, complex debug, new engine dev | Has project memory + 2 months context |
| **Codex** | Batch harness execution, AutoResearch loops, repetitive testing | Token-abundant, good at repetitive execution |
| **QinQin** | Switch commander, clinical review (Mode C), final acceptance | Human judgment only |

### Handoff Protocol

**Before starting work:**
1. Read `Backlog/test-docs/HANDOFF.md` (last entry)
2. Run `git log --oneline -10` to see recent changes
3. Understand what the previous AI did and what's next

**After finishing work:**
1. Append an entry to `Backlog/test-docs/HANDOFF.md` using this format:
```markdown
### [YYYY-MM-DD] [Codex/Claude] → [next AI or QinQin]
- **Completed**: what you did
- **Files changed**: list
- **Test status**: X/Y passed
- **Next steps**: specific tasks
- **Warnings**: pitfalls, known issues, restart needed?
```
2. `git add` changed files + HANDOFF.md
3. `git commit` with descriptive message

### Boundaries (What Codex Should NOT Do)
- Do NOT modify `CLAUDE.md` or `.claude/` directory (Claude's memory system)
- Do NOT modify `data.sql` seed data structure (append new test personas only)
- Do NOT modify `AGENTS.md` without QinQin's approval
- Do NOT push to remote (only QinQin pushes)
- Do NOT run `git reset --hard` or other destructive git operations
- Do NOT modify Flyway migration files (V*.sql) — create new ones if needed

### Boundaries (What Claude Should NOT Do)
- Do NOT modify `AGENTS.md` without QinQin's approval
- Do NOT skip reading HANDOFF.md when resuming after Codex worked

### Commit Message Convention
```
# For test infrastructure
test(BF-XX): description of what was tested

# For bug fixes found during testing
fix(backend): description of the fix

# Always include which AI authored
Co-Authored-By: Codex <noreply@openai.com>
# or
Co-Authored-By: Claude <noreply@anthropic.com>
```

---

## Part D: Current Test Progress

> Check `Backlog/test-docs/README.md` for the authoritative test index.

| Test | Status | Assertions |
|------|--------|------------|
| BF-01: H/P Score | ALL GREEN | 65/65 |
| BF-02: Stratification | ALL GREEN | 30/30 x 5track |
| BF-03: CareGap | ALL GREEN | 59/59 |
| BF-04: Pathway | ALL GREEN | 67/67 |
| BF-05: Task Engine | ALL GREEN | 53/53 |
| BF-06: E2E Integration | **NOT STARTED** | — |

### Pipeline Harness (Cross-Engine Consistency)
- 59/59 ALL GREEN — CFE ↔ CareGap ↔ Stratification ↔ Pathway 4-way assertion

### P0 Contract Tests
- 3 structural invariant tests (domain completeness, pathway coverage, sparse-data fallback)

### Anomaly Monitor
- 6 indicators scanning all personas for structural inconsistencies
