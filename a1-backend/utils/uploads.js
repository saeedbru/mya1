import multer from "multer";
import path from "path";
import fs from "fs";
import {
  UPLOADS_DIR,
  ensureDir,
  projectsFilePath,
  activitysFilePath,
  resourcesFilePath,
} from "./paths.js";

// Multer storage for user avatars: /uploads/users/<userId>/userAvatar_<id>_<ts>.<ext>
const avatarStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const userId = req.params.id;
    const userFolder = path.join(UPLOADS_DIR, "users", userId);
    ensureDir(userFolder);
    cb(null, userFolder);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname) || "";
    cb(null, `userAvatar_${req.params.id}_${Date.now()}${ext}`);
  },
});

export const uploadAvatar = multer({
  storage: avatarStorage,
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/avif",
      "image/svg+xml",
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("unsupported_file_type"));
  },
});

// Lazy-load sharp only when needed
let __sharp = null;
export async function getSharp() {
  if (__sharp) return __sharp;
  const mod = await import("sharp");
  __sharp = mod.default || mod;
  return __sharp;
}

// --------------------
// Generic upload helpers
// --------------------

// Factory: creates a filename generator mirroring legacy naming
// getProjectImageId: () => string
export function createFilenameGenerator({ getProjectImageId }) {
  let counter = 1;
  return function generateUploadFilename({
    type,
    fileOriginalName,
    projectId,
    activityId,
  }) {
    const ext = path.extname(fileOriginalName || "").toLowerCase();
    switch (type) {
      case "projectCover":
        return `projectCoverImage_${projectId || "unknown"}_1${ext}`;
      case "activityCover":
        return `activityCoverImage_${activityId || "unknown"}_1${ext}`;
      case "projectAlbum":
        return `projectAlbum_${
          getProjectImageId ? getProjectImageId() : "unknown"
        }_${counter++}${ext}`;
      case "activityAlbum":
        return `activityAlbum_${activityId || "unknown"}_${counter++}${ext}`;
      case "slideshow":
        return `slideshow_${counter++}${ext}`;
      default:
        return `file_${counter++}${ext}`;
    }
  };
}

// Create multer storage targeting a base uploads dir and using filenameFn
export function createMulterStorage({ uploadsDir, filenameFn }) {
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
      try {
        const type = (req.body?.type || "").toString();
        const filename = filenameFn({
          type,
          fileOriginalName: file.originalname,
          projectId: req.body?.projectId || req.body?.projectID,
          activityId: req.body?.activityId || req.body?.activityID,
        });
        cb(null, filename);
      } catch (e) {
        cb(null, file.originalname || `upload_${Date.now()}`);
      }
    },
  });
  return storage;
}

export function makeMulter(storage) {
  return multer({ storage });
}

// ---------------
// FS helpers
// ---------------
export async function moveFile(src, dest) {
  await fs.promises.rename(src, dest);
}

export function ensureEntityFolder(baseDir, entity, id) {
  const folder = path.join(baseDir, entity, String(id));
  ensureDir(folder);
  return folder;
}

export function removeProjectCoverVariants({
  uploadsDir = UPLOADS_DIR,
  projectId,
  targetFullPath,
}) {
  try {
    const folder = path.join(uploadsDir, "projects", String(projectId));
    ensureDir(folder);
    const base = `projectCoverImage_${projectId}_1`;
    if (fs.existsSync(folder)) {
      for (const f of fs.readdirSync(folder)) {
        if (!f.startsWith(base)) continue;
        const full = path.join(folder, f);
        if (
          targetFullPath &&
          path.resolve(full) === path.resolve(targetFullPath)
        )
          continue;
        try {
          fs.unlinkSync(full);
        } catch (_) {}
      }
    }
  } catch (_) {}
}

export function removeActivityCoverVariants({
  uploadsDir = UPLOADS_DIR,
  activityId,
  targetFullPath,
}) {
  try {
    const folder = path.join(uploadsDir, "activities", String(activityId));
    ensureDir(folder);
    const base = `activityCoverImage_${activityId}_1`;
    if (fs.existsSync(folder)) {
      for (const f of fs.readdirSync(folder)) {
        if (!f.startsWith(base)) continue;
        const full = path.join(folder, f);
        if (
          targetFullPath &&
          path.resolve(full) === path.resolve(targetFullPath)
        )
          continue;
        try {
          fs.unlinkSync(full);
        } catch (_) {}
      }
    }
  } catch (_) {}
}

