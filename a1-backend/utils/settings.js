import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const settingsFilePath = path.resolve(__dirname, "..", "data", "settings.json");

const DEFAULT_SETTINGS = {
  masking: {
    enabled: true,
    project: { maskOwner: true },
    roleConfig: {
      activity: ["client"],
      project: [],
      resource: ["provider"],
    },
  },
};

let cache = null;

function ensureDirExists(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readFromDisk() {
  try {
    if (fs.existsSync(settingsFilePath)) {
      const raw = fs.readFileSync(settingsFilePath, "utf8");
      if (raw) return JSON.parse(raw);
    }
  } catch (e) {
    // fall through to defaults
  }
  return { ...DEFAULT_SETTINGS };
}

function writeToDisk(obj) {
  try {
    ensureDirExists(settingsFilePath);
    fs.writeFileSync(settingsFilePath, JSON.stringify(obj, null, 2));
  } catch (e) {
    // best-effort; surface via API handlers if needed
  }
}

function deepMerge(base, patch) {
  if (patch == null) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(patch)) {
    const v = patch[k];
    if (
      v &&
      typeof v === "object" &&
      !Array.isArray(v) &&
      base &&
      typeof base[k] === "object" &&
      !Array.isArray(base[k])
    ) {
      out[k] = deepMerge(base[k], v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function getSettings() {
  if (!cache) {
    const disk = readFromDisk();
    cache = deepMerge(DEFAULT_SETTINGS, disk || {});
  }
  return cache;
}

export function getMaskingSettings() {
  const s = getSettings();
  return s.masking || DEFAULT_SETTINGS.masking;
}

export function setMaskingSettings(partial) {
  const current = getSettings();
  const next = {
    ...current,
    masking: deepMerge(current.masking || {}, partial || {}),
  };
  cache = next;
  writeToDisk(next);
  return getMaskingSettings();
}

export function resetSettingsForTests() {
  // not wired to routes; helpful for tests if needed
  cache = null;
}
