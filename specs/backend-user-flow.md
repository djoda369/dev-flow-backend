# Backend User Flow

## Purpose

Define the backend user lifecycle for registration, login, authenticated profile access, admin user management, and password reset in the Express TypeScript API.

This spec captures the current intended behavior for `UserController`, `AuthController`, `UserService`, `AuthService`, and `MailSerivce`. Future user-flow changes should update this spec before implementation.

## Actors & Access

- `Public visitor`: can create a public user, log in, request forgot-password email, and submit a new password.
- `Authenticated user`: any user with role `admin` or `user`; can read and update their own profile through `/auth/me`.
- `Admin user`: authenticated user with role `admin`; can create, list, read, update, and delete users through `/user`.
- `System`: sends forgot-password email through Mailjet and validates bearer tokens through `APP_DECODE_KEY`.

All routes are relative to `APP_ROUTE_PREFIX`, typically `/api`.

## In Scope

- Public account creation and admin account creation.
- JWT login and current-user lookup.
- Authenticated profile read and update.
- Admin user CRUD.
- User list filtering, search, sorting, and pagination.
- Forgot-password email dispatch.
- Set-new-password behavior.
- DTO validation, response envelopes, and Swagger-facing response schemas.

## Out of Scope

- Frontend UI behavior.
- Email template visual design beyond required reset-link data.
- Multi-tenant access rules.
- Social login, MFA, sessions, refresh tokens, or token revocation.
- File upload/storage for profile images.
- Database migrations unless model shape changes.

## Functional Requirements

- `USR-001`: Public visitors can create a standard `user` role account through `POST /user/public`.
- `USR-002`: Admin users can create users with an explicit role through `POST /user`.
- `USR-003`: User creation must reject an email that already belongs to an existing user.
- `USR-004`: User passwords must be hashed with bcrypt before persistence and must not be exposed in API responses.
- `USR-005`: Public visitors can log in through `POST /user/login` with email and password.
- `USR-006`: Successful login returns a JWT signed with `APP_DECODE_KEY`, includes the user id and role, and updates `lastLogin`.
- `USR-007`: Invalid login credentials must not return a token.
- `USR-008`: Authenticated users with role `admin` or `user` can read their own profile through `GET /auth/me`.
- `USR-009`: Authenticated users with role `admin` or `user` can update their own `name`, `profileImage`, and `phone` through `PUT /auth/me`.
- `USR-010`: Admin users can list users through `GET /user` using the shared filter, search, sort, and pagination query contract.
- `USR-011`: Admin users can read one user through `GET /user/:id`.
- `USR-012`: Admin users can update another user's `name`, `role`, `profileImage`, and `phone` through `PUT /user/:id`.
- `USR-013`: Admin users can delete a user through `DELETE /user/:id`.
- `USR-014`: Non-admin authenticated users must not access admin-only user management endpoints.
- `USR-015`: Public visitors can request a forgot-password email through `POST /user/forgot-password`.
- `USR-016`: Forgot-password must send the configured Mailjet email only when the target user exists.
- `USR-017`: Public visitors can set a new password through `POST /user/set-new-password` when the target user exists.
- `USR-018`: User-flow DTOs must use class-validator/class-transformer metadata so validation and generated Swagger stay aligned.

## API Contract

### `POST /user/public`

- Auth: public.
- Body: `CreatePublicUserBody`.
- Required fields: `password`.
- Accepted user fields: inherited public-safe `User` fields except `_id`, `__v`, and `role`; `phone` is optional.
- Behavior: creates a user with role `user`.
- Success response: `{ "message": "User created successfully" }`.
- Errors: duplicate email, validation errors, persistence errors.

### `POST /user`

- Auth: bearer token with role `admin`.
- Body: `CreateUserBody`.
- Required fields: `password`; role must be a valid `Roles` value when provided by the DTO/model contract.
- Behavior: creates a user with the requested role.
- Success response: `{ "message": "User created successfully" }`.
- Errors: missing/invalid auth, non-admin role, duplicate email, validation errors, persistence errors.

### `POST /user/login`

- Auth: public.
- Body: `LoginUserBody` with `email` and `password`.
- Behavior: verifies password against the stored bcrypt hash and updates `lastLogin`.
- Success response: `LoginUserResponse` with `{ "token": string }`.
- Errors: user not found, invalid password, validation errors.

