---
name: spec-driven-development
description: Use when planning, creating, changing, or reviewing backend API features through specs, requirements, API contracts, data model notes, acceptance criteria, tests, and verification in this Express TypeScript backend.
---

# Backend Spec Driven Development

Use this skill to keep backend feature work tied to an explicit spec before implementation.

## Core Workflow

1. Find an existing backend spec in `specs/` that matches the requested feature.
2. If none exists, create a focused spec before changing implementation code.
3. Capture purpose, actors, access rules, scope, API contract, data model, service rules, env/integration notes, acceptance criteria, test plan, and open questions.
4. Give requirements stable IDs such as `USR-001`, `AUTH-003`, or `BILLING-002`.
5. Map acceptance criteria and tests back to those requirement IDs.
6. Implement the smallest backend change that satisfies the accepted criteria.
7. Update the spec if implementation reveals a contract or behavior mismatch.
8. Run relevant verification commands and report the results.

## Spec Location

Store feature specs in `specs/`.

Use kebab-case filenames:

```txt
specs/users-api.md
specs/auth-password-reset.md
specs/storage-api.md
```

## Required Spec Sections

Each backend feature spec should include:

* `Purpose` - why the backend change exists.
* `Actors & Access` - roles, auth state, ownership, tenant or admin constraints.
* `In Scope` - behavior owned by this backend change.
* `Out of Scope` - nearby behavior intentionally excluded.
* `Functional Requirements` - numbered, testable backend requirements.
* `API Contract` - method, route, auth, request DTO, query params, response body, status behavior.
* `Data Model` - model fields, indexes, relationships, migrations or seed data if needed.
* `Service Rules` - business rules, validation beyond DTO shape, side effects, idempotency, transactions if relevant.
* `Env & Integrations` - env vars, external providers, webhooks, queues, email templates, file storage.
* `Errors & Security` - expected errors, role failures, secret handling, rate or abuse considerations if relevant.
* `Acceptance Criteria` - observable proof that requirements are met.
* `Test Plan` - unit, integration, and contract coverage to add or update.
* `Open Questions` - unresolved product or implementation decisions.

## Repository Rules

* Preserve the current layer-based backend structure.
* Keep controllers thin and put business behavior in services.
* Use DTO classes with `class-validator`, `class-transformer`, and `@ResponseSchema` so validation and Swagger stay aligned.
* Use existing auth helpers, `Roles`, `@Authorized`, `@CurrentUser`, and OpenAPI bearer security metadata.
* Use existing `CRUD`, `FilterQueryParams`, and `{ data, meta }` response patterns for list endpoints.
* Add env changes to both `.env.example` and `src/env.ts`.
* Mock external systems in tests unless the spec explicitly calls for integration coverage.
* Keep changes scoped to the spec unless the user approves broader cleanup.

## Acceptance Criteria Pattern

Write acceptance criteria as backend-observable outcomes.

```txt
AC-USR-001: Given an admin user, when POST /api/user receives a valid body, then a user document is created and the response is { message: "User created successfully" }.
AC-USR-002: Given a non-admin user, when GET /api/user is requested, then authorization fails and no user list is returned.
AC-USR-003: Given invalid request data, when validation runs, then the API returns a validation error and does not write to MongoDB.
```

## Test Plan Defaults

Choose test depth based on risk:

* Service tests for business rules, persistence orchestration, auth-sensitive decisions, and external-provider wrappers.
* Utility tests for pure helpers, filters, transformers, and env parsing.
* Controller or route tests for auth decorators, DTO validation, response envelopes, and Swagger-facing contract changes.
* Build verification when DTOs, decorators, Typegoose models, env, or loaders change.

## Verification Defaults

Use the smallest useful set:

```txt
npm run format:check
npm run lint:check
npm run test
npm run build
```

For spec-only changes, no app checks are required unless the user asks.

## Response Pattern

When using this skill, tell the user:

* which spec was created or updated,
* which requirement IDs or acceptance criteria changed,
* which backend files were implemented or tested,
* which verification commands passed or could not be run.
