# Prisma 7

Prisma CLI, Client and PostgreSQL adapter are pinned to 7.10.1.

- Models: `prisma/schema.prisma`
- Connection: `src/lib/db.ts`
- Better Auth: `src/lib/auth.ts`
- Workspace database operations: `src/repository/workspace.repository.ts`
- Workspace services: `src/services/workspace.services.ts`
- Input validation: `src/validators/workspace.validator.ts`

Workspace IDs use PostgreSQL UUIDs. User IDs stay text to match Better Auth.
Field limits, defaults and database CHECK constraints are preserved.
Repository updates and deletes require both the workspace ID and owner user ID.

Commands:

```sh
npm run db:generate
npm run db:migrate -- --name describe_change
npm run db:deploy
npm run db:studio
npm run typecheck
```

The current database was baselined without resetting application tables.
`prisma/migrations/00000000000000_baseline/migration.sql` includes the
workspace CHECK constraints, which Prisma's model syntax cannot express.
Review future generated migrations to preserve those checks.

Previous Drizzle source and migrations are retained under `archive/drizzle`
and excluded from TypeScript compilation. The old Prisma migration metadata
was retained in the database's `orm_history` schema. Drizzle's existing
migration metadata remains in its separate schema; it is no longer used.
