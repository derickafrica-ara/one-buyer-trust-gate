# ADR 0001: Identity is the riskiest assumption, so it is the one we validate

**Status:** accepted · **Date:** 2026-12-11

## Context
Four division orgs each run Piper. Cross-division value only exists if the same buyer is recognized across sites. Five things could fail: identity accuracy, freshness, latency, leakage and Piper's ability to read unified data.

## Decision
Validate identity first and hardest. Freshness and latency degrade gracefully (the agent falls back to generic). A false merge does not degrade gracefully: it personalizes confidently with someone else's data, and every field-level control still says "allowed".

## Consequences
The rollout gate is a precision gate (≥ 98%), not a recall gate. We accept that the real Maya Chen gets a generic greeting when a second Maya Chen exists at her firm (scenario S4). A missed personalization costs a little revenue; a wrong-buyer disclosure costs trust and, for Ratings, regulatory exposure.