export async function updateActivityCoverImage(activityId, relUploads) {
  try {
    const actsRaw = await fs.promises.readFile(activitysFilePath, "utf8");
    const acts = actsRaw ? JSON.parse(actsRaw) : [];
    const idx = acts.findIndex((a) => a.id === activityId);
    if (idx !== -1) {
      acts[idx].coverimage = relUploads;
      await fs.promises.writeFile(
        activitysFilePath,
        JSON.stringify(acts, null, 2)
      );

      // Create post for new cover image
      try {
        const { createSmartActivityPost } = await import(
          "../routes/postsRoutes.js"
        );
        const activity = acts[idx];
        const userId = activity.creatorId;

        if (userId) {
          await createSmartActivityPost(
            "MAJOR_CHANGES",
            "media_added",
            activity,
            "activity",
            null,
            {
              cover_image: Array.isArray(relUploads)
                ? relUploads[0]
                : relUploads,
            }
          );
        }
      } catch (postError) {
        console.error(
          "Failed to create post for activity cover image:",
          postError
        );
        // Don't fail the upload if posting fails
      }
    }
  } catch (_) {}
}

// ---------------
// Document handlers
// ---------------
export async function addProjectDocuments(
  projectId,
  files,
  titles,
  options = {}
) {
  const projectsData = await fs.promises.readFile(projectsFilePath, "utf8");
  const projects = projectsData ? JSON.parse(projectsData) : [];
  const projectIndex = projects.findIndex((p) => p.id === projectId);
  if (projectIndex === -1) return { notFound: true };
  if (!Array.isArray(projects[projectIndex].documents))
    projects[projectIndex].documents = [];
  let docNum = (projects[projectIndex].documents.length || 0) + 1;
  const projectFolder = ensureEntityFolder(UPLOADS_DIR, "projects", projectId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const newFileName = `projectDoc_${projectId}_${docNum++}${ext}`;
    const newFilePath = path.join(projectFolder, newFileName);
    await moveFile(file.path, newFilePath);
    const fileUrl = `/uploads/projects/${projectId}/${newFileName}`;
    renamedFiles.push({
      file: fileUrl,
      title: String(titles[i]).trim(),
      visibility: options.visibility || "public",
      viewers: options.viewers || [],
      createdAt: new Date().toISOString(),
    });
  }
  projects[projectIndex].documents = [
    ...(projects[projectIndex].documents || []),
    ...renamedFiles,
  ];
  await fs.promises.writeFile(
    projectsFilePath,
    JSON.stringify(projects, null, 2)
  );
  return { renamedFiles };
}

export async function addActivityDocuments(activityId, files, titles, options = {}) {
  const raw = await fs.promises.readFile(activitysFilePath, "utf8");
  const list = raw ? JSON.parse(raw) : [];
  const idx = list.findIndex((a) => a.id === activityId);
  if (idx === -1) return { notFound: true };
  if (!Array.isArray(list[idx].documents)) list[idx].documents = [];
  let docNum = (list[idx].documents.length || 0) + 1;
  const folder = ensureEntityFolder(UPLOADS_DIR, "activities", activityId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const newFileName = `activityDoc_${activityId}_${docNum++}${ext}`;
    const newFilePath = path.join(folder, newFileName);
    await moveFile(file.path, newFilePath);
    const fileUrl = `/uploads/activitys/${activityId}/${newFileName}`;
    renamedFiles.push({
      file: fileUrl,
      title: String(titles[i]).trim(),
      visibility: options.visibility || "public",
      viewers: options.viewers || [],
      createdAt: new Date().toISOString(),
    });
  }
  list[idx].documents = [...(list[idx].documents || []), ...renamedFiles];
  await fs.promises.writeFile(activitysFilePath, JSON.stringify(list, null, 2));
  return { renamedFiles, activity: list[idx] };
}

export async function addResourceDocuments(resourceId, files, titles) {
  const raw = await fs.promises.readFile(resourcesFilePath, "utf8");
  const list = raw ? JSON.parse(raw) : [];
  const idx = list.findIndex((m) => m.id === resourceId);
  if (idx === -1) return { notFound: true };
  if (!Array.isArray(list[idx].documents)) list[idx].documents = [];
  let docNum = (list[idx].documents.length || 0) + 1;
  const folder = ensureEntityFolder(UPLOADS_DIR, "resources", resourceId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const newFileName = `resourceDoc_${resourceId}_${docNum++}${ext}`;
    const newFilePath = path.join(folder, newFileName);
    await moveFile(file.path, newFilePath);
    const fileUrl = `/uploads/resources/${resourceId}/${newFileName}`;
    renamedFiles.push({ file: fileUrl, title: String(titles[i]).trim() });
  }
  list[idx].documents = [...(list[idx].documents || []), ...renamedFiles];
  await fs.promises.writeFile(resourcesFilePath, JSON.stringify(list, null, 2));
  return { renamedFiles, resource: list[idx] };
}

