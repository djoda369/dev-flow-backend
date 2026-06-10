---
name: code-organisation
description: Use whenever creating, editing, or reviewing this backend Express TypeScript API. Defines layer-based project structure, Nest-like controller/service/model/type separation, validation, dependency injection, auth, Swagger, error handling, tests, and Node Express backend best practices.
---

# Backend Project Organisation

Use this skill to keep backend code tidy, predictable, and aligned with this template.

This API is Node 20 + TypeScript with Express, `routing-controllers`, `typedi`, Mongoose/Typegoose, `class-validator`, `class-transformer`, and generated Swagger. It mimics NestJS through decorators, DTO classes, dependency injection, and clear layers.

## Folder Structure

Keep the current layer-based structure:

* `src/api/controllers` - HTTP routing, auth decorators, request parsing, response schemas.
* `src/api/services` - business logic, persistence orchestration, external integrations.
* `src/api/models` - Typegoose document classes and Mongoose model registration.
* `src/api/types` - DTOs, query params, response classes, shared API contracts.
* `src/api/middlewares` - `routing-controllers` middleware only.
* `src/auth` - authorization and current-user checkers.
* `src/loaders` - app bootstrap, Express setup, Mongoose, Swagger, monitoring, logging.
* `src/utils` - reusable helpers with no domain ownership.
* `src/database` - seed scripts and database setup utilities.
* `src/decorators` - reusable decorators.
* `src/env.ts` and `src/utils/env` - environment parsing and normalization.

Do not edit `dist/`. Do not create feature-module folders unless the user explicitly asks to change the architecture.

## Feature Implementation Order

When adding or changing a backend feature, work in this order:

1. Inspect nearby controllers, services, models, and types for naming and response patterns.
2. Add or update the Typegoose model in `src/api/models`.
3. Add request, query, and response DTO classes in `src/api/types`.
4. Add business logic in a service under `src/api/services`.
5. Add controller endpoints under `src/api/controllers`.
6. Add env, loader, middleware, auth, or utility changes only when the feature truly needs them.
7. Add focused Jest tests near the covered code.
8. Run the smallest useful verification commands.

## Controllers

Controllers should be thin.

* Use `@JsonController`, HTTP method decorators, `@Body`, `@Param`, `@QueryParams`, `@CurrentUser`, `@Authorized`, `@OpenAPI`, and `@ResponseSchema`.
* Inject services through the constructor.
* Do not access Mongoose models directly from controllers.
* Do not put external SDK calls, complex business rules, hashing, token creation, or persistence orchestration in controllers for new code.
* Use `plainToInstance` when normalizing query params, following the existing filter pattern.
* Protected routes must include both `@Authorized(...)` and `@OpenAPI({ security: [{ bearerAuth: [] }] })`.
* Public routes should make the absence of auth intentional.
* Return stable response envelopes:
  * single resource: `{ data }`
  * list resource: `{ data, meta }`
  * mutation with no returned resource: `{ message }` or `{}`
* Never expose password hashes, secrets, tokens other than login tokens, or internal error details.

## Services

Services own business behavior.

* Keep service methods cohesive and named by business action, not HTTP route.
* Use `CRUD<T>` for common create, read, update, delete, filter, count, and aggregate behavior.
* Configure `searchFields` in the service constructor when using `filter`.
* Inject Mongoose models with `@Inject(ModelClass.name)` and register the model in the model file with `Container.set(ModelClass.name, Model)`.
* Use `@Service()` for standalone services or services resolved directly from `typedi`.
* Wrap external providers such as Mailjet, Stripe, Twilio, AWS, or SendGrid behind service methods.
* Keep password hashing, token creation, authorization-sensitive decisions, and multi-step writes in services for new code.
* Prefer `routing-controllers` `HttpError` or its subclasses for expected client errors.
* Keep logs useful and scrubbed of secrets.

## Models And Types

Models define persisted documents. Types define API contracts.

* Model classes live in `src/api/models/*.model.ts`.
* Extend `Document` or `DocumentWithTimestamps` where appropriate.
* Use Typegoose `@prop` for persisted fields.
* Use `@Expose` only for fields that are safe in API responses.
* Use `class-validator` decorators on model and DTO fields so validation and Swagger stay useful.
* Register every Typegoose model with `Container.set(Entity.name, EntityModel)`.
* DTOs and response classes live in `src/api/types/*.types.ts`.
* Use `PickType` and `OmitType` from `@nestjs/swagger` to derive DTOs from model classes when that keeps contracts clear.
* Keep create, update, query, and response classes separate when their validation or exposed fields differ.
* Use `@ValidateNested` and `@Type` for nested response bodies.

## Filtering And Pagination

Use the existing shared filter flow instead of hand-rolling list endpoints.

* Accept `FilterQueryParams<Entity>` with `@QueryParams()`.
* Normalize with `plainToInstance(FilterQueryParams, queryParams)`.
* Delegate to `service.filter({ limit, page, sort, filter, q, ... })`.
* Return `{ data, meta }` and a response schema with `FilterMeta`.
* Use service `searchFields` for `q` search.
* Use `defaultFilter` for server-owned scoping such as tenant, owner, or visibility.

## Auth, Env, And Loaders

* Use `Roles` and `@Authorized` for route access control.
* Use `@CurrentUser()` for the logged-in user after auth checks.
* Add new required env vars to both `.env.example` and `src/env.ts`.
* Never commit populated secrets from `.env`.
* Put app-wide bootstrapping in `src/loaders`; keep domain logic out of loaders.
* Add middleware only for cross-cutting request/response behavior.

## Code Style

* Use suffixes: `*.controller.ts`, `*.service.ts`, `*.model.ts`, `*.middleware.ts`, `*.types.ts`.
* Use absolute imports from `src` according to `tsconfig.json` `baseUrl`.
* Follow existing import grouping, single quotes, trailing commas, and two-space indentation.
* Prefer small, named helper methods over large controller or service methods.
* Avoid new abstractions unless they reduce real duplication or match a current pattern.
* Use the existing `Logger` instead of `console` in app code. `console` is acceptable in scripts such as seeders.

## Testing

* Jest tests match `**/?(*.)+(spec|test).ts`.
* Place tests near covered code, for example `src/api/services/user.service.spec.ts`.
* Prioritize service and utility unit tests for business rules.
* Mock MongoDB models and external providers unless an integration test is explicitly needed.
* Add controller-level tests when auth, validation, or response envelopes are risky.

## Verification Defaults

Choose checks based on changed files and risk:

```txt
npm run format:check
npm run lint:check
npm run test
npm run build
```
