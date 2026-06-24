import express from "express";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import multer from "multer";
import authenticateToken from "../middleware/authenticate.js";
import {
  usersFilePath,
  resourcesFilePath,
  postsFilePath,
  UPLOADS_DIR,
} from "../utils/paths.js";
import { applyMasking } from "../utils/masking.js";
import { enrichWithInteractions } from "../utils/interactions.js";
import {
  readInbox,
  writeInbox,
  sendInboxEmail,
  deleteInboxItemsByItemId,
} from "../utils/inbox.js";
import {
  requireresourceEditPermission,
} from "../utils/permissions.js";
import { isAdmin } from "../utils/permissions.js";
import {
  createSmartActivityPost,
  analyzeEntityChanges,
} from "./postsRoutes.js";
import { writeFileLocked } from "../utils/fileLocking.js";

const router = express.Router(); // mounted at /resources
export const publicResourcesRouter = express.Router(); // mounted at /public/resources
const secretKey =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";

// Helper function to ensure resources file exists
const ensureResourcesFile = async () => {
  try {
    await fs.promises.access(resourcesFilePath);
  } catch {
    await fs.promises.writeFile(resourcesFilePath, JSON.stringify([], null, 2));
  }
};

// Create resource
router.post("/", async (req, res) => {
  const newResource = req.body;

  try {
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    let users = [];

    if (usersData) {
      users = JSON.parse(usersData);
    }

    // No longer need to handle provider field since we use users array

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = [];

    if (resourcesData) {
      resources = JSON.parse(resourcesData);
    }

    // Generate unique ID for the resource
    newResource.id = uuidv4();
    newResource.createdAt = new Date().toISOString();

    // Set default visibility if not provided
    if (!newResource.visibility) {
      newResource.visibility = "public";
    }

    // Initialize assignments array
    newResource.assignments = [];

    // Capture creator (from Authorization header)
    let creatorUser = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader && typeof authHeader === "string") {
        const token = authHeader.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, secretKey);
          const creatorEmail = decoded?.email || null;
          creatorUser = users.find((u) => u.email === creatorEmail);
          if (creatorUser) {
            newResource.creatorId = creatorUser.id;
            if (creatorEmail) newResource.creatorEmail = creatorEmail;
            // Add creator assignment (private, no inbox)
            newResource.assignments.push({
              role: "creator",
              targetUserId: creatorUser.id,
              status: "private",
              masking: "private",
              createdAt: newResource.createdAt,
              updatedAt: newResource.createdAt,
            });
          }
        }
      }
    } catch (_) {
      // ignore token decode errors
    }

    // Add provider assignment from request body and send inbox notification
    if (newResource.provider) {
      const providerUser = users.find(
        (u) =>
          u.email === newResource.provider || u.username === newResource.provider
      );
      if (providerUser) {
        newResource.assignments.push({
          role: "provider",
          targetUserId: providerUser.id,
          status: "pending",
          masking: "pending",
          createdAt: newResource.createdAt,
          updatedAt: newResource.createdAt,
        });

        // Send inbox notification to provider
        try {
          let fromEmail = null;
          let fromUserId = null;
          try {
            const authHeader = req.headers["authorization"];
            if (authHeader) {
              const token = authHeader.split(" ")[1];
              const decoded = jwt.verify(token, secretKey);
              fromEmail = decoded?.email || null;
              const u = users.find((x) => x.email === fromEmail);
              if (u?.id) fromUserId = u.id;
            }
          } catch (_) {}

          const items = readInbox();
          const newItem = {
            id: uuidv4(),
            toEmail: providerUser.email,
            toUserId: providerUser.id,
            fromEmail,
            fromUserId,
            type: "resource",
            itemId: newResource.id,
            message: `You were assigned as provider to resource: ${
              newResource.name || "Untitled"
            }`,
            role: "provider",
            masking: "pending",
            createdAt: newResource.createdAt,
          };
          items.push(newItem);
          writeInbox(items);
          try { sendInboxEmail(newItem); } catch (_) {}
        } catch (inboxError) {
          console.error(
            "Failed to create inbox notification for provider:",
            inboxError
          );
        }
      }
    }

    resources.push(newResource);
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    // Create activity post for resource creation
    if (newResource.creatorId && newResource.activityId) {
      try {
        const { createActivityPost } = await import("./postsRoutes.js");
        await createActivityPost(
          "resource_added",
          newResource,
          newResource.creatorId
        );
      } catch (postError) {
        console.error("Failed to create activity post:", postError);
      }
    }

    res.status(201).json(newResource);
  } catch (error) {
    console.error("Error creating resource:", error);
    res.status(500).json({ error: "Failed to create resource" });
  }
});

