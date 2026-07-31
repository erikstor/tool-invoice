# Agent Guide

This file defines the repository-level instructions for AI agents and coding skills working on Invoice Studio.

## Read First

Before changing code, read the documents that govern the affected area:

1. `PRODUCT.md` for product intent, users, constraints, and security promises.
2. `DESIGN.md` for the visual system, responsive behavior, and accessibility rules.
3. `docs/architecture.md` for boundaries and runtime flows.
4. `docs/openapi.yaml` when changing HTTP contracts.
5. The nearest tests before changing behavior.

Product and design documents are requirements, not optional context. Keep them aligned when an intentional product, architecture, or visual decision changes.

## Workspace

- `apps/web`: React 19 and Vite frontend.
- `apps/api`: Express, MongoDB, Playwright, and Azure DevOps adapters.
- `docs`: architecture, API contract, and product surface documentation.
- `apps/api/scripts`: API-side visual and document checks.
- `docker-compose.yml`: local MongoDB service.

Use `pnpm` for dependency and workspace commands. Do not introduce another package manager or lockfile.

## Local Commands

```bash
docker compose up -d mongo
pnpm install
pnpm --filter @invoice/api exec playwright install chromium
pnpm dev
```

The web app runs at `http://127.0.0.1:5173` and the API at `http://127.0.0.1:4000`.

Use the smallest useful verification while iterating. Before completing a change, run:

```bash
pnpm verify
```

## Engineering Rules

- Prefer the smallest correct change and preserve existing TypeScript conventions.
- Keep domain and application logic independent from Express, MongoDB, Azure, Playwright, and the filesystem.
- Routes validate and translate HTTP concerns; use cases orchestrate behavior; adapters own infrastructure details.
- Do not bypass DTO validation, CSRF checks, session handling, rate limits, or repository abstractions.
- Keep Azure iteration ordering based on the explicit iteration metadata, not lexical sprint names or incidental work-item response order.
- Keep invoice numbering atomic and non-overwriting. A failed emission must not replace an existing document.
- Update `docs/openapi.yaml` and contract tests when an endpoint changes.
- Add or update tests for every behavior change and regression fix.
- Automated tests must not call real Azure DevOps, MongoDB, or other external infrastructure.

## Security

- Never commit PATs, cookies, secrets, generated invoices, local databases, `.env` files, logs, or user data.
- Azure PATs remain memory-only and must never appear in logs, errors, browser storage, MongoDB, or files.
- Preserve HttpOnly cookies, CSRF protection, restricted CORS, validation, rate limiting, and PII-safe logging.
- Escape external text before rendering HTML and validate uploaded signature type and size.
- Use `apps/api/.env.example` only as a safe configuration template.

## Frontend

- Preserve the issuing-desk visual language in `DESIGN.md`; do not replace it with a generic dashboard or card grid.
- Keep desktop and mobile layouts functional and test keyboard access, focus visibility, labels, live announcements, empty states, loading states, and errors.
- Use the ordered `iterations` response as the canonical sprint sequence and `iterationPath` as the grouping key.
- Keep transient, non-blocking feedback as accessible status or alert toasts. Do not use a blocking modal for notifications.
- Keep the invoice preview and emitted document on the same renderer contract.

## Skills

When the corresponding skills are available, use them according to the task:

- `coding-standards` for baseline readability and code-quality work.
- `frontend-patterns` for React state, effects, accessibility, and frontend testing.
- `impeccable` for UI design, responsive refinement, and visual-quality verification.
- `hexagonal-architecture` for application ports, use cases, and infrastructure adapters.
- `security-review` for credentials, input handling, HTTP endpoints, files, and other sensitive flows.

Repository rules still apply when a named skill is unavailable. Do not apply AWS Lambda, CDK, or unrelated microservice conventions unless the architecture explicitly changes to require them.

## Completion Checklist

- The requested behavior works on desktop and mobile where applicable.
- Tests cover the new behavior and relevant failure cases.
- `pnpm verify` passes.
- No secret, generated output, dependency folder, or local-only file is staged.
- Documentation matches any changed product, API, architecture, or design decision.
