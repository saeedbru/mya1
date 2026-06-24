// Usage: node scripts/seed-activity-assignment.mjs <activityId> <assigneeEmail> <role>
import fetch from "node-fetch";
import jwt from "jsonwebtoken";

const [, , activityId, assigneeEmail, roleArg] = process.argv;
if (!activityId || !assigneeEmail) {
  console.error(
    "Usage: node scripts/seed-activity-assignment.mjs <activityId> <assigneeEmail> <role>"
  );
  process.exit(1);
}
const role = roleArg || "Client";

// This secret must match the backend's secretKey
const secretKey = "your_secret_key";

// Admin/owner email for auth; must be allowed to edit the activity
const assigner = { email: "behrad.bru.far@gmail.com", role: "Admin" };
const token = jwt.sign(assigner, secretKey, { expiresIn: "30m" });

async function run() {
  try {
    // Build body; we provide targetEmail directly
    const body = {
      role,
      status: "public",
      targetEmail: assigneeEmail,
    };
    const res = await fetch(
      `http://45.84.156.240:5000/activitys/${activityId}/assignments`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      }
    );
    const text = await res.text();
    console.log("PUT /assignments status:", res.status);
    console.log(text);
  } catch (e) {
    console.error("seed-activity-assignment failed:", e);
    process.exit(2);
  }
}

run();