// ---------------
// Albums and covers
// ---------------
export async function addProjectAlbum(projectId, files, titles = []) {
  const data = await fs.promises.readFile(projectsFilePath, "utf8");
  const list = data ? JSON.parse(data) : [];
  const idx = list.findIndex((p) => p.id === projectId);
  if (idx === -1) return { notFound: true };
  let imageNum = (list[idx].imageAlbum ? list[idx].imageAlbum.length : 0) + 1;
  const folder = ensureEntityFolder(UPLOADS_DIR, "projects", projectId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const isImage = [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"].includes(
      ext.toLowerCase()
    );
    const newFileName = `projectAlbum_${projectId}_${imageNum++}${ext}`;
    const newFilePath = path.join(folder, newFileName);
    await moveFile(file.path, newFilePath);
    const fileUrl = `/uploads/projects/${projectId}/${newFileName}`;
    if (isImage) renamedFiles.push(fileUrl);
    else renamedFiles.push({ file: fileUrl, title: titles[i] || "" });
  }
  list[idx].imageAlbum = [...(list[idx].imageAlbum || []), ...renamedFiles];
  await fs.promises.writeFile(projectsFilePath, JSON.stringify(list, null, 2));

  // Create post for new images (only for actual images, not documents)
  try {
    const imageFiles = renamedFiles.filter((item) => typeof item === "string");
    if (imageFiles.length > 0) {
      const { createSmartActivityPost } = await import(
        "../routes/postsRoutes.js"
      );
      const project = list[idx];
      const userId = project.creatorId;

      if (userId) {
        await createSmartActivityPost(
          "MAJOR_CHANGES",
          "media_added",
          project,
          "project",
          null,
          {
            album_images: imageFiles,
            image_count: imageFiles.length,
          }
        );
      }
    }
  } catch (postError) {
    console.error(
      "Failed to create post for uploaded project images:",
      postError
    );
    // Don't fail the upload if posting fails
  }

  return { renamedFiles };
}

export async function setProjectCover(projectId, file) {
  const data = await fs.promises.readFile(projectsFilePath, "utf8");
  const list = data ? JSON.parse(data) : [];
  const idx = list.findIndex((p) => p.id === projectId);
  if (idx === -1) return { notFound: true };
  const folder = ensureEntityFolder(UPLOADS_DIR, "projects", projectId);
  const baseName = `projectCoverImage_${projectId}_1`;
  try {
    if (fs.existsSync(folder)) {
      for (const f of fs.readdirSync(folder)) {
        if (f.startsWith(baseName)) {
          try {
            fs.unlinkSync(path.join(folder, f));
          } catch (_) {}
        }
      }
    }
  } catch (_) {}
  const ext = path.extname(file.originalname) || path.extname(file.filename);
  const finalName = `${baseName}${ext}`;
  const finalPath = path.join(folder, finalName);
  try {
    await moveFile(file.path, finalPath);
  } catch (e) {
    try {
      await fs.promises.copyFile(file.path, finalPath);
      fs.unlinkSync(file.path);
    } catch (_) {}
  }
  const relUrl = `/uploads/projects/${projectId}/${finalName}`;
  list[idx].coverimage = relUrl;
  await fs.promises.writeFile(projectsFilePath, JSON.stringify(list, null, 2));

  // Import the smart posting function
  const { createSmartActivityPost } = await import("../routes/postsRoutes.js");

  // Create a post for the cover image
  try {
    await createSmartActivityPost(
      "MAJOR_CHANGES",
      "media_added",
      list[idx],
      "project",
      null, // no user context needed for file uploads
      {
        cover_image: relUrl,
      }
    );
  } catch (error) {
    console.warn("Failed to create post for project cover:", error.message);
  }

  return { relUrl, project: list[idx] };
}