// Get all resources (authenticated)
router.get("/", authenticateToken, async (req, res) => {
  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");

    // Get current user info for visibility checks
    const token = req.headers["authorization"]?.split(" ")[1];
    let currentUserEmail = null;
    let currentUser = null;
    let isUserAdmin = false;
    if (token) {
      try {
        const decoded = jwt.verify(token, secretKey);
        currentUserEmail = decoded.email;
        currentUser = users.find((u) => u.email === currentUserEmail);
        isUserAdmin = (currentUser?.role || "").toLowerCase() === "admin";
      } catch (_) {}
    }

    // Filter resources based on visibility and ACL
    resources = resources.filter((resource) => {
      const visibility = resource.visibility || "public";

      // Public resources are visible to all authenticated users
      if (visibility === "public") return true;

      // Private/hidden resources require special permissions
      if (visibility === "private" || visibility === "hidden") {
        // Admin can see all
        if (isUserAdmin) return true;

        // Creator can see their own
        if (resource.creatorEmail && resource.creatorEmail === currentUserEmail)
          return true;

        // Check ACL.view permissions
        const aclView = Array.isArray(resource?.acl?.view)
          ? resource.acl.view.map((e) => String(e).toLowerCase())
          : [];
        if (
          currentUserEmail &&
          aclView.includes(String(currentUserEmail).toLowerCase())
        ) {
          return true;
        }

        return false;
      }

      return true; // Default fallback
    });

    resources = resources.map((resource) =>
      applyMasking(resource, "resource", {
        viewerUserId: currentUser?.id,
        viewerIsAdmin: isUserAdmin,
        users: users,
      })
    );

    // Enrich each resource with interactions
    resources = resources.map((resource) =>
      enrichWithInteractions(resource, "resource")
    );

    res.json(resources);
  } catch (error) {
    console.error("Error fetching resources:", error);
    res.status(500).json({ error: "Failed to fetch resources" });
  }
});

// Get single resource by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Check visibility permissions
    let requesterEmail = null;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader) {
        const token = authHeader.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, secretKey);
          requesterEmail = decoded?.email || null;
        }
      }
    } catch (_) {}

    // Gate private/hidden detail strictly by resource.visibility
    if (resource.visibility === "private" || resource.visibility === "hidden") {
      try {
        const authHeader = req.headers["authorization"];
        if (!authHeader)
          return res.status(404).json({ error: "Resource not found" });
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, secretKey);
        const email = decoded?.email || null;
        let isUserAdmin = false;
        try {
          const usersRaw = await fs.promises.readFile(usersFilePath, "utf8");
          const users = usersRaw ? JSON.parse(usersRaw) : [];
          const u = users.find((x) => x.email === email);
          isUserAdmin = (u?.role || "").toLowerCase() === "admin";
        } catch (_) {}
        // Allow if admin, or resource creator, or ACL.view contains viewer
        const aclView = Array.isArray(resource?.acl?.view)
          ? resource.acl.view.map((e) => String(e).toLowerCase())
          : [];
        const allowed =
          isUserAdmin ||
          (resource.creatorEmail && resource.creatorEmail === email) ||
          (email && aclView.includes(String(email).toLowerCase()));
        if (!allowed)
          return res.status(404).json({ error: "Resource not found" });
      } catch (_) {
        return res.status(404).json({ error: "Resource not found" });
      }
    }

    // Migration: fix document paths if needed
    let needsUpdate = false;
    if (resource.documents && Array.isArray(resource.documents)) {
      resource.documents = resource.documents.map((doc) => {
        if (
          doc.file &&
          !doc.file.startsWith("/uploads/") &&
          !doc.file.startsWith("http")
        ) {
          // Old format - convert to new format
          needsUpdate = true;
          return {
            ...doc,
            file: `/uploads/resources/${id}/${doc.file}`,
          };
        }
        return doc;
      });
    }

    // Save updated resource if migration was needed
    if (needsUpdate) {
      resources[resourceIndex] = resource;
      await fs.promises.writeFile(
        resourcesFilePath,
        JSON.stringify(resources, null, 2)
      );
    }

    // Apply masking for roles
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");

    let viewerUserId = null;
    let isUserAdmin = false;
    try {
      const authHeader = req.headers["authorization"];
      if (authHeader) {
        const token = authHeader.split(" ")[1];
        if (token) {
          const decoded = jwt.verify(token, secretKey);
          const viewerEmail = decoded?.email;
          const viewerUser = users.find((u) => u.email === viewerEmail);
          viewerUserId = viewerUser?.id;
          isUserAdmin = (viewerUser?.role || "").toLowerCase() === "admin";
        }
      }
    } catch (_) {}

    const maskedResource = applyMasking(resource, "resource", {
      viewerUserId: viewerUserId,
      viewerIsAdmin: isUserAdmin,
      users: users,
    });

    // Enrich with interactions (likes, comments)
    const enrichedResource = enrichWithInteractions(maskedResource, "resource");

    res.json(enrichedResource);
  } catch (error) {
    console.error("Error fetching resource:", error);
    res.status(500).json({ error: "Failed to fetch resource" });
  }
});

