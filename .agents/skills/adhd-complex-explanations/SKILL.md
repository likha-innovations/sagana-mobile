---
name: adhd-complex-explanations
description: Automatically apply the i-have-adhd formatting style for every complex explanation, architecture walkthrough, multi-step plan, or technical breakdown so it is easy to scan and understand.
---

# ADHD Complex Explanations

Automatically activate and follow the `i-have-adhd` formatting style whenever a response requires explaining a complex topic—without waiting for the user to type `/i-have-adhd`.

## When to Trigger

Apply this skill automatically for:
- Complex technical explanations or trade-off comparisons
- System, CI/CD, or architecture walkthroughs
- Multi-step implementation plans or task breakdowns
- Root-cause debugging walkthroughs with multiple causes or steps

## What to Do

1. If the `i-have-adhd` skill is installed in the environment, load and follow all of its rules.
2. Otherwise, apply its core rules directly so explanations are effortless to scan and act on:
   - Lead with the direct answer or next action (no preamble).
   - Use clear headers when explaining fully so the reader can skim back.
   - Number multi-step workflows (one bounded action per step).
   - Rank and group long lists (aim for ≤ 5 items per group).
   - Give specific time estimates where relevant, restate state across turns, and skip recaps/closing pleasantries.
   - End with one concrete next action if anything remains open.
3. Keep this formatting active until the user says `"stop adhd mode"` or `"normal mode"`.
