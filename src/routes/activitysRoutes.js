import { wrapApiResponse } from '../utils/apiResponseWrapper.js'; // Import the wrapper

// Authenticated list with masking
router.get("/", authenticateToken, (req, res) => {
  fs.readFile(activitysFilePath, "utf8", async (err, data) => {
    if (err) return res.status(500).json({ message: "Error reading activities file" });
    try {
      const raw = data ? JSON.parse(data) : [];
      // resolve current userId for viewer mask
      let currentUserId = null;
      try {
        const usersRaw = fs.readFileSync(usersFilePath, "utf8");
        const users = usersRaw ? JSON.parse(usersRaw) : [];
        const u = users.find((x) => x.email === req.user?.email);
        currentUserId = u?.id || null;
      } catch (_) {}
      
      const acts = raw
        .map((a) => ensureSchedule(a))
        .map((a) => applyMasking(a, "activity", { viewerUserId: currentUserId }));

      const response = wrapApiResponse(acts); // Wrap response here
      return res.json(response);
    } catch (e) {
      return res.status(500).json({ message: "Error processing activities data" });
    }
  });
});

// Public list (no auth) with masking
publicActivitysRouter.get("/", (req, res) => {
  fs.readFile(activitysFilePath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ message: "Error reading activities file" });
    try {
      const raw = data ? JSON.parse(data) : [];
      const acts = raw
        .map((a) => ensureSchedule(a))
        .map((a) => applyMasking(a, "activity", { publicView: true }));

      const response = wrapApiResponse(acts); // Wrap response here
      return res.json(response);
    } catch (e) {
      return res.status(500).json({ message: "Error processing activities data" });
    }
  });
});

// Public get single activity by ID (no auth) with masking
publicActivitysRouter.get("/:id", (req, res) => {
  fs.readFile(activitysFilePath, "utf8", (err, data) => {
    if (err) return res.status(500).json({ message: "Error reading activities file" });
    
    try {
      const raw = data ? JSON.parse(data) : [];
      const activity = raw.find((a) => a.id === req.params.id);
      if (!activity) {
        return res.status(404).json({ message: "Activity not found" });
      }

      const processedActivity = applyMasking(
        ensureSchedule(activity),
        "activity",
        { publicView: true }
      );

      const response = wrapApiResponse([processedActivity]); // Wrap the single activity in an array
      return res.json(response);
    } catch (e) {
      return res.status(500).json({ message: "Error processing activity data" });
    }
  });
});