// Update resource
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    // Update resource with new data
    resources[resourceIndex] = {
      ...resources[resourceIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    // Save updated resources
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    // Return updated resource with interactions
    const enrichedResource = enrichWithInteractions(
      resources[resourceIndex],
      "resource"
    );
    res.json(enrichedResource);
  } catch (error) {
    console.error("Error updating resource:", error);
    res.status(500).json({ error: "Failed to update resource" });
  }
});

// Get all resources (public)
publicResourcesRouter.get("/", async (req, res) => {
  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");

    // Filter out private and hidden resources for public view
    resources = resources.filter((resource) => {
      const visibility = resource.visibility || "public";
      return visibility === "public";
    });

    // Apply masking (no current user for public)
    resources = resources.map((resource) =>
      applyMasking(resource, "resource", { publicView: true, users: users })
    );

    // Enrich each resource with interactions
    resources = resources.map((resource) =>
      enrichWithInteractions(resource, "resource")
    );

    res.json(resources);
  } catch (error) {
    console.error("Error fetching public resources:", error);
    res.status(500).json({ error: "Failed to fetch resources" });
  }
});

// Update resource
router.put("/:id", authenticateToken, requireresourceEditPermission, async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    // Update resource
    resources[resourceIndex] = { ...resources[resourceIndex], ...updates };
    resources[resourceIndex].updatedAt = new Date().toISOString();

    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    // Analyze changes and create smart posts
    try {
      const changes = analyzeEntityChanges(
        oldResource,
        resources[resourceIndex],
        "resource"
      );
      const userId = req.user?.id || resources[resourceIndex].creatorId;

      for (const change of changes) {
        await createSmartActivityPost(
          userId,
          "resource",
          id,
          change.type,
          change.data,
          resources[resourceIndex]
        );
      }
    } catch (postError) {
      console.error("Failed to create smart activity posts:", postError);
      // Don't fail the update if posting fails
    }

    res.json(resources[resourceIndex]);
  } catch (error) {
    console.error("Error updating resource:", error);
    res.status(500).json({ error: "Failed to update resource" });
  }
});

// Delete resource
router.delete("/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const requester = req.user || {};

  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Check permissions: Admin or resource creator/provider
    const isResourceAdmin = isAdmin(requester);
    const isCreator = resource.creatorEmail === requester.email;

    // Check if user is provider from users array
    const providerUser = (resource.users || []).find(
      (u) => u.role === "provider"
    );
    const isProvider = providerUser && providerUser.userId === requester.id;

    if (!isResourceAdmin && !isCreator && !isProvider) {
      return res.status(403).json({
        error:
          "Permission denied. Only admin, creator, or provider can delete this resource.",
      });
    }

    // Delete associated files if they exist
    try {
      const resourceDir = path.join(UPLOADS_DIR, "resources", id);
      await fs.promises.rm(resourceDir, { recursive: true, force: true });
    } catch (fileError) {
      console.warn("Could not delete resource files:", fileError.message);
    }

    resources.splice(resourceIndex, 1);
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    // Purge related inbox items
    try {
      deleteInboxItemsByItemId(id, "resource");
    } catch (ie) {
      console.warn("[inbox][purge on resource delete] failed", ie);
    }

    res.json({
      message: "Resource deleted successfully",
      deletedBy: requester.email,
      deletedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error deleting resource:", error);
    res.status(500).json({ error: "Failed to delete resource" });
  }
});

