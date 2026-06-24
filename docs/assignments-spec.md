# Role-based Assignments: Executable Implementation Spec

This document defines a precise, end-to-end plan to implement role-based Assignments across Projects, Activities, Materials, and Tools. It covers data model, migration, REST API, authorization, server-side masking semantics, frontend utilities/rendering, Settings drag-and-drop, validation, and tests.

- Audience: Full-stack developers working on this repo
- Backing store: JSON files in `a1-backend/data`
- Frontend: React app in `src/`
- Backend: Node/Express in `a1-backend/`

---

## 1) Goal

For each role on each entity (Project/Activity/Material/Tool), store a dedicated assignment record that controls masking of the individual???s name independently of the entity???s visibility. This enables tracking of status transitions (public/masked/private/pending/rejected), target identity (by userId or email), audit trail (who assigned, when), and consistent UI rendering.

Key separation:

- assignment.status controls name masking only.
- entity.visibility controls page access (ACL) and remains independent.

Statuses: public, masked, private, pending, rejected.

- Back-compat normalization: treat "accepted" as "public" when reading.

---

## 2) Scope

Entities

- Project: stakeholders[]. Each stakeholder holds its own assignment object.
- Activity: coordinator and/or client (if applicable).
- Material: owner, seller, producer.
- Tool: owner, seller, producer.

Roles

- "owner" | "seller" | "producer" | "client" | "coordinator" | "stakeholder" | string (extensible)

Note: For Project stakeholders, use role = "stakeholder" and keep assignment on each stakeholder item (not in the project???s root assignments array).

---

## 3) Data model

Augment entities with assignments:

- For Materials/Tools/Activities (non-stakeholder roles):
  - Add `entity.assignments: Assignment[]` (one record per role per entity)
- For Projects (stakeholders):
  - Keep `project.stakeholders[i].assignment: Assignment`

Assignment shape

```
{
  "role": "owner" | "seller" | "producer" | "client" | "coordinator" | "stakeholder" | string,
  "status": "public" | "masked" | "private" | "pending" | "rejected",
  "targetUserId": "uuid-or-null",
  "targetEmail": "email-or-null",
  "assignedByUserId": "uuid-or-null",
  "assignedByName": "string-or-null",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  // Optional sub-scope (e.g., a sub-task assignment)
  // "scope": { "kind": "task", "id": "taskId" }
}
```

Constraints

- Exactly one assignment per (entityId, role) for non-stakeholder roles.
- For project stakeholders, exactly one assignment per stakeholder (role implied as "stakeholder").
- At least one of targetUserId or targetEmail must be set on create.

---

## 4) Migration (server startup)

Run once on server boot, before routes mount.

Data sources

- `a1-backend/data/{projects,activitys,materials,tools}.json`

Goals

- Ensure every role reference present in legacy fields has a corresponding assignment.
- For Projects, ensure every stakeholder has `stakeholders[i].assignment`.
- Populate `createdAt`/`updatedAt` where missing.
- Normalize status: if any legacy value equals "accepted", map to "public".

Legacy inputs (examples; adapt to actual fields)

- Materials/Tools: legacy IDs/emails such as ownerId/ownerEmail, sellerId/sellerEmail, producerId/producerEmail.
- Activities: coordinatorId/coordinatorEmail, clientId/clientEmail.
- Projects: stakeholders[] array items; if masking/accepted flags exist on stakeholder, migrate to `stakeholders[i].assignment.status`.
- If any legacy masked/private bits exist on the entity, map them into corresponding assignment.status.

Defaults

- status default: "public" when not otherwise specified.
- assignedByUserId/Name default: fallback to entity.creator if available, otherwise null.
- createdAt: now() if missing.
- updatedAt: set to now() on any migration write.

Duplicate role resolution

- If multiple legacy sources imply multiple assignments for the same role, keep the latest by `updatedAt` if available; else keep the first and log a warning to console.

Back-compat projections (optional)

- If older UI relies on computed fields like ownerDisplayName, consider computing them server-side from assignments to avoid breakage. Prefer moving UI fully to assignments ASAP.

---

## 5) REST API

Base param

- `:type` in { "projects", "activitys", "materials", "tools" } (match folder/route names)

  5.1 Upsert role assignment

- PUT `/:type/:id/assignments`
- Body

```
{
  "role": "owner" | "seller" | "producer" | "client" | "coordinator" | "stakeholder" | string,
  "targetUserId": "uuid-or-null",
  "targetEmail": "email-or-null",
  "status": "public" | "masked" | "private" | "pending" | "rejected" // optional on create; default "public"
}
```

- Behavior
  - If assignment for `role` doesn???t exist, create with `createdAt=now`, `assignedBy*` from auth user, and optional `status` (default "public").
  - If exists, update provided fields; do not clear unspecified fields. Always set `updatedAt=now`.
- Responses

  - 201 Created with `{ assignment, entityId }` when new
  - 200 OK with `{ assignment, entityId }` when updated

  5.2 Update assignment status only

