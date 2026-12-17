# @a1/role-rules

Single source of truth for the forbidden role rules used by the A1 Platform frontend and core-api.

The package exports:

- `forbiddenRoleInputs` — the canonical role list per entity (`project`, `activity`, `resource`).
- `isForbiddenRole(role, entityType)` — normalized role check (English/Persian, ZWNJ/space/hyphen/underscore, Arabic y/k variants).
- `isForbiddenAssignmentRole(role, displayRole, entityType)` — checks both a role and its display label.
- `isForbiddenRoleChange(role, displayRole, currentRole, entityType, currentDisplayRole?)` — checks only when the role/display role actually changes, so renaming a member without changing role stays allowed.

## Build

```bash
npm run build
```

The package builds two formats so both consumers work with their module system:

- `dist/esm` — ES modules for Vite/frontend.
- `dist/cjs` — CommonJS for the backend.

`dist/esm/package.json` and `dist/cjs/package.json` mark the module format.

Consumers build the package before their own build/type-check/dev via `build:role-rules`, so the consumed `dist` always matches `src`.

## Verify

```bash
npm run verify
```

This builds the package and checks:

- helper behavior (forbidden/allowed changes, Persian/ZWNJ variants, custom display roles, unchanged roles);
- that `frontend-new` and `backend-new/services/core-api` depend on this package through a `file:` dependency pointing here;
- that the old duplicate `roleRestrictions.ts` files and imports are gone.

## Consumers

- `frontend-new`: `@a1/role-rules` (import `{ isForbiddenRole }`).
- `backend-new/services/core-api`: `@a1/role-rules` (import `{ isForbiddenRoleChange, isForbiddenAssignmentRole }`).

Add or change a forbidden role only in `src/roleRestrictions.ts`, then run:

```bash
npm run verify --prefix shared/role-rules
npm run verify:role-rules --prefix frontend-new
npm run verify:role-rules --workspace core-api --prefix backend-new
```