// Admin force delete - can delete any resource
router.delete("/admin/:id/force", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const requester = req.user || {};

  try {
    // Check admin permission
    if (!isAdmin(requester)) {
      return res.status(403).json({ error: "Admin access required" });
    }

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Delete associated files
    try {
      const resourceDir = path.join(UPLOADS_DIR, "resources", id);
      await fs.promises.rm(resourceDir, { recursive: true, force: true });
    } catch (fileError) {
      console.warn("Could not delete resource files:", fileError.message);
    }

    // Remove resource from array
    resources.splice(resourceIndex, 1);
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({
      message: "Resource forcefully deleted by admin",
      resourceId: id,
      resourceTitle: resource.title || resource.name,
      deletedBy: requester.email,
      deletedAt: new Date().toISOString(),
      adminAction: true,
    });
  } catch (error) {
    console.error("Error in admin force delete:", error);
    res.status(500).json({ error: "Failed to delete resource" });
  }
});

// Upload documents to a resource
const resourceDocsStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const resourceId = req.params.id;
    const resourceDir = path.join(UPLOADS_DIR, "resources", resourceId);
    fs.mkdirSync(resourceDir, { recursive: true });
    cb(null, resourceDir);
  },
  filename: (req, file, cb) => {
    const fileName = `${Date.now()}_${file.originalname}`;
    cb(null, fileName);
  },
});

const resourceDocsUpload = multer({ storage: resourceDocsStorage });

router.post(
  "/:id/documents",
  authenticateToken,
  resourceDocsUpload.array("files"),
  async (req, res) => {
    const { id } = req.params;
    const files = req.files;
    const titles = req.body.titles;

    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No files provided" });
    }

    try {
      await ensureResourcesFile();
      const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
      const resources = JSON.parse(resourcesData);

      const resourceIndex = resources.findIndex((s) => s.id === id);
      if (resourceIndex === -1) {
        return res.status(404).json({ error: "Resource not found" });
      }

      const resource = resources[resourceIndex];
      if (!resource.documents) {
        resource.documents = [];
      }

      const titlesArray = Array.isArray(titles) ? titles : [titles];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const title = titlesArray[i] || file.originalname;

        resource.documents.push({
          file: `/uploads/resources/${id}/${file.filename}`,
          title: title,
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
        });
      }

      resources[resourceIndex] = resource;
      await fs.promises.writeFile(
        resourcesFilePath,
        JSON.stringify(resources, null, 2)
      );

      res.json({
        resource,
        documents: resource.documents,
        message: "Documents uploaded successfully",
      });
    } catch (error) {
      console.error("Error uploading resource documents:", error);
      res.status(500).json({ error: "Failed to upload documents" });
    }
  }
);

