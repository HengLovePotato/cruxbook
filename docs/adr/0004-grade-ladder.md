---
status: accepted
date: 2026-12-26
---

# Store grades as entered plus an index on a per-discipline ladder

## Context and problem statement

Climbers grade boulders in V or Fontainebleau and routes in YDS or French. They often log a climb in the scale on the wall but want to see everything in their own scale, and the pyramid and "hardest send" need to compare grades across scales. How should grades be stored?

## Decision drivers

- Never lose what the climber typed (the gym's grade is the truth for them).
- Sort and compare across scales with an index.
- Show grades in each viewer's preferred scale.
- Reject grades that don't exist in the chosen scale.

## Considered options

1. Free-text grade only.
2. Convert to one canonical scale on input and store only that.
3. Store `grade_label` + `grade_scale` as entered, plus `grade_index` on one ladder per discipline.

## Decision outcome

Chosen option: **3**. The boulder ladder uses Fontainebleau steps (finer than V). Each V grade is indexed at the easiest Font step it covers, so V3 sits at 6A. The route ladder uses French steps mapped one-to-one to YDS. Labels are normalised (`v4` → `V4`, `6b+` → `6B+` in Font, `7A+` → `7a+` in French). Unknown labels are a 422 listing the valid grades. A CHECK constraint ties the scale to the discipline.

### Consequences

- Good: the original grade is always shown on hover ("Logged as V4 (V)") and on the climb page.
- Good: `grade_index` makes "hardest first", best sends and the pyramid simple integer comparisons.
- Bad: conversions are approximate. Published charts disagree, and Font → V is many-to-one, so converting V back to Font gives the easiest equivalent. The README and ARCHITECTURE say so.
- Neutral: other scales (UIAA, British E-grades, colour circuits) would need new ladders or a mapping, which would be a new ADR.
