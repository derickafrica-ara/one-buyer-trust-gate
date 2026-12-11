# ADR 0002: MDM's parent party id gates person-level fuzzy matching

**Status:** accepted · **Date:** 2026-12-11

## Context
Exact email matching (R1) misses 111 of 616 true cross-division pairs, 90 of them because one side uses a personal email. Name matching alone (naive) merges strangers: 54.4% precision, 517 false pairs.

## Decision
R2 links two records only if the normalized names match, **both** carry the same MDM parent party id, **and** one side is a freemail address (`tuned_v2`). Data 360 consumes MDM's party ids; it does not re-match companies.

## Alternatives rejected
* `tuned` (name + MDM parent, no freemail condition): 97.3% precision, 17 false pairs. Fails the gate. It looks reasonable, which is why it is in the demo.
* Person mastering in MDM: higher cost and lead time; kept as the fallback if recall fails on real data.

## Consequences
Precision depends on MDM parent quality. That is assumption 1 in the handoff.
