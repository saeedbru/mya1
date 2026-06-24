// Centralized media resource for cover & album operations across entities.
// Provides thin wrappers around backend endpoints + optional optimistic helpers.
// Entities supported initially: (extend: project, activity later).
// Each entity is expected to have backend routes following patterns:
//  - POST /upload-multiple with FormData: type=<entityCover|entityAlbum> & <entity>Id
//  - DELETE /<entity>s/:id/images/:imageFile
//  - DELETE /<entity>s/:id/cover (if supported)
//  - PUT /<entity>s/:id  (for generic partial update, used for promoting cover)

import { getAPIBaseURL } from "./config";

const API_BASE = getAPIBaseURL();

function buildUploadType(entity, forCover) {
  switch (entity) {
    case "resource":
      return forCover ? "resourceCover" : "resourceAlbum";
    // future use:
    case "project":
      return forCover ? "projectCover" : "projectAlbum";
    case "activity":
      return forCover ? "activityCover" : "activityAlbum";
    default:
      return forCover ? `${entity}Cover` : `${entity}Album`;
  }
}

export async function uploadEntityImages({
  entity,
  entityId,
  files,
  forCover = false,
}) {
  if (!files || !files.length || !entityId) return { ok: false };
  // Special case: activity cover uses single-file /upload endpoint (not /upload-multiple)
  if (forCover && entity === "activity") {
    const file = files[0];
    const formData = new FormData();
    formData.append("type", "activityCover");
    formData.append("activityId", entityId);
    formData.append("image", file); // single image field
    const token =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("token")
        : null;
    let res,
      data = null;
    try {
      res = await fetch(`${API_BASE}/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      try {
        data = await res.json();
      } catch (_) {}
      return { ok: res.ok, data };
    } catch (e) {
      return { ok: false };
    }
  }
  const formData = new FormData();
  formData.append("type", buildUploadType(entity, forCover));
  formData.append(`${entity}Id`, entityId);
  for (let i = 0; i < files.length; i++) {
    formData.append("images", files[i]);
  }
  const res = await fetch(`${API_BASE}/upload-multiple`, {
    method: "POST",
    body: formData,
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {}
  return { ok: res.ok, data };
}

export async function deleteEntityImage({ entity, entityId, imageUrl }) {
  if (!entityId || !imageUrl) return { ok: false };
  // Remove any querystring or hash (cache-busting timestamps) before extracting filename
  const cleaned = imageUrl.split(/[?#]/)[0];
  const fileName = cleaned.split("/").pop();
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  const res = await fetch(
    `${API_BASE}/${entity}s/${entityId}/images/${encodeURIComponent(fileName)}`,
    {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }
  );
  let data = null;
  try {
    data = await res.json();
  } catch (_) {}
  return { ok: res.ok, data };
}

// (Deprecated helpers deleteEntityCover & setEntityCoverFromExisting removed after migration to unified cover helpers.)

// ================= Unified Cover Helpers =================
// Normalized return shape: { ok, coverPath, entity: <updatedEntityOrNull>, raw }
// coverPath always relative (/uploads/..)

function normalizeCoverPath(p) {
  if (!p) return null;
  // Strip protocol+host if present
  return p.replace(/^https?:\/\/[^/]+/, "");
}

export async function uploadCover({ entity, entityId, file }) {
  if (!entity || !entityId || !file) return { ok: false };
  // Determine strategy:
  // - activity & project have dedicated single-upload type endpoints (activityCover/projectCover)
  // - resource use *Cover types already via uploadEntityImages (multi logic) but single file is fine
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  const formData = new FormData();
  let endpoint = `${API_BASE}/upload-multiple`; // default multi endpoint
  let typeValue = `${entity}Cover`; // resourceCover fallback
  let singleField = false;
  if (entity === "activity" || entity === "project") {
    endpoint = `${API_BASE}/upload`; // single upload handler
    typeValue = `${entity}Cover`;
    singleField = true;
  }
  formData.append("type", typeValue);
  formData.append(`${entity}Id`, entityId);
  if (singleField) formData.append("image", file);
  else formData.append("images", file);
  let resp,
    data = null;
  try {
    resp = await fetch(endpoint, {
      method: "POST",
      body: formData,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    try {
      data = await resp.json();
    } catch (_) {}
  } catch (e) {
    return { ok: false };
  }
  if (!resp.ok) return { ok: false, raw: data };
  // Resolve cover path from various response shapes
  let coverPath = null;
  let updatedEntity = null;
  if (data?.filePath) coverPath = data.filePath;
  if (data?.project && data.project.coverimage && entity === "project") {
    coverPath = data.project.coverimage;
    updatedEntity = data.project;
  }
  if (data?.activity && data.activity.coverimage && entity === "activity") {
    coverPath = data.activity.coverimage;
    updatedEntity = data.activity;
  }
  if (data?.resource && data.resource.coverImage && entity === "resource") {
    coverPath = data.resource.coverImage;
    updatedEntity = data.resource;
  }
  coverPath = normalizeCoverPath(coverPath);
  return { ok: true, coverPath, entity: updatedEntity, raw: data };
}

export async function promoteCoverFromExisting({
  entity,
  entityId,
  imagePath,
}) {
  // For activity & project we have dedicated endpoints, others fallback to partial update
  if (!entity || !entityId || !imagePath) return { ok: false };
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  if (entity === "activity") {
    // Activity has PUT /activitys/:id/coverimage
    try {
      const res = await fetch(`${API_BASE}/activitys/${entityId}/coverimage`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ imagePath }),
      });
      let data = null;
      try {
        data = await res.json();
      } catch (_) {}
      if (!res.ok) return { ok: false, raw: data };
      return {
        ok: true,
        coverPath: normalizeCoverPath(data?.coverimage),
        entity: null,
        raw: data,
      };
    } catch (e) {
      return { ok: false };
    }
  }
  // Generic partial update
  const body =
    entity === "project"
      ? { coverimage: imagePath }
      : { coverImage: imagePath };
  try {
    const res = await fetch(`${API_BASE}/${entity}s/${entityId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {}
    if (!res.ok) return { ok: false, raw: data };
    let coverPath = null;
    let updated = null;
    if (entity === "project")
      coverPath = data?.project?.coverimage || data?.coverimage;
    if (entity === "resource")
      coverPath = data?.resource?.coverImage || data?.coverImage;
    updated = data?.[entity] || null;
    return {
      ok: true,
      coverPath: normalizeCoverPath(coverPath),
      entity: updated,
      raw: data,
    };
  } catch (e) {
    return { ok: false };
  }
}

export async function removeCover({ entity, entityId }) {
  if (!entity || !entityId) return { ok: false };
  const token =
    typeof localStorage !== "undefined" ? localStorage.getItem("token") : null;
  if (entity === "activity") {
    try {
      const res = await fetch(`${API_BASE}/activitys/${entityId}/coverimage`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      let data = null;
      try {
        data = await res.json();
      } catch (_) {}
      return { ok: res.ok, raw: data };
    } catch (e) {
      return { ok: false };
    }
  }
  // Project has its own /projects/:id/cover (DELETE) endpoint per earlier logic
  if (entity === "project") {
    try {
      const res = await fetch(`${API_BASE}/projects/${entityId}/cover`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      let data = null;
      try {
        data = await res.json();
      } catch (_) {}
      if (res.ok) return { ok: true, raw: data };
    } catch (e) {}
  }
  // resource has its own /resources/:id/cover
  if (entity === "resource") {
    try {
      const res = await fetch(`${API_BASE}/resources/${entityId}/cover`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      let data = null;
      try {
        data = await res.json();
      } catch (_) {}
      if (res.ok) return { ok: true, raw: data };
    } catch (e) {}
  }
  // Fallback generic clear field
  const clearBody =
    entity === "project" ? { coverimage: null } : { coverImage: null };
  try {
    const res = await fetch(`${API_BASE}/${entity}s/${entityId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(clearBody),
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {}
    return { ok: res.ok, raw: data };
  } catch (e) {
    return { ok: false };
  }
}

// Optional helper to derive optimistic temporary object URLs
export function createTempObjectUrls(files) {
  const urls = [];
  for (let i = 0; i < files.length; i++) {
    try {
      urls.push(URL.createObjectURL(files[i]));
    } catch (_) {}
  }
  return urls;
}

export function revokeObjectUrls(urls) {
  urls.forEach((u) => {
    try {
      URL.revokeObjectURL(u);
    } catch (_) {}
  });
}
