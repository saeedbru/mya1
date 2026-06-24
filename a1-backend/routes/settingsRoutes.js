import express from "express";
import authenticateToken from "../middleware/authenticate.js";
import { getMaskingSettings, setMaskingSettings } from "../utils/settings.js";

const router = express.Router();

// Read masking settings (Admin only)
router.get("/masking", authenticateToken, async (req, res) => {
  try {
    const requester = req.user || {};
    if (!requester.role || requester.role.toLowerCase() !== "admin") {
      return res.status(403).json({ error: "forbidden_not_admin" });
    }
    const masking = getMaskingSettings();
    res.json({ masking });
  } catch (e) {
    console.error("GET /settings/masking error", e);
    res.status(500).json({ error: "internal_error" });
  }
});

// Update masking settings (any authenticated user or admin)
router.patch("/masking", authenticateToken, async (req, res) => {
  try {
    const patch = req.body?.masking || req.body || {};
    const next = setMaskingSettings(patch);
    res.json({ success: true, masking: next });
  } catch (e) {
    console.error("PATCH /settings/masking error", e);
    res.status(500).json({ error: "internal_error" });
  }
});

export default router;
