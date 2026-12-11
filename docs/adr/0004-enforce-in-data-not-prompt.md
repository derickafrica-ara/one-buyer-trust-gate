# ADR 0004: Enforce trust in the data, not in the prompt

**Status:** accepted · **Date:** 2026-12-11

## Decision
The agent receives a payload projected through an allowlist (`policy/trust_policy.yaml`). Deal amounts, pricing, contract terms, entitlement values, renewal dates and all Ratings analytical data are removed before any model sees the record. A `never` list re-checks the result and throws if a forbidden path survives. Topic guardrails (the `ratings_firewall` topic) are the second layer, not the first.

## Why
A prompt instruction is a request; a missing field is a guarantee. With the values absent, prompt injection has nothing to extract: 1,654 forbidden values, 48 adversarial prompts, 0 in any payload or reply.

## Consequences
The policy is one YAML file. Salesforce Custom Metadata is generated from it and CI fails on drift. Widening what an agent may see is a reviewed code change, not a prompt edit.
