import fs from "fs";
import path from "path";

// Collect referenced upload paths from JSON domain objects
export function collectReferencedPaths({
  projects,
  activities,
  tools,
  materials,
  users,
  slideshow,
}) {
  const refs = new Set();
  const add = (p) => {
    if (!p || typeof p !== "string") return;
    if (!p.includes("/uploads/")) return;
    // normalize remove origin part
    const rel = p
      .replace(/^.*\/uploads\//, "")
      .replace(/^[\\/]+/, "")
      .replace(/\\/g, "/");
    if (rel) refs.add(rel);
  };
  // Projects
  (projects || []).forEach((p) => {
    add(p.coverimage);
    (p.imageAlbum || []).forEach((it) => {
      if (typeof it === "string") add(it);
      else if (it && it.file) add(it.file);
    });
    (p.documents || []).forEach((it) => {
      if (typeof it === "string") add(it);
      else if (it && it.file) add(it.file);
    });
  });
  // Activities
  (activities || []).forEach((a) => {
    add(a.coverimage);
    (a.images || []).forEach(add);
    (a.imageAlbum || []).forEach((it) => {
      if (typeof it === "string") add(it);
      else if (it && it.file) add(it.file);
    });
    (a.documents || []).forEach((it) => {
      if (typeof it === "string") add(it);
      else if (it && it.file) add(it.file);
    });
  });
  // Tools
  (tools || []).forEach((t) => {
    (t.images || []).forEach(add);
  });
  // Materials
  (materials || []).forEach((m) => {
    (m.images || []).forEach(add);
  });
  // Users
  (users || []).forEach((u) => {
    add(u.avatar);
    add(u.avatarThumb);
  });
  // Slideshow entries (if structured separately)
  if (slideshow && slideshow.images) {
    slideshow.images.forEach((img) => {
      if (img && img.filename) add(`/uploads/${img.filename}`);
    });
  }
  return refs;
}

export function walkUploadsDir(uploadsDir) {
  const results = [];
  // If uploads directory does not exist, return empty list gracefully
  try {
    if (!fs.existsSync(uploadsDir)) {
      return results;
    }
  } catch (_) {
    return results;
  }
  function walk(current, baseRel = "") {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name === ".DS_Store") continue;
      const abs = path.join(current, ent.name);
      const rel = baseRel ? path.posix.join(baseRel, ent.name) : ent.name;
      if (ent.isDirectory()) walk(abs, rel);
      else results.push(rel.replace(/\\/g, "/"));
    }
  }
  walk(uploadsDir, "");
  return results;
}

export function performUploadsAudit({ uploadsDir, data }) {
  const referenced = collectReferencedPaths(data);
  const allFiles = walkUploadsDir(uploadsDir);
  const referencedSet = referenced; // already Set
  const referencedArr = Array.from(referencedSet).sort();
  const allSet = new Set(allFiles);
  const orphan = allFiles.filter((f) => !referencedSet.has(f)).sort();
  const missing = referencedArr.filter((f) => !allSet.has(f)).sort();
  // Group orphans by top-level folder for quick inspection
  const orphanGroups = {};
  orphan.forEach((f) => {
    const top = f.split("/")[0];
    orphanGroups[top] = (orphanGroups[top] || 0) + 1;
  });
  return {
    summary: {
      totalFiles: allFiles.length,
      referenced: referencedArr.length,
      orphan: orphan.length,
      missing: missing.length,
    },
    orphanGroups,
    orphan,
    missing,
    referenced: referencedArr,
  };
}
