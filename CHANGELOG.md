# Changelog

All notable changes to the template are recorded here, following [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Projects created from the template do not inherit this file (`npm run init` deletes it).

## [Unreleased]

### Added

- Integration tests on a real PostgreSQL (`npm run test:integration`): the repository and the whole API of the example module, with a check that the migrations produce exactly `schema.prisma`. The run refuses a database whose name does not end with `_test`. CI runs them in an `integration` job (PostgreSQL service container) that must pass before the migrations and the deploy.
- Structured JSON logs through `logger`, an access log line per request, and a request id: the API Gateway id on Lambda, a valid `x-request-id` from the caller, or a UUID. It is returned in the `x-request-id` header and carried to code without `req` by an `AsyncLocalStorage`.
- `DB_POOL_MAX` (default 2) to limit the connections of each Lambda container, and a global API Gateway throttle (50 requests per second, burst 100) in `serverless.yml`.
- A workflow that tests the `init` script (template repository only): it runs `npm run init` on a copy in both modes and checks that no template text or template-only file is left in the generated project, then runs `npm ci`, lint, type check and both test suites on it.
- `npm run audit:prod` (`npm audit --omit=dev`), a rule in `CLAUDE.md` and in the definition of done to run it at the end of every task and report the differences from the known findings, and a pitfall that lists them: three in the Prisma CLI chain, which only a downgrade of `prisma` fixes. It does not gate the CI.
- The OpenAPI document describes the `x-request-id` header on every shared error response and says in its description that every response carries it, and that the `429` of the API Gateway throttle comes from the gateway, before the API runs. A spec keeps both in place.
- Documentation: six architecture decision records (`docs/adr/`), `docs/SERVERLESS.md` (cold starts, database connections, concurrency, limits, when not to use Lambda) and `docs/SECURITY.md` (limits of the API key, rotation, what to add before real data). The development guide gained the expand → migrate → contract strategy, how to roll back and how to protect `prd`.
- Versioned Git hooks (`.githooks/`) that refuse commits on `main` and `develop` and pushes that update or delete them. The `prepare` script enables them on `npm install` in a project created by `init`; the template repository itself does not enable them.
- `ITransactionRunner` with its Prisma implementation and `asClient(tx)` (`src/shared/database/`), registered in the container, so a use case commits the writes of several repositories together without touching Prisma. An integration spec proves the commit and the rollback on a table of its own. The development guide shows how to use it and how to keep a counter (a quota, a stock, a balance) correct under concurrency with a conditional `UPDATE` and a spec that really races.
- `TooManyRequestsError` (429, sent with `Retry-After`) and `GatewayTimeoutError` (504), with their codes in the error response schema.
- `npm run seed`: upserts synthetic development data from `src/scripts/seed-data.ts`, refuses `NODE_ENV=production`, logs only counts and can run again. An integration spec checks that a second run changes nothing.
- `Dockerfile.local` and an optional `api` service in `docker-compose.yml` (`docker compose --profile app up --build -d`) that applies the migrations and serves the API without a local Node.js. The plain `docker compose up -d` still starts only the database.
- A "Package the Lambda" step in the `validate` job: it builds the deploy zip on every pull request, without credentials, so a bundling failure (a package with a native binary) stops the pull request instead of the deploy.
- The OpenAPI document spec has commented lists for operations outside CRUD (another success status, their own security, a 404 without `{id}`, a 403, internal models), and three new pitfalls: those lists, native binaries in the bundle and scripts that must set variables before importing `env`.

### Changed

- `config/env.ts` validates every variable with a Zod schema and stops the start with one message that lists all the problems. `API_KEY` must have at least 16 characters, `NODE_ENV` must be a known value and `DOCS_ENABLED` is a boolean.
- `safeCompare` compares SHA-256 hashes, so it no longer returns early when the lengths differ and does not reveal the length of the key.
- `errorHandler` and `prismaCall` log through `logger` with the request id instead of plain `console` lines.
- The middlewares are ordered request id, access log, body parser, request context, so a request rejected by the body parser also has an id and a log line.
- A wrong API key answers `401 UNAUTHORIZED`, like a missing one, instead of `403 FORBIDDEN`: the caller did not authenticate. `403` is left for an authenticated caller that is not allowed to do something, and the OpenAPI document no longer lists a global 403.
- The workflow reads `AWS_ROLE_ARN` as a secret instead of a variable, and masks the database host before `prisma migrate deploy` prints it: a variable and a host are printed in the logs, which are public in a public repository. The deployment guide adds the protections of a public repository: each environment accepts only its branch, approval for workflows from forks, a ruleset for `main` and `develop`, and the trust policy of the deploy role.
- `docker-compose.yml` has no fixed `container_name`, so two clones of the template no longer collide.
- `CLAUDE.md` accepts a task branch created from `develop`, as the hooks require.
- `tsconfig.json` no longer uses `moduleResolution: "Node"` and `baseUrl`, both deprecated in TypeScript 6 and removed in 7: it sets `module: "preserve"` (which implies the `bundler` resolution that esbuild and tsx already use) and writes the path aliases relative to the file (`"@shared/*": ["./src/shared/*"]`). The type check, the lint, both test suites, `tsx`, the local server and the esbuild bundle give the same result on TypeScript 5.9.3 and 6.0.3, so a project can upgrade TypeScript without touching the configuration.
- ESLint and `@eslint/js` moved to version 10 (they must move together: `@eslint/js` 10 requires `eslint` 10 as a peer). Its new `preserve-caught-error` rule asks for the original error as the `cause` of one that is rethrown, which the integration setup now does.
- `cross-spawn` moves from 7.0.6 to 7.1.2 in the lockfile, which fixes the advisory GHSA-ghv9-86vm-4v8m (command injection on Windows when spawning batch files; it is a transitive dependency, and the Lambda runs on Linux). Only the lockfile changed, made on Linux with `npm audit fix --omit=dev --package-lock-only`.
- Dependency updates: `@asteasolutions/zod-to-openapi` 9 (type-only breaking change, not used by the code), `dotenv` 18, `esbuild` 0.28, `globals` 17 and `concurrently` 10. The major versions of Express, Serverless, TypeScript, `serverless-offline`, Vitest and `@types/node` are ignored on purpose.

### Fixed

- `.env.example` said to change the port in two database URLs when `DB_PORT` changes; there are three (`DATABASE_URL`, `SHADOW_DATABASE_URL` and `TEST_DATABASE_URL`).
- The log of a unique violation in `prismaCall` lacked the constraint: with the pg adapter of Prisma 7 the error carries the index name (`meta.driverAdapterError.cause.constraint.index`), not the columns. Both shapes are read now.

## [1.0.0] - 2026-11-20

First release.

### Added

- Express 4 API on AWS Lambda (`serverless-http`, Serverless Framework 3, esbuild) with a local server and Swagger UI.
- Layered module structure (route → Zod validation → controller → use case → repository → Prisma) with dependency injection through tsyringe, and a reference `example` CRUD module with tests.
- Prisma 7 on PostgreSQL with the `pg` adapter, `prismaCall` error translation and a first migration.
- Static `x-api-key` authentication, a public `/health` route and a shared error model (`AppError`, body parser errors).
- OpenAPI document written by hand and checked by tests against the Express routes, the Prisma model, the error bodies and the real request pipeline.
- `npm run init`, a dependency-free script that names a new project and can remove the example module.
- GitHub Actions pipeline (validate, migrate, deploy per environment through an AWS OIDC role).
- `docker-compose.yml` with a local PostgreSQL that matches `.env.example`.
- `npm run docs:openapi` to export the OpenAPI document, published as a static Swagger UI page on GitHub Pages.
- Dependabot, CodeQL and a security policy.
- `CLAUDE.md` and `docs/` with architecture, conventions, development guide and a domain skeleton.

[Unreleased]: https://github.com/HenriqueVon/template-nodejs-express-lambda-prisma-api/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/HenriqueVon/template-nodejs-express-lambda-prisma-api/releases/tag/v1.0.0
