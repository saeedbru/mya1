// Usage: node scripts/print-inbox.mjs <email>
import fetch from "node-fetch";
import jwt from "jsonwebtoken";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/print-inbox.mjs <email>");
  process.exit(1);
}

const secretKey = "your_secret_key";
const token = jwt.sign({ email, role: "user" }, secretKey, {
  expiresIn: "20m",
});

try {
  const r = await fetch("http://45.84.156.240:5000/inbox", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await r.json();
  console.log("items:", data.length);
  const byType = data.reduce((m, it) => {
    m[it.type] = (m[it.type] || 0) + 1;
    return m;
  }, {});
  console.log("by type:", byType);
  const activities = data.filter((it) => it.type === "activity");
  console.log("activity items count:", activities.length);
  console.log(
    activities.map((a) => ({
      id: a.id,
      itemId: a.itemId,
      createdAt: a.createdAt,
      role: a.role,
      contentName: a.contentName,
    }))
  );
} catch (e) {
  console.error(e);
  process.exit(2);
}