### `GET /auth/me`

- Auth: bearer token with role `admin` or `user`.
- Behavior: returns the current user resolved by the auth checker.
- Success response: `FilterSingleUserResponse` with `{ "data": User }`.
- Errors: missing token, invalid token, user not found, unauthorized role.

### `PUT /auth/me`

- Auth: bearer token with role `admin` or `user`.
- Body: `PutMeBody`.
- Allowed updates: `name`, `profileImage`, `phone`.
- Success response: `{ "message": "User updated successfully" }`.
- Errors: missing token, invalid token, validation errors, persistence errors.

### `GET /user`

- Auth: bearer token with role `admin`.
- Query: `FilterQueryParams<User>` with `limit`, `page`, `sort`, `filter`, and `q`.
- Search fields: `email`, `name`.
- Success response: `FilterUserResponse` with `{ "data": User[], "meta": FilterMeta }`.
- Errors: missing/invalid auth, non-admin role, invalid query, persistence errors.

### `GET /user/:id`

- Auth: bearer token with role `admin`.
- Params: `id`.
- Success response: `FilterSingleUserResponse` with `{ "data": User }`.
- Errors: missing/invalid auth, non-admin role, user not found, invalid id.

### `PUT /user/:id`

- Auth: bearer token with role `admin`.
- Params: `id`.
- Body: `UpdateUserBody`.
- Allowed updates: `name`, `role`, `profileImage`, `phone`.
- Success response: `FilterSingleUserResponse` with `{ "data": User }`.
- Errors: missing/invalid auth, non-admin role, validation errors, user not found, persistence errors.

### `DELETE /user/:id`

- Auth: bearer token with role `admin`.
- Params: `id`.
- Behavior: deletes the target user.
- Success response: `{ "message": "User deleted successfully" }`.
- Errors: missing/invalid auth, non-admin role, user not found or already deleted, persistence errors.

### `POST /user/forgot-password`

- Auth: public.
- Body: `PostForgotPassword` with `email`.
- Behavior: loads the user by email and sends `forgot-password.jade` through Mailjet.
- Success response: `{}`.
- Errors: user not found, validation errors, email provider errors.

### `POST /user/set-new-password`

- Auth: public.
- Body: `SetNewPasswordBody` with `userId` and `newPassword`.
- Behavior: loads the user by id, hashes `newPassword`, and updates the stored password.
- Success response: `{ "message": "Password updated successfully" }`.
- Errors: user not found, validation errors, persistence errors.

## Data Model

The `User` model owns:

- `_id`, `__v` from `Document`.
- `name?: string`.
- `email?: string`.
- `profileImage?: string`.
- `password?: string`, stored with `select: false` and not exposed.
- `role?: "admin" | "user"`.
- `lastLogin?: Date`.
- `phone?: string`.
- `profilePicture?: string`.
- `languages?: string[]`, default `[]`.

The Typegoose model must be registered in the Typedi container with `Container.set(User.name, UserModel)`.

## Service Rules

- `UserService` extends `CRUD<User>` and owns user persistence behavior.
- `UserService` search fields for filtered lists are `email` and `name`.
- Login must explicitly select `+password`.
- JWT payload must include at least `id` and `role`.
- `AuthService` parses `Authorization: Bearer <token>` and returns `{ id }` or `{ id: null }`.
- The authorization checker must load the user by token id, verify the required role, and attach `request.user` and `request.role`.
- `MailSerivce` must resolve the forgot-password template from `dist/utils/mail/templates` first, then `src/utils/mail/templates`.

## Env & Integrations

