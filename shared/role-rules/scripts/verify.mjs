import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(packageRoot, '../..');
const sharedManifestPath = path.join(packageRoot, 'package.json');

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));
const exists = (filePath) => fs.existsSync(filePath);

const sharedManifest = readJson(sharedManifestPath);
const exportEntries = Object.values(sharedManifest.exports?.['.'] ?? {});
for (const entry of exportEntries) {
  if (typeof entry === 'string' && !exists(path.join(packageRoot, entry))) {
    assert.fail(`Missing shared package entry: ${entry}`);
  }
}
for (const entry of [sharedManifest.main, sharedManifest.module, sharedManifest.types]) {
  if (entry && !exists(path.join(packageRoot, entry))) {
    assert.fail(`Missing shared package entry: ${entry}`);
  }
}

const moduleUrl = pathToFileURL(path.join(packageRoot, 'dist', 'esm', 'index.js')).href;
const { forbiddenRoleInputs, isForbiddenRole, isForbiddenAssignmentRole, isForbiddenRoleChange } = await import(moduleUrl);

assert.equal(typeof isForbiddenRole, 'function');
assert.equal(typeof isForbiddenAssignmentRole, 'function');
assert.equal(typeof isForbiddenRoleChange, 'function');
assert.deepEqual(Object.keys(forbiddenRoleInputs).sort(), ['activity', 'project', 'resource']);

const forbiddenChanges = [
  ['project', 'creator', 'manager'],
  ['project', 'Creator', 'manager'],
  ['project', 'owner', 'member'],
  ['project', 'Owner', 'member'],
  ['project', 'Project Owner', 'member'],
  ['project', 'مالک پروژه', 'member'],
  ['project', 'project_owner', 'member'],
  ['activity', 'creator', 'member'],
  ['activity', 'coordinator', 'member'],
  ['activity', 'Coordinator', 'member'],
  ['activity', 'هماهنگ‌کننده', 'member'],
  ['activity', 'هماهنگ کننده', 'member'],
  ['activity', 'هماهنگکننده', 'member'],
  ['activity', 'supplier', 'member'],
  ['activity', 'تامین‌کننده', 'member'],
  ['activity', 'provider', 'member'],
  ['activity', 'team_role_provider', 'member'],
  ['resource', 'creator', 'viewer'],
  ['resource', 'provider', 'viewer'],
  ['resource', 'supplier', 'viewer'],
  ['resource', 'تامین کننده', 'viewer'],
  ['resource', 'team_role_supplier', 'viewer'],
];

for (const [entityType, role, currentRole] of forbiddenChanges) {
  assert.equal(
    isForbiddenRoleChange(role, undefined, currentRole, entityType),
    true,
    `Expected forbidden role change: ${entityType}/${role} from ${currentRole}`
  );
}

const allowedChanges = [
  ['project', 'manager', 'manager'],
  ['project', 'contributor', 'owner'],
  ['activity', 'editor', 'member'],
  ['activity', 'member', 'member'],
  ['resource', 'producer', 'viewer'],
  ['resource', 'operator', 'viewer'],
  ['resource', 'reviewer', 'viewer'],
];

for (const [entityType, role, currentRole] of allowedChanges) {
  assert.equal(
    isForbiddenRoleChange(role, undefined, currentRole, entityType),
    false,
    `Expected allowed role change: ${entityType}/${role} from ${currentRole}`
  );
}

assert.equal(isForbiddenRoleChange('other', 'creator', 'other', 'activity'), true);
assert.equal(isForbiddenRoleChange('other', 'creator', 'other', 'activity', 'creator'), false);
assert.equal(isForbiddenRoleChange('other', 'reviewer', 'other', 'activity', 'creator'), false);
assert.equal(isForbiddenAssignmentRole(undefined, 'Project Owner', 'project'), true);
assert.equal(isForbiddenRole(' creator_role ', 'project'), true);
assert.equal(isForbiddenRole('creator_role', 'project'), true);
assert.equal(isForbiddenRole('', 'project'), false);

const checkConsumer = (manifestPath) => {
  const manifest = readJson(manifestPath);
  const dependency = manifest.dependencies?.['@a1/role-rules'];
  assert.ok(dependency, `Missing @a1/role-rules dependency in ${manifestPath}`);
  assert.ok(dependency.startsWith('file:'), `Expected a file dependency in ${manifestPath}, got ${dependency}`);

  const resolvedPath = path.resolve(path.dirname(manifestPath), dependency.slice('file:'.length));
  assert.equal(
    fs.realpathSync(resolvedPath),
    fs.realpathSync(packageRoot),
    `Dependency in ${manifestPath} does not resolve to ${packageRoot}`
  );
};

checkConsumer(path.join(repoRoot, 'frontend-new', 'package.json'));
checkConsumer(path.join(repoRoot, 'backend-new', 'services', 'core-api', 'package.json'));

const legacyFiles = [
  path.join(repoRoot, 'frontend-new', 'src', 'features', 'shared', 'utils', 'roleRestrictions.ts'),
  path.join(repoRoot, 'backend-new', 'services', 'core-api', 'src', 'utils', 'roleRestrictions.ts'),
];

for (const legacyFile of legacyFiles) {
  assert.ok(!exists(legacyFile), `Legacy duplicate still exists: ${legacyFile}`);
}

const scanDirectories = [
  path.join(repoRoot, 'frontend-new', 'src'),
  path.join(repoRoot, 'backend-new', 'services', 'core-api', 'src'),
];

const walk = (directory) =>
  fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(entryPath) : [entryPath];
  });

for (const directory of scanDirectories) {
  for (const filePath of walk(directory)) {
    if (!/\.tsx?$/.test(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    assert.ok(
      !content.includes('utils/roleRestrictions'),
      `Legacy roleRestrictions import found in ${filePath}`
    );
  }
}

console.log('Role rules package verified: shared build, behavior, consumers, and single source are OK.');