# ADR 0003: An ambiguity guard, because a passing ruleset is still not safe alone

**Status:** accepted · **Date:** 2026-12-11 · **Amended:** 2026-12-12 (second signal)

## Context
`tuned_v2` scores 100% precision on the synthetic set. Add one realistic case, a second Maya Chen at the same firm, and it merges the two women, because the personal-email record matches both on name + parent + freemail.

## Decision
A Calculated Insight over the Unified Link Individual DMO marks a unified profile ambiguous when either signal fires, so `identity_match_confidence__c = LOW` and the gate falls back to generic:

1. **Same division.** Two or more source records from one division. Each person has at most one record per division org, so two means two people.
2. **Email conflict (added 2026-12-12).** Two different work emails, or two different personal emails. One person has one of each.

## Why the second signal
A review found the first signal blind to a namesake who had only visited a *different* division: one record per division, so nothing to count. Under the `tuned` ruleset that let 3 of 9 mixed profiles reach the agent.

## Assumptions
* Each division org has already merged its own in-org duplicates. Phase 0 checks this on real data; if it fails, the guard needs an in-org dedupe step first.
* A person keeps one work email across division orgs. A job change or an email alias would trip signal 2 and cost that buyer a personalized greeting until the old address is retired. That is the safe direction to be wrong. Phase 0 measures how often it happens on real data.

## Evidence
On 1,097 records the guard blocks 0 true profiles. With the collision it catches the only false merge for `tuned_v2`. For `tuned` it catches 9 of 9 mixed profiles (6 on signal 1, 3 on signal 2). The ruleset still matters: every profile the guard stops becomes a generic conversation (`test_guard_catches_every_false_merge_for_tuned_but_the_ruleset_still_matters`).

## Known limit
Two namesakes at one firm, one seen only by a personal email and one only by a work email in another division, look exactly like one person with two emails. Neither signal fires. It is kept as an expected-failure test. The verified login on the current site names one of them, which is why the gate requires it.