- PATCH `/:type/:id/assignments/:role/status`
- Body: `{ "status": "public" | "masked" | "private" | "pending" | "rejected" }`
- Behavior: Only update `status` + `updatedAt=now`.
- Response: 200 OK `{ assignment, entityId }`

  5.3 Get all assignments for an entity

- GET `/:type/:id/assignments`
- Response

```
{
  "entityId": "...",
  "assignments": [Assignment],
  // For projects, the project payload elsewhere should also include stakeholders[*].assignment
}
```

5.4 Project stakeholder-specific (compatibility)

- PATCH `/projects/:projectId/stakeholders/:stakeholderId/assignment`
- Body: `{ "status"?, "targetUserId"?, "targetEmail"? }`
- Behavior: Patch only stakeholder???s `assignment` object. `updatedAt=now`.

Validation (all endpoints)

- Validate `:type` membership.
- Validate role per entity where applicable (allow extensible strings but warn if unknown).
- Validate status membership.
- On create-upsert: require at least one of targetUserId or targetEmail.
- Ensure uniqueness of role per entity (non-stakeholder): upsert replace-or-update.

Errors

- 400 bad_request: invalid status, missing target on create, malformed input
- 403 forbidden: insufficient permission (see Authorization)
- 404 not_found: entity or assignment not found
- 409 conflict: invalid combination (e.g., targetUserId and targetEmail contradict known users)

---

## 6) Authorization

Allowed to upsert/patch an assignment:

- Admins, or
- The target user (self) of the assignment, or
- The owner/creator of the entity (as per current AccessControl rules), or
- Other roles per business logic (e.g., project owner). Use `a1-backend/models/AccessControl.js` or add helpers there.

Implementation notes

- Determine current user from auth middleware.
- Resolve email->user if needed before self checks.
- For projects, allow project admins/owners to edit stakeholder assignments.

---

## 7) Server-side masking rules

- Always use `assignment.status` to derive how a name is rendered.
- Normalize status on read: `accepted -> public`.
- Keep `entity.visibility` separate for access control.

Name rendering policy (server may expose a normalized, viewer-aware label if needed, but primary logic is on FE):

- public: real name
- pending: name available to authorized viewers; show yellow "pending" chip in FE (except Inbox, where chips are not shown)
- rejected: red/disabled in FE
- masked:
  - Admin or self: show real name + blue "masked" tag
  - Others: show only blue "masked" text (no name)
- private: hide unless authorized; if no audience is implemented, mirror masked behavior for unauthorized viewers

---

## 8) Frontend

Utilities

- `src/utils/roles.js`: add `normAssignStatus(s)` that returns `s === 'accepted' ? 'public' : s` (already present per repo notes)
- `src/utils/privacy.js`:
  - `isSelfOrAdmin(viewer, assignmentTarget)` for name reveal in masked
  - `getAssignment(entity, role, opts?)` to find an assignment by role from `entity.assignments`; for projects, pass the stakeholder object to use `stakeholder.assignment`

Rendering rule (applies to Tools/Materials/Activitys/Projects detail pages, and lists where applicable; exclude Inbox from chips):

- `const st = normAssignStatus(assignment.status)`
- public: show full name with link
- pending: show name + yellow "pending" chip; disable link
- rejected: show in red/disabled
- masked:
  - if Admin/self: show real name + a blue "masked" label
  - else: show only blue "masked" (no name, no link)
- private: hide unless authorized; if no audience yet, treat similar to masked for unauthorized viewers

Settings: My Role(s) & Masking

- Buckets: public, masked, private
- Drag-and-drop: On drop, call `PATCH /:type/:id/assignments/:role/status` with `{ status: bucketName }`
- pending/rejected: display-only (not draggable)
- For project stakeholders, use the stakeholder-specific PATCH route

Creation flows

- When creating an entity and entering a role email:
  1. If user not found, create the user (existing backend behavior)
  2. Create/Upsert assignment with `targetEmail` (and `targetUserId` if resolved) and default `status` (public or pending per policy)
  3. Populate `assignedBy*` from the actor

---

## 9) Acceptance criteria

Migration

- Every legacy role reference across existing entities results in a valid assignment with status and target populated.
- All project stakeholders have `assignment` set with `createdAt`.
- `assignedBy*` populated for new records (fallback to entity creator when unknown).

API

- Upsert (PUT) works with `targetEmail` and with `targetUserId`.
- Status PATCH cycles through public/masked/private; pending/rejected remain display-only in Settings UI.
- Authorization: Admin allowed; self allowed; unauthorized users get 403.

Frontend rendering

- Masked: Admin/self see real name + blue "masked"; others see only blue "masked".
- Pending: yellow chip; links disabled.
- Rejected: red/disabled.
- Inbox: do NOT add these chips in Inbox views per product rule.
- Visibility remains separate and controls page access only.

---

