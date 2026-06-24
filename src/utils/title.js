export function buildTitle(parts = []) {
  const safe = Array.isArray(parts) ? parts : [parts];
  return ["A1", ...safe.filter(Boolean)].join(" \u2013 ");
}

export function setTitle(...parts) {
  const flat = parts.flat ? parts.flat() : parts;
  try {
    document.title = buildTitle(flat);
  } catch (_) {
    // noop in non-browser env
  }
}
