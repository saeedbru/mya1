// Centralized suggestions configuration
// Reads from CRA env vars; change via REACT_APP_* without code edits

function toBool(v, dflt = false) {
  if (v == null) return dflt;
  const s = String(v).trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes" || s === "y";
}

function clamp(n, min, max) {
  const x = Number(n);
  if (Number.isNaN(x)) return min;
  return Math.min(Math.max(x, min), max);
}

const DEFAULT_LIMIT = 8;
const MIN_LIMIT = 1;
const MAX_LIMIT = 50;

export const SUGGESTION_LIMIT = clamp(
  process.env.REACT_APP_SUGGESTION_LIMIT ?? DEFAULT_LIMIT,
  MIN_LIMIT,
  MAX_LIMIT
);

export const ENABLE_FUZZY_SUGGEST = toBool(
  process.env.REACT_APP_ENABLE_FUZZY_SUGGEST,
  true
);
