# ADR 0003: An ambiguity guard, because a passing ruleset is still not safe alone

**Status:** accepted · **Date:** 2026-12-11

## Context
`tuned_v2` scores 100% precision on the synthetic set. Add one realistic case, a second Maya Chen at the same firm, and it merges the two women, because the personal-email record matches both on name + parent + freemail.

## Decision
A Calculated Insight over the Unified Link Individual DMO counts source records per unified profile per division. Two or more from the same division means two people were merged (each person has at most one record per division org), so `identity_match_confidence__c = LOW` and the gate falls back to generic.

## Assumption
Each division org has already merged its own in-org duplicates, so a person has at most one record per division. Phase 0 checks this on real data; if it fails, the guard needs an in-org dedupe step first.

## Evidence
On 1,097 records the guard blocks 0 true profiles. With the collision it catches the only false merge for `tuned_v2`. For `tuned` it catches 6 of 9 false merges, and 3 still reach the agent, so the guard is not a substitute for the right ruleset (`test_guard_is_not_enough_to_save_tuned`).
