# ADR 0005: One gate, any model

**Status:** accepted · **Date:** 2026-12-11

## Context
Agentforce is the agent runtime, and the customer will also use Claude and other models (Salesforce's Claude and OpenAI partnerships make that likely, in Slack and elsewhere).

## Decision
The gate and projection live below the model: in Apex for Agentforce, and in the same Python for Claude through an MCP tool (`claude_mcp/trustgate_mcp.py`). The verified identity comes from the host session, never from a tool argument, because a model can be talked into passing any email.

## Consequences
Swapping or adding a model cannot widen what a model sees. The evals run the same 48 prompts against the offline stand-in, against Claude (`--responder claude`), and against a deployed Agentforce agent (`--agentforce`).
