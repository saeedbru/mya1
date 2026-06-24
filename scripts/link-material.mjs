// Usage: node scripts/link-material.mjs <materialId> <activityId> [email] [password]
// Example: node scripts/link-material.mjs 05ee16d8-8b02-4278-9d97-5c619d48a3ca 0b0c290e-cfc2-4386-ad88-0984ef7435f2 behrad.bru.far@gmail.com 1234

const [, , materialId, activityId, emailArg, passwordArg] = process.argv;
if (!materialId || !activityId) {
  console.error(
    "Usage: node scripts/link-material.mjs <materialId> <activityId> [email] [password]"
  );
  process.exit(1);
}
const base = process.env.A1_BASE_URL || "http://localhost:5000";
const email = emailArg || process.env.A1_EMAIL || "behrad.bru.far@gmail.com";
const password = passwordArg || process.env.A1_PASSWORD || "1234";

async function main() {
  // login
  const loginRes = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!loginRes.ok) {
    const text = await loginRes.text();
    console.error("Login failed:", loginRes.status, text);
    process.exit(2);
  }
  const login = await loginRes.json();
  const token = login.token;
  if (!token) {
    console.error("Login token missing in response");
    process.exit(3);
  }

  // PUT merge ActivityID
  const putRes = await fetch(`${base}/materials/${materialId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ActivityID: activityId }),
  });
  if (!putRes.ok) {
    const text = await putRes.text();
    console.error("PUT failed:", putRes.status, text);
    process.exit(4);
  }
  const putJson = await putRes.json();

  // GET material to verify
  const getRes = await fetch(`${base}/materials/${materialId}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!getRes.ok) {
    const text = await getRes.text();
    console.error("GET failed:", getRes.status, text);
    process.exit(5);
  }
  const material = await getRes.json();
  console.log(
    JSON.stringify(
      {
        success: true,
        updatedMaterialId: materialId,
        activityId,
        activityIDs: material.ActivityID,
        updatedAt: material.updatedAt,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error("Script error:", e);
  process.exit(10);
});
