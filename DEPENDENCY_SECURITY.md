# Dependency advisory resolution

Reviewed for MOTIONVERSE on 20 November 2026.

## GHSA-ggr8-5vv4-36mx

The original dependency chain was `prisma@6.19.3 → @prisma/config@6.19.3 → deepmerge-ts@7.1.5`. The Prisma CLI is a direct development dependency and an optional peer of Prisma Client; the lockfile marks the config/merge packages `devOptional`. Their presence in an installation therefore cannot be dismissed as development-only by label alone.

Inspection found `deepmerge` passed to `c12.loadConfig` in Prisma's local TypeScript/JavaScript configuration loader. The loader disables remote config extension, dotenv, RC files, and package configuration inheritance. This project uses a checked-in Prisma schema and has no custom Prisma config module. Application request handlers use Prisma Client and validated JSON; no route was found that passes request data into this merge implementation. Plain JSON cannot itself express the recursive object graph required by the advisory. This describes the observed call path, not a blanket security claim: adding dynamic config or another merge consumer requires a new assessment.

No patched Prisma 6 release beyond 6.19.3 was published at review time. The upstream patch begins at deepmerge-ts 8.0.0. Its release notes include breaking changes, notably deep Map value merging, renamed custom types, and corrected mutation behavior. An unqualified global override would not be justified.

The selected fix scopes an exact `8.0.0` override to the exact parent `@prisma/config@6.19.3`, retaining Prisma and Prisma Client 6.19.3. Only the merge package changed in the first dependency update. Before adoption, the original and patched implementations were compared on the configuration shapes used here: nested records, arrays, null/undefined, callbacks, sets, and actual c12 config loading. Persistent regression tests then verify the implementation resolved by the actual Prisma consumer, cyclic graphs, callback identity, the current project loader, and a real `defineConfig` module. Prisma schema validation, client generation, build, and application workflows provide additional checks.

Do not assume compatibility for Map-valued future configurations. Re-evaluate the exact-parent override when changing Prisma, introducing custom configuration, or changing the merge consumer. Prefer a supported upstream release that natively selects a patched dependency when available; do not remove the override until the resolved tree and regression checks confirm the advisory remains fixed.

## Test tooling

The full dependency audit also identified advisories in the previous Vitest 3 mocker/tinypool chain. Vitest 4.1.12 is a supported fit for this project's existing Vite/Node versions and basic test APIs; it supplies the patched mocker and removes the old tinypool chain. This is a verified test-tool migration, not a Prisma or application-framework major upgrade.

## Rechecking

```text
npm ls deepmerge-ts prisma
npm audit
npm run db:generate
npm test
npm run test:integration
npm run build
npm run test:e2e
```

Use a disposable database and private administrator credentials for integration/browser tests. Audit results are point-in-time advisory checks, not proof that the application is completely secure.

Sources: [upstream advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx), [deepmerge-ts 8 release notes](https://github.com/RebeccaStevens/deepmerge-ts/releases/tag/v8.0.0), [Vitest 4 migration guide](https://v4.vitest.dev/guide/migration.html).