- Required auth secret: `APP_DECODE_KEY`.
- Required database connection: `MONGODB_URI`.
- Mailjet forgot-password flow uses `MAILJET_API_KEY`, `MAILJET_SECERT`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`, `MAIL_REPLY_TO_EMAIL`, and `MAIL_REPLY_TO_NAME`.
- Swagger should expose protected endpoints with bearer security metadata.
- Build must continue copying Jade templates into `dist/utils/mail/templates`.

## Errors & Security

- Password hashes must never be returned from API responses.
- Duplicate emails must be rejected before creating users.
- Missing, invalid, or unverifiable bearer tokens must fail protected endpoints.
- Admin-only endpoints must fail for role `user`.
- Forgot-password must not send email for a missing user.
- Set-new-password must hash the new password before persistence.
- Logs must not include raw passwords, JWTs, Mailjet secrets, or reset credentials.

## Acceptance Criteria

- `AC-USR-001`: Given a public visitor and a valid `CreatePublicUserBody`, when `POST /api/user/public` is called, then a user document is created with role `user` and the response is `{ "message": "User created successfully" }`.
- `AC-USR-002`: Given an admin token and a valid `CreateUserBody`, when `POST /api/user` is called, then a user document is created with the requested role and the response is `{ "message": "User created successfully" }`.
- `AC-USR-003`: Given any create-user request with an existing email, when the endpoint is called, then no second user is created and the request fails.
- `AC-USR-004`: Given a created or password-reset user, when the database record is inspected, then the stored password is a bcrypt hash and response payloads do not include `password`.
- `AC-USR-005`: Given a valid email and password, when `POST /api/user/login` is called, then the response includes a JWT token and the user `lastLogin` is updated.
- `AC-USR-006`: Given a wrong password, when `POST /api/user/login` is called, then the response does not include a token.
- `AC-USR-007`: Given an authenticated user token, when `GET /api/auth/me` is called, then the response is `{ "data": User }` for that token user.
- `AC-USR-008`: Given an authenticated user token and valid profile fields, when `PUT /api/auth/me` is called, then only `name`, `profileImage`, and `phone` are updated.
- `AC-USR-009`: Given an admin token, when `GET /api/user` is called with supported filter query params, then the response is `{ "data": User[], "meta": FilterMeta }`.
- `AC-USR-010`: Given a non-admin token, when any admin-only `/api/user` management endpoint is called, then authorization fails.
- `AC-USR-011`: Given an admin token and an existing user id, when `GET /api/user/:id` is called, then the response is `{ "data": User }`.
- `AC-USR-012`: Given an admin token and valid update body, when `PUT /api/user/:id` is called, then the allowed fields are updated and the updated user is returned.
- `AC-USR-013`: Given an admin token and existing user id, when `DELETE /api/user/:id` is called, then the user is deleted and the response is `{ "message": "User deleted successfully" }`.
- `AC-USR-014`: Given an existing user email, when `POST /api/user/forgot-password` is called, then Mailjet is requested with the forgot-password template and the response is `{}`.
- `AC-USR-015`: Given a missing user email, when `POST /api/user/forgot-password` is called, then no email is sent and the request fails.
- `AC-USR-016`: Given an existing user id and new password, when `POST /api/user/set-new-password` is called, then the stored password is replaced with a bcrypt hash and the response is `{ "message": "Password updated successfully" }`.
- `AC-USR-017`: Given invalid DTO data, when any user-flow endpoint is called, then validation fails and no invalid write is persisted.

## Test Plan

- Unit test `UserService.login` for successful login, missing user, invalid password, JWT payload, and `lastLogin` update.
- Unit test create-user behavior for duplicate email rejection and bcrypt hashing.
- Unit test `AuthService.parseTokenFromRequest` for missing header, invalid token, and valid bearer token.
- Unit test authorization checker behavior for missing credentials, missing user, wrong role, and successful request attachment.
- Unit test `MailSerivce.sendForgotPasswordEmail` with Mailjet mocked and both src/dist template resolution paths covered where practical.
- Controller or route tests for public registration, admin creation, login, current user, admin list, admin update/delete, forgot-password, and set-new-password response envelopes.
- Contract/build verification for DTOs and Swagger-facing response schemas after changing model or type classes.

## Open Questions

- Should `email` be required and unique at the database schema/index level, not only checked in controllers?
- Should login tokens expire, and should refresh-token or revocation support exist?
- Should set-new-password use a signed, expiring reset token instead of accepting `userId` directly?
- Should forgot-password avoid revealing whether an email exists?
- Should user deletion prevent an admin from deleting their own account?
- Should public registration remain enabled in production deployments?
- Should `profileImage` and `profilePicture` be consolidated into one field?
- Should expected client errors use explicit `HttpError` subclasses instead of generic `Error`?
