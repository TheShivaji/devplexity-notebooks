# DevPlexity Notebooks

A standalone document study workspace in development. Once complete, its
notebook features are intended to integrate into DevPlexity AI.

## Current foundation

- Next.js and React client scaffold with UI components.
- TypeScript backend with Prisma 7, PostgreSQL and Better Auth configuration.
- Workspace model, Zod validation, repository and service layer.
- UUID workspace IDs, field limits and owner-scoped database operations.

The backend HTTP entry point and notebook source/chat features are still
under development. This repository is not yet a complete running product.

## Local setup

```powershell
docker compose up -d postgres
cd server
npm ci
Copy-Item .env.example .env
npm run db:generate
npm run db:deploy
npm run typecheck
```

For the frontend, run `npm ci` and `npm run dev` from `client`.
Docker Compose uses port 5436 for this project's local PostgreSQL instance.
Its database credentials are intended for local development only.

## Branches

- `developer`: integration branch.
- `feature/notebooks-foundation`: current application foundation.

Work on feature branches and review changes before merging into `developer`.

## Learning credit

Built while following the course project by
[Aestheticsuraj234](https://github.com/Aestheticsuraj234/chaibook-llm-build),
with project-specific implementation and extensions developed separately.
