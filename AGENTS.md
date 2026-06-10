# Repository Guidelines

## Project Structure & Module Organization

This is a Node.js 20 TypeScript API built with Express, routing-controllers, typedi, Mongoose, and Typegoose. Entry points live in `src/app.ts` and `src/runner.ts`. Runtime setup is under `src/loaders/`, environment parsing in `src/env.ts` and `src/utils/env/`, and seeding in `src/database/`.

API code is organized by responsibility: `src/api/controllers/`, `src/api/services/`, `src/api/models/`, `src/api/middlewares/`, and `src/api/types/`. Shared helpers live in `src/utils/`, including mail templates at `src/utils/mail/templates/`. Do not edit generated `dist/` output.

## Build, Test, and Development Commands

- `npm run start:dev`: run `src/app.ts` directly with `ts-node`.
- `npm run serve`: run the API with `nodemon` for local development.
- `npm run build`: compile TypeScript and copy Jade email templates into `dist/`.
- `npm run start`: run the compiled app from `dist/app.js`.
- `npm run test`: run Jest; currently passes when no tests exist.
- `npm run lint:check` / `npm run lint:fix`: check or fix ESLint issues.
- `npm run format:check` / `npm run format:fix`: check or apply Prettier formatting.
- `npm run seed`: execute `src/database/index.ts`.

## Coding Style & Naming Conventions

Use TypeScript and keep modules scoped to their domain folder. Follow suffixes such as `*.controller.ts`, `*.service.ts`, `*.model.ts`, `*.middleware.ts`, and `*.types.ts`. Prefer existing typedi/routing-controllers dependency injection patterns.

Prettier enforces single quotes and trailing commas; ESLint enforces recommended TypeScript rules, sorted import members, and ordered import groups. Use two-space indentation in TypeScript unless an existing file differs.

## Testing Guidelines

Jest runs in Node and matches `**/?(*.)+(spec|test).ts`. Place tests near covered code, for example `src/api/services/user.service.spec.ts`. Add focused unit tests for services and utilities, and mock external systems such as MongoDB, Mailjet, Stripe, Twilio, and AWS clients.

## Commit & Pull Request Guidelines

Recent history uses short imperative summaries and occasional prefixes such as `feat/...` or `fix/...`. Keep commits focused, for example `feat/add user pagination`.

Pull requests should include a concise description, linked issue or task, environment/config changes, and test evidence such as `npm run test`, `npm run lint:check`, and `npm run build`. Include Swagger notes when endpoint behavior changes.

## Security & Configuration Tips

Copy `.env.example` to `.env` for local work and never commit populated secrets. Required boot values include `APP_PORT`, `MONGODB_URI`, and `APP_DECODE_KEY`; Mailjet variables are needed for forgot-password email flows.