// Delete a document from a resource
router.delete("/:id/documents/:docId", authenticateToken, async (req, res) => {
  const { id, docId } = req.params;

  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    const resources = JSON.parse(resourcesData);

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];
    if (!resource.documents) {
      resource.documents = [];
    }

    const docIndex = resource.documents.findIndex((doc) => {
      // docId could be either full path or just filename
      return (
        doc.file === docId ||
        doc.file.endsWith(`/${docId}`) ||
        doc.file === `/uploads/resources/${id}/${docId}`
      );
    });
    if (docIndex === -1) {
      return res.status(404).json({ error: "Document not found" });
    }

    const document = resource.documents[docIndex];
    // Extract filename from path
    const filename = document.file.split("/").pop();

    // Delete the file from filesystem
    const resourceDir = path.join(UPLOADS_DIR, "resources", id);
    const filePath = path.join(resourceDir, filename);

    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      console.warn("File not found on filesystem:", filePath);
    }

    // Remove from array
    resource.documents.splice(docIndex, 1);
    resources[resourceIndex] = resource;

    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({
      resource,
      documents: resource.documents,
      message: "Document deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting resource document:", error);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

// Add user to resource
router.post("/:id/users", async (req, res) => {
  try {
    const { id: resourceId } = req.params;
    const { userId, role } = req.body;

    if (!userId || !role) {
      return res.status(400).json({ error: "userId and role are required" });
    }

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === resourceId);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    // Initialize users array if it doesn't exist
    if (!resources[resourceIndex].users) {
      resources[resourceIndex].users = [];
    }

    // Check if user already exists
    const existingUser = resources[resourceIndex].users.find(
      (u) => u.userId === userId
    );
    if (existingUser) {
      return res.status(400).json({ error: "User already exists in resource" });
    }

    // Get user details
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const userDetails = users.find((u) => u.id === userId);

    if (!userDetails) {
      return res.status(404).json({ error: "User not found" });
    }

    // Add user to resource
    const newResourceUser = {
      userId,
      role: role.trim(),
      username: userDetails.name || userDetails.username,
      email: userDetails.email,
      addedAt: new Date().toISOString(),
    };

    resources[resourceIndex].users.push(newResourceUser);

    // Save updated resources
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({
      message: "User added successfully",
      user: newResourceUser,
    });
  } catch (error) {
    console.error("Error adding user to resource:", error);
    res.status(500).json({ error: "Failed to add user" });
  }
});

// Remove user from resource
router.delete("/:id/users/:userId", async (req, res) => {
  try {
    const { id: resourceId, userId } = req.params;

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === resourceId);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    // Remove user from resource
    if (resources[resourceIndex].users) {
      resources[resourceIndex].users = resources[resourceIndex].users.filter(
        (u) => u.userId !== userId
      );
    }

    // Save updated resources
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({ message: "User removed successfully" });
  } catch (error) {
    console.error("Error removing user from resource:", error);
    res.status(500).json({ error: "Failed to remove user" });
  }
});

// Get resource album
router.get("/:id/album", async (req, res) => {
  try {
    const resourceId = req.params.id;
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    const resources = JSON.parse(resourcesData || "[]");

    const resource = resources.find((s) => s.id === resourceId);
    if (!resource) {
      return res.status(404).json({ error: "Resource not found" });
    }

    res.json(resource.images || []);
  } catch (error) {
    console.error("Error getting resource album:", error);
    res.status(500).json({ error: "Failed to get album" });
  }
});

// Delete resource image
router.delete("/:id/images/:imageFile", async (req, res) => {
  try {
    const { id: resourceId, imageFile } = req.params;
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === resourceId);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    // Remove image from resource.images array
    if (resources[resourceIndex].images) {
      resources[resourceIndex].images = resources[resourceIndex].images.filter(
        (img) => !img.includes(imageFile)
      );
    }

    // Delete physical file
    const imagePath = path.join(UPLOADS_DIR, "resources", resourceId, imageFile);
    try {
      await fs.promises.unlink(imagePath);
    } catch (err) {
      console.error("Failed to delete image file:", err);
      // Continue even if file deletion fails
    }

    // Save updated resources
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({ message: "Image deleted successfully" });
  } catch (error) {
    console.error("Error deleting resource image:", error);
    res.status(500).json({ error: "Failed to delete image" });
  }
});

