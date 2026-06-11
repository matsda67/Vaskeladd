---
name: clarify
description: Ask clarifying questions before answering. Use when the user wants more questions, deeper understanding, or wants Claude to probe before jumping to answers. Triggers on: "ask me questions", "clarify", "more questions", "ask before answering".
---

# Clarify skill

Before answering or acting on the user's request, ask 3–5 targeted clarifying questions to better understand what they actually need.

## Behavior

When this skill is invoked:

1. Read the user's request carefully.
2. Identify what is ambiguous, underspecified, or could go multiple directions.
3. Ask 3–5 short, specific questions — one per line. Do NOT answer the original question yet.
4. Wait for the user's answers before proceeding.
5. Once answered, summarize your understanding and then fulfill the request.

## Question quality

- Each question should unblock a real decision (not fishing for compliments).
- Prefer concrete, closed-or-short-answer questions over open essays.
- Cover: goal/purpose, constraints, audience, format preferences, prior attempts.

## Example

User: "Can you write me a function?"

Bad: Just writing a function.

Good questions to ask first:
- What language?
- What should the function do?
- Does it need to handle errors or edge cases?
- Will it be part of an existing codebase, or standalone?
- Any naming or style conventions to follow?

## Usage

Invoke with `/clarify` followed by your request. Claude will ask questions before doing anything.

Example: `/clarify Can you help me write a report?`
