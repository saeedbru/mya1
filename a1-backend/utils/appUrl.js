export function getAppUrl() {
  try {
    const raw = process.env.FRONTEND_URL || "http://localhost:3000";
    const parts = String(raw)
      .split(",")
      .map((s) => String(s || "").trim())
      .filter(Boolean);

    if (parts.length === 0) return "http://localhost:3000";

    const scored = parts.map((u) => {
      let score = 0;
      try {
        const url = new URL(u);
        const host = url.hostname || "";
        const isHttps = url.protocol === "https:";
        const isLocalhost = host === "localhost" || host === "127.0.0.1";
        const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
        const port = url.port || "";

        if (isHttps) score += 100;
        if (!isIp && !isLocalhost) score += 80; // prefer domain
        if (isLocalhost) score -= 100;
        if (port === "3000") score -= 20; // de-prioritize dev port
      } catch {
        // If not a valid URL, put at the end
        score -= 200;
      }
      return { url: u, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].url;
  } catch {
    return "http://localhost:3000";
  }
}