export async function addActivityAlbum(activityId, files) {
  const raw = await fs.promises.readFile(activitysFilePath, "utf8");
  const list = raw ? JSON.parse(raw) : [];
  const idx = list.findIndex((a) => a.id === activityId);
  if (idx === -1) return { notFound: true };
  let imageNum = (list[idx].images ? list[idx].images.length : 0) + 1;
  const folder = ensureEntityFolder(UPLOADS_DIR, "activities", activityId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const newFileName = `activityAlbum_${activityId}_${imageNum++}${ext}`;
    const newFilePath = path.join(folder, newFileName);
    await moveFile(file.path, newFilePath);
    renamedFiles.push(`/uploads/activitys/${activityId}/${newFileName}`);
  }
  list[idx].images = [...(list[idx].images || []), ...renamedFiles];
  await fs.promises.writeFile(activitysFilePath, JSON.stringify(list, null, 2));

  // Import the smart posting function
  const { createSmartActivityPost } = await import("../routes/postsRoutes.js");

  // Create a post for the album images
  try {
    await createSmartActivityPost(
      "MAJOR_CHANGES",
      "media_added",
      list[idx],
      "activity",
      null, // no user context needed for file uploads
      {
        album_images: renamedFiles,
        image_count: renamedFiles.length,
      }
    );
  } catch (error) {
    console.warn("Failed to create post for activity album:", error.message);
  }

  return { renamedFiles, activity: list[idx] };
}

export async function addResourceAlbum(resourceId, files, titles = []) {
  const data = await fs.promises.readFile(resourcesFilePath, "utf8");
  const list = data ? JSON.parse(data) : [];
  const idx = list.findIndex((r) => r.id === resourceId);
  if (idx === -1) return { notFound: true };
  let imageNum = (list[idx].images ? list[idx].images.length : 0) + 1;
  const folder = ensureEntityFolder(UPLOADS_DIR, "resources", resourceId);
  const renamedFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const ext = path.extname(file.originalname);
    const newFileName = `resourceAlbum_${resourceId}_${imageNum++}${ext}`;
    const newFilePath = path.join(folder, newFileName);
    await moveFile(file.path, newFilePath);
    renamedFiles.push(`/uploads/resources/${resourceId}/${newFileName}`);
  }
  list[idx].images = [...(list[idx].images || []), ...renamedFiles];
  await fs.promises.writeFile(resourcesFilePath, JSON.stringify(list, null, 2));

  // Import the smart posting function
  const { createSmartResourcePost } = await import("../routes/postsRoutes.js");

  // Create a post for the album images
  try {
    await createSmartResourcePost(
      "MAJOR_CHANGES",
      "media_added",
      list[idx],
      "resource",
      null, // no user context needed for file uploads
      {
        album_images: renamedFiles,
        image_count: renamedFiles.length,
      }
    );
  } catch (error) {
    console.warn("Failed to create post for resource album:", error.message);
  }

  return { renamedFiles, resource: list[idx] };
}

export async function setResourceCover(resourceId, file) {
  const raw = await fs.promises.readFile(resourcesFilePath, "utf8");
  const list = raw ? JSON.parse(raw) : [];
  const idx = list.findIndex((m) => m.id === resourceId);
  if (idx === -1) return { notFound: true };
  const folder = ensureEntityFolder(UPLOADS_DIR, "resources", resourceId);
  const ext = path.extname(file.originalname);
  const newFileName = `resourceCover_${resourceId}${ext}`;
  const newFilePath = path.join(folder, newFileName);
  await moveFile(file.path, newFilePath);
  const coverPath = `/uploads/resources/${resourceId}/${newFileName}`;
  list[idx].coverImage = coverPath;
  await fs.promises.writeFile(resourcesFilePath, JSON.stringify(list, null, 2));

  // Import the smart posting function
  const { createSmartActivityPost } = await import("../routes/postsRoutes.js");

  // Create a post for the cover image
  try {
    await createSmartActivityPost(
      "MAJOR_CHANGES",
      "media_added",
      list[idx],
      "resource",
      null, // no user context needed for file uploads
      {
        cover_image: coverPath,
      }
    );
  } catch (error) {
    console.warn("Failed to create post for resource cover:", error.message);
  }

  return { resource: list[idx] };
}


  // Import the smart posting function
  const { createSmartActivityPost } = await import("../routes/postsRoutes.js");

