# E2E Testing Methodology — Three Verification Modes

> **Shared document**: Both Claude Code and OpenAI Codex reference this methodology.
> Original source: `~/.claude/skills/e2e-testing/SKILL.md` (Claude skill)

---

## Core Principle

> All E2E testing asserts one of three things:
> **a number is correct**, **a feature works**, or **an experience is appropriate**.
> Pick the right mode, then execute.

---

## Mode Selection

### Mode A: Algorithm Harness

**When**: Score calculations, formula implementations, rule execution — any output with a single correct numerical answer.

**Signals**: H/P/R scores, CCI, PDC, OOP rate, risk tier, CareGap triggers, stratification labels, pathway assignments, task generation counts.

**Flow**:
```
Define baseline (Python/manual) → Harness auto-compares → AutoResearch fixes → All green
Human involvement: Once at the start (define baselines)
Done when: All assertions green
```

**Four-Step Process**:
1. **Baseline Definition** (human-gated): Python reference scripts + core persona baselines
2. **Harness Script** (automated): Seed data → Call API → Compare → pass/fail
3. **AutoResearch Loop** (automated fixing): Run → Diagnose → Fix → Re-run → All green
4. **Expansion Validation** (anti-overfitting): 10 → 65 → 200 → random fuzz

### Mode B: Feature AutoResearch

**When**: Building/modifying a page, API endpoint, component, or user flow where correctness is binary (works/doesn't).

**Signals**: New pages, API endpoints, navigation, CRUD, data display, configuration changes.

**Flow**:
```
Build → Test each persona path → Fix issues → Verify all paths work
Human involvement: Once at the end (acceptance)
Done when: All scenarios pass, user accepts
```

### Mode C: Experience Loop

**When**: Personalized content, recommendations, messaging — any output where "appropriate for this user" is subjective.

**Signals**: Content varying by user type, recommendations, role-dependent dashboards, age/disease-dependent UI.

**Flow**:
```
Generate persona matrix → Walk through → AI analyzes patterns →
User reviews report → Execute changes → Re-walk → Iterate
Human involvement: Each round (review analysis, make decisions)
Done when: User says "good enough"
```

### Mixed Mode

Tasks spanning multiple modes run sequentially: **A first** (correctness) → **B** (functionality) → **C** (experience).

---

## Mode A Detail: AutoResearch Loop

This is the core "self-healing" loop for algorithm testing:

```
Step 1: Run harness
         ↓
Step 2: Collect FAIL list
         ↓
Step 3: Classify failures
         - EXTRA: unexpected output (system produced something it shouldn't)
         - MISSING: expected output absent (system didn't produce what it should)
         ↓
Step 4: Find systemic root cause
         - Don't fix one-by-one; look for the pattern
         - Common roots: wrong threshold, missing enum, inverted condition
         ↓
Step 5: Fix code (usually Java backend)
         ↓
Step 6: RESTART BACKEND ← CRITICAL (kill old process, rebuild, restart)
         ↓
Step 7: Re-run harness
         ↓
Step 8: If still FAILs → back to Step 2
         If ALL GREEN → done, write report
```

**Key lessons from prior rounds**:
- `enrollee.startsWith(rule + ".")` not the reverse (ICD matching semantics)
- After Java changes, old process must be killed — H2 in-memory DB resets on restart
- INSERT into H2 must list all columns explicitly (no DEFAULT constraints)
- Assertions must be based on source-of-truth docs (`docs/H分.md`), not summaries (`frontend/rules/*.md`)

---

## Test Plan Templates

### Mode A Plan Template
```markdown
## Algorithm Harness Test Plan: [Engine Name]

### Target
- Testing: [what calculation/rule]
- Source of truth: [Python script / docs path]
- Code under test: [Java class + line range]

### Baseline Assertions (N personas)
| Persona | Input Summary | Expected Output | Tolerance |
|---------|--------------|-----------------|-----------|
| ... | ... | ... | ... |

### Execution
1. Seed data (data.sql or API)
2. Restart backend
3. Run harness: `python3 Backlog/xxx_harness.py`
4. Report: PASS/FAIL per persona

### On FAIL
- AutoResearch loop (see above)
```

### Mode B Plan Template
```markdown
## Feature E2E Test Plan: [Feature Name]

### Target
- Feature: [description]
- Pages: [files]
- API endpoints: [paths]

### Test Matrix
| Scenario | Persona | Action | Expected Result |
|----------|---------|--------|-----------------|
| ... | ... | ... | ... |

### Execution
1. Set up test data
2. Call API / render page per scenario
3. Verify correct behavior
4. Fix failures, re-test
```

### Mode C Plan Template
```markdown
## Experience Loop Plan: [Feature Name]

### Experience Question
"Does each user type see appropriate [content]?"

### Persona Matrix
| # | Age | Disease | Risk | Layer | Key Characteristics |
|---|-----|---------|------|-------|---------------------|
| ... | ... | ... | ... | ... | ... |

### Walkthrough Checklist (per persona)
- [ ] What content does this persona see?
- [ ] Is it appropriate for their condition?
- [ ] Any irrelevant or harmful content?
- [ ] Consistent with similar personas?

### Analysis → Decision → Execute → Re-walk
```

---

## HGI Project-Specific Context

### Persona Sources
- 5 core: `li_main`, `li_father`, `li_mother`, `li_wife`, `li_child`
- 10 original baseline: in `Backlog/h_score_calculator.py`
- 65 expanded: `Backlog/expanded_baselines.json` + `Backlog/expanded_data.sql`
- Extended: generate via `Backlog/expanded_generator.py`

### Backend API Authentication
```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r .token)
```

### Key Endpoints
| Endpoint | Purpose |
|----------|---------|
| `POST /api/v1/admin/pipeline/{persona}/run-full` | Full engine pipeline |
| `POST /api/v1/admin/hgi/{key}/recalculate` | H/P score recalculation |
| `GET /api/v1/health/{key}/score-explain` | Score breakdown |
| `POST /api/v1/admin/cfe/{key}/evaluate` | CFE feature evaluation |
| `GET /api/v1/admin/stratification/{key}` | Stratification result |
| `GET /api/v1/admin/caregap/{key}/evaluate` | CareGap evaluation |
| `POST /api/v1/admin/pathway/{key}/assign` | Pathway assignment |

### Score Tolerances
- H-score: +/- 2.0
- P-score: +/- 5
- Stratification: exact match (enum values)
- CareGap: exact match (gap IDs)
- Pathway: exact match (enrollment state)