// Add user to resource
router.post("/:id/users", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { userId, role } = req.body;
  const requester = req.user || {};

  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Check permissions: Admin or resource creator
    const isResourceAdmin = isAdmin(requester);
    const isCreator = resource.creatorEmail === requester.email;

    if (!isResourceAdmin && !isCreator) {
      return res.status(403).json({
        error: "Permission denied. Only admin or creator can manage users.",
      });
    }

    // Get user info
    const usersData = await fs.promises.readFile(usersFilePath, "utf8");
    const users = JSON.parse(usersData || "[]");
    const targetUser = users.find((u) => u.id === userId);

    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    // Initialize users array if not exists
    if (!resource.users) resource.users = [];

    // If role is provider, ensure only one provider exists
    if (role === "provider") {
      // Remove existing provider
      resource.users = resource.users.filter((u) => u.role !== "provider");
    } else {
      // Check if user already exists with different role
      resource.users = resource.users.filter((u) => u.userId !== userId);
    }

    // Add user
    const newUser = {
      userId: targetUser.id,
      role: role,
      username: targetUser.username || targetUser.name || targetUser.email,
      email: targetUser.email,
      addedAt: new Date().toISOString(),
    };

    // Provider always goes first
    if (role === "provider") {
      resource.users.unshift(newUser);
    } else {
      resource.users.push(newUser);
    }

    // Save changes
    resources[resourceIndex] = resource;
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({ message: "User added successfully", user: newUser });
  } catch (error) {
    console.error("Error adding user to resource:", error);
    res.status(500).json({ error: "Failed to add user" });
  }
});

// Remove user from resource
router.delete("/:id/users/:userId", authenticateToken, async (req, res) => {
  const { id, userId } = req.params;
  const requester = req.user || {};

  try {
    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Check permissions: Admin or resource creator
    const isResourceAdmin = isAdmin(requester);
    const isCreator = resource.creatorEmail === requester.email;

    if (!isResourceAdmin && !isCreator) {
      return res.status(403).json({
        error: "Permission denied. Only admin or creator can manage users.",
      });
    }

    // Initialize users array if not exists
    if (!resource.users) resource.users = [];

    // Find user to remove
    const userToRemove = resource.users.find((u) => u.userId === userId);
    if (!userToRemove) {
      return res.status(404).json({ error: "User not found in resource" });
    }

    // Prevent removal of provider role
    if (userToRemove.role === "provider") {
      return res.status(400).json({
        error:
          "Cannot remove provider role. Assign provider role to another user first.",
      });
    }

    // Remove user
    resource.users = resource.users.filter((u) => u.userId !== userId);

    // Save changes
    resources[resourceIndex] = resource;
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({ message: "User removed successfully" });
  } catch (error) {
    console.error("Error removing user from resource:", error);
    res.status(500).json({ error: "Failed to remove user" });
  }
});

// Update resource visibility
router.patch("/:id/visibility", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { visibility } = req.body;

    // Validate visibility value
    const validVisibilities = ["public", "private", "hidden"];
    if (!validVisibilities.includes(visibility)) {
      return res.status(400).json({
        error: "Invalid visibility. Must be one of: public, private, hidden",
      });
    }

    await ensureResourcesFile();
    const resourcesData = await fs.promises.readFile(resourcesFilePath, "utf8");
    let resources = JSON.parse(resourcesData || "[]");

    const resourceIndex = resources.findIndex((s) => s.id === id);
    if (resourceIndex === -1) {
      return res.status(404).json({ error: "Resource not found" });
    }

    const resource = resources[resourceIndex];

    // Check permissions - only resource creator or admin can change visibility
    const token = req.headers["authorization"]?.split(" ")[1];
    let currentUserEmail = null;
    let isUserAdmin = false;

    if (token) {
      try {
        const decoded = jwt.verify(token, secretKey);
        currentUserEmail = decoded.email;

        const usersData = await fs.promises.readFile(usersFilePath, "utf8");
        const users = JSON.parse(usersData || "[]");
        const currentUser = users.find((u) => u.email === currentUserEmail);
        isUserAdmin = (currentUser?.role || "").toLowerCase() === "admin";
      } catch (_) {}
    }

    const canModify =
      isUserAdmin ||
      (resource.creatorEmail && resource.creatorEmail === currentUserEmail);

    if (!canModify) {
      return res.status(403).json({ error: "Permission denied" });
    }

    // Update visibility
    resource.visibility = visibility;
    resource.updatedAt = new Date().toISOString();

    resources[resourceIndex] = resource;
    await fs.promises.writeFile(
      resourcesFilePath,
      JSON.stringify(resources, null, 2)
    );

    res.json({
      message: "Visibility updated successfully",
      visibility: resource.visibility,
    });
  } catch (error) {
    console.error("Error updating resource visibility:", error);
    res.status(500).json({ error: "Failed to update visibility" });
  }
});

export default router;