// ---------------
// Slideshow helpers
// ---------------
import { dataDir } from "./paths.js";
const slideshowFilePath = path.join(dataDir, "slideshow.json");
function initDefaultSlideshow() {
  const defaultData = { usedNumbers: [], images: [] };
  try {
    fs.writeFileSync(slideshowFilePath, JSON.stringify(defaultData, null, 2));
  } catch (_) {}
}
export function readSlideshowData() {
  try {
    if (!fs.existsSync(slideshowFilePath)) initDefaultSlideshow();
    const data = fs.readFileSync(slideshowFilePath, "utf8");
    return data ? JSON.parse(data) : { usedNumbers: [], images: [] };
  } catch (_) {
    return { usedNumbers: [], images: [] };
  }
}
export function getNextAvailableNumber(usedNumbers) {
  let num = 1;
  const set = new Set(usedNumbers || []);
  while (set.has(num)) num++;
  return num;
}

export function getAvailableNumbers(slideshowData) {
  const used = new Set(slideshowData.images.map((img) => img.number));
  const available = [];
  for (let i = 1; i <= Math.max(...used, 0) + 10; i++) {
    if (!used.has(i)) available.push(i);
  }
  return available.length > 0 ? available : [Math.max(...used, 0) + 1];
}
export function writeSlideshowData(data) {
  try {
    fs.writeFileSync(slideshowFilePath, JSON.stringify(data, null, 2));
  } catch (_) {}
}
export function addSlideshowFiles(fileNames) {
  const uploadsDir = UPLOADS_DIR;
  const slideshowFolder = path.join(uploadsDir, "slideshows");
  ensureDir(slideshowFolder);
  const slideshowData = readSlideshowData();
  const newImages = [];

  // Get the next available number (max + 1)
  const maxNumber =
    slideshowData.images.length > 0
      ? Math.max(...slideshowData.images.map((img) => img.number))
      : 0;

  for (let i = 0; i < fileNames.length; i++) {
    const originalFilename = fileNames[i];
    const ext = path.extname(originalFilename);
    const number = maxNumber + i + 1;
    const newFilename = `slideshow_${number}${ext}`;

    const src = path.join(uploadsDir, originalFilename);
    const dest = path.join(slideshowFolder, newFilename);

    try {
      if (fs.existsSync(src)) {
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        fs.renameSync(src, dest);
        console.log(`Renamed ${originalFilename} -> ${newFilename}`);
      }
    } catch (err) {
      console.error(`Error renaming ${originalFilename}:`, err.message);
    }

    newImages.push({ filename: `slideshows/${newFilename}`, number });
  }

  slideshowData.images = [...slideshowData.images, ...newImages];
  slideshowData.usedNumbers = slideshowData.images.map((img) => img.number);
  writeSlideshowData(slideshowData);
  return newImages.map((i) => `/uploads/${i.filename}`);
}

// ===============================================
// Ads Management Helpers
// ===============================================
const adsFilePath = path.join(dataDir, "ads.json");

function initDefaultAds() {
  const defaultData = { ads: [] };
  try {
    fs.writeFileSync(adsFilePath, JSON.stringify(defaultData, null, 2));
  } catch (_) {}
}

export function readAdsData() {
  try {
    if (!fs.existsSync(adsFilePath)) initDefaultAds();
    const data = fs.readFileSync(adsFilePath, "utf8");
    return data ? JSON.parse(data) : { ads: [] };
  } catch (_) {
    return { ads: [] };
  }
}

export function writeAdsData(data) {
  try {
    fs.writeFileSync(adsFilePath, JSON.stringify(data, null, 2));
  } catch (_) {}
}

export function addAdFiles(fileNames) {
  const uploadsDir = UPLOADS_DIR;
  const adsFolder = path.join(uploadsDir, "ads");
  ensureDir(adsFolder);
  const adsData = readAdsData();
  const newAds = [];

  for (const originalFilename of fileNames) {
    const ext = path.extname(originalFilename);
    const id = `ad_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newFilename = `${id}${ext}`;

    const src = path.join(uploadsDir, originalFilename);
    const dest = path.join(adsFolder, newFilename);

    try {
      if (fs.existsSync(src)) {
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
        fs.renameSync(src, dest);
        console.log(`Renamed ${originalFilename} -> ${newFilename}`);
      }
    } catch (err) {
      console.error(`Error renaming ${originalFilename}:`, err.message);
    }

    newAds.push({
      id,
      filename: `ads/${newFilename}`,
      link: "",
      startDate: null,
      endDate: null,
      clicks: 0,
      views: 0,
      order: adsData.ads.length + newAds.length,
      createdAt: new Date().toISOString(),
    });
  }

  adsData.ads = [...adsData.ads, ...newAds];
  writeAdsData(adsData);
  return newAds;
}
