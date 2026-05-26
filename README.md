# BACKEND (Template API)

This is the trimmed Node/TypeScript API (Express + routing-controllers + mongoose/typegoose).

**What’s included**

- Auth endpoints (login, password reset, current user)
- User management endpoints (admin-focused)
- Developer tooling: Swagger and status monitor (toggle via env)
- MongoDB persistence for users
- Mailjet-based forgot-password email

## Requirements

- Node.js (see `package.json` `engines.node`)
- MongoDB connection string
- (Optional) Mailjet credentials for password reset emails

## Environment

Copy `.env.example` to `.env` and fill in values.

Minimum to boot:

- `APP_PORT` (example: `8888`)
- `MONGODB_URI`
- `APP_DECODE_KEY` (JWT secret)

Recommended:

- `APP_HOST=localhost`
- `APP_SCHEMA=http`
- `APP_ROUTE_PREFIX=/api`
- `SWAGGER_ENABLED=true`
- `SWAGGER_ROUTE=/swagger`
- `MONITOR_ENABLED=true`
- `MONITOR_ROUTE=/monitor`

Mail (forgot password):

- `MAILJET_API_KEY`
- `MAILJET_SECERT`
- `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`

## Scripts

- `npm run start:dev` run directly with ts-node
- `npm run serve` run with nodemon (watch mode)
- `npm run build` compile to `dist/` and copy email templates
- `npm run start` run compiled output
- `npm run lint:check` / `npm run lint:fix`
- `npm run test` runs Jest (passes even with no tests)

## API Surface (high level)

- Auth is JWT-based. The frontend expects `APP_ROUTE_PREFIX` (default `/api`).
- Users have a `role` of `admin` or `user`.
- Swagger UI is available at `APP_ROUTE_PREFIX + SWAGGER_ROUTE` when enabled.
