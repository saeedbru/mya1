// Central place for role-based UI permissions.
// Roles: Admin, owner, seller, producer, coordinator, client, user
// Actions: view, add, edit, delete

// Basic matrix - can be extended later
const BASE = {
  user: { view: true, add: false, edit: false, delete: false },
  // Maintain backward compatibility for 'client', but primary role is 'coordinator'
  coordinator: { view: true, add: true, edit: true, delete: false },
  client: { view: true, add: true, edit: true, delete: false },
  owner: { view: true, add: true, edit: true, delete: true },
  seller: { view: true, add: true, edit: true, delete: false },
  producer: { view: true, add: true, edit: true, delete: false },
  admin: { view: true, add: true, edit: true, delete: true },
};

export function can(role, action) {
  if (!role) return false;
  const r = role.toLowerCase();
  if (r === "admin") return true; // admin full access
  return !!BASE[r]?.[action];
}

// Decide if user (object with role + maybe id) can act on an entity (with creatorEmail/ownerEmail)
export function canAct(user, entity, action) {
  if (!user) return false;
  if (user.role && user.role.toLowerCase() === "admin") return true;
  const role = (user.role || "").toLowerCase();
  // Explicit ACL check first
  if (entity?.acl && Array.isArray(entity.acl[action])) {
    const email = (user.email || "").toLowerCase();
    if (entity.acl[action].map((e) => e.toLowerCase()).includes(email)) {
      return true;
    }
  }
  // Ownership heuristic
  const isOwnerLike =
    (entity?.creatorEmail && entity.creatorEmail === user.email) ||
    (entity?.ownerEmail && entity.ownerEmail === user.email);
  if (isOwnerLike && ["edit", "delete", "add", "view"].includes(action))
    return true;
  return can(role, action);
}

// Derive list of users permitted for edit/delete for a given entity.
// users: array of {id,email,role}
// entity may have creatorEmail, ownerEmail, sellerEmail, producerEmail, clientEmail
export function derivePermittedUsers(entity, users) {
  if (!entity || !Array.isArray(users)) return { edit: [], delete: [] };
  const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
  const adminUsers = users.filter(
    (u) => (u.role || "").toLowerCase() === "admin"
  );
  // Candidate emails by role involvement
  const involvedEmails = uniq([
    entity.creatorEmail,
    entity.ownerEmail,
    entity.sellerEmail,
    entity.producerEmail,
    entity.clientEmail,
  ]);
  const involvedUsers = users.filter((u) => involvedEmails.includes(u.email));
  // Edit: admins + involved + role matrix
  const canEdit = (u) => canAct(u, entity, "edit");
  const canDeleteFn = (u) => canAct(u, entity, "delete");
  const aclEdit = (entity.acl?.edit || []).map((e) => e.toLowerCase());
  const aclDelete = (entity.acl?.delete || []).map((e) => e.toLowerCase());
  const editList = uniq(
    [
      ...adminUsers,
      ...involvedUsers.filter(canEdit),
      ...users.filter((u) => aclEdit.includes((u.email || "").toLowerCase())),
    ].map((u) => u.email)
  );
  const deleteList = uniq(
    [
      ...adminUsers,
      ...involvedUsers.filter(canDeleteFn),
      ...users.filter((u) => aclDelete.includes((u.email || "").toLowerCase())),
    ].map((u) => u.email)
  );
  return {
    edit: editList.map((email) => users.find((u) => u.email === email)),
    delete: deleteList.map((email) => users.find((u) => u.email === email)),
  };
}