## 10) Tests (minimum)

Unit tests (backend)

- Normalization: `accepted -> public`
- Upsert assignment by role with `targetEmail`, then update with `targetUserId`
- Status PATCH transitions and validation
- Authorization: Admin vs self vs unauthorized
- Project stakeholder PATCH path

Unit tests (frontend)

- `normAssignStatus` mapping
- `getAssignment` resolves from `entity.assignments` and `stakeholder.assignment`
- Masked rendering: Admin/self vs others
- Pending: shows yellow chip; link disabled
- Rejected: red/disabled

---

## 11) Implementation hints

Backend JSON persistence

- Follow existing patterns in `a1-backend/server.js` and routes under `a1-backend/routes/`
- Write back to `a1-backend/data/*.json` and set `updatedAt` for any change

Routes placement

- Option A: Create `a1-backend/routes/assignmentsRoutes.js` and mount under each type
- Option B: Extend existing `materialsRoutes.js`, `toolsRoutes.js`, `activitysRoutes.js`, `projectsRoutes.js` with the new endpoints

Startup migration

- Implement in `server.js` before mounting routes
- Read all entity files once, mutate structures as needed, and write back if changes occurred

Access control helpers

- Reuse or extend `a1-backend/models/AccessControl.js`
- Add a helper: `canEditAssignment(user, entity, assignment)`

Uniqueness guarantee

- On upsert for non-stakeholder roles: ensure only one assignment per role; if multiple exist, collapse into the latest and log

Error messages

- Prefer stable error codes: `{ error: { code, message } }`
- Examples: `bad_request`, `forbidden`, `not_found`, `conflict`

---

## 12) Examples

12.1 Upsert Tool owner assignment

Request

```
PUT /tools/95a3dc80-0eef-40d9-980c-eb32f39201a4/assignments
Content-Type: application/json
{
  "role": "owner",
  "targetEmail": "owner@example.com",
  "status": "public"
}
```

Response 201

```
{
  "entityId": "95a3dc80-0eef-40d9-980c-eb32f39201a4",
  "assignment": {
    "role": "owner",
    "status": "public",
    "targetEmail": "owner@example.com",
    "targetUserId": "2b6b...",
    "assignedByUserId": "admin-...",
    "assignedByName": "Admin User",
    "createdAt": "2025-10-18T10:20:00.000Z",
    "updatedAt": "2025-10-18T10:20:00.000Z"
  }
}
```

12.2 PATCH status to masked

```
PATCH /tools/95a3dc80-0eef-40d9-980c-eb32f39201a4/assignments/owner/status
Content-Type: application/json
{ "status": "masked" }
```

Response 200 with updated `updatedAt`.

12.3 Project stakeholder assignment patch

```
PATCH /projects/c423d4dd-2e33-4f54-ba18-e723d8b3d654/stakeholders/ae813cb7-26e3-40dd-af69-e188c34f80b9/assignment
Content-Type: application/json
{ "status": "private" }
```

---

## 13) Edge cases to handle

- Unknown role string: accept but log a warning; do not block unless policy forbids.
- Both `targetUserId` and `targetEmail` provided but mismatch an existing user: 409 conflict.
- Missing both target fields on create: 400 bad_request.
- Duplicate role assignments in data: collapse to one and log during migration.
- Viewer is guest (no auth): treat as non-admin, non-self in masking logic.
- Private status: if no audience controls are in place, mirror masked behavior for unauthorized; allow Admin/self to see real name.

---

## 14) Delivery checklist (green before done)

Backend

- [ ] Startup migration in `server.js` completed and idempotent
- [ ] Endpoints implemented and documented
- [ ] Access control enforced (Admin/self/owner/creator)
- [ ] JSON persistence updates `updatedAt`
- [ ] Unit tests in `a1-backend/tests/` for endpoints and auth

Frontend

- [ ] Utilities (`normAssignStatus`, `getAssignment`, `isSelfOrAdmin`) available
- [ ] Rendering rules applied across detail pages and relevant lists (Inbox excluded from chips)
- [ ] Settings drag-and-drop wired to PATCH endpoints; pending/rejected not draggable
- [ ] Minimal tests for render logic

---

## 15) File map (suggested)

- Backend
  - `a1-backend/server.js` (migration call on startup)
  - `a1-backend/routes/assignmentsRoutes.js` (optional consolidated routes)
  - `a1-backend/models/AccessControl.js` (extend with canEditAssignment)
- Frontend
  - `src/utils/roles.js` (normAssignStatus)
  - `src/utils/privacy.js` (isSelfOrAdmin, getAssignment)
  - Pages under `src/pages/{tools,materials,activities,projects}` applying rendering rules
  - Settings UI drag-and-drop wiring

---

This spec is designed to be executed incrementally: run the migration first, then add APIs with auth/validation, then wire frontend utilities and rendering, finally enable Settings drag-and-drop updates. Keep Inbox presentation unchanged for chips per product rule.
