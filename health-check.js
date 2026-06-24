#!/usr/bin/env node

/**
 * Production Health Check Script
 * Tests both frontend and backend connectivity and core API endpoints
 */

const { execSync } = require("child_process");
const http = require("http");
const https = require("https");

// Configuration
const SERVER_IP = process.env.SERVER_IP || "45.84.156.110";
const FRONTEND_PORT = 3000;
const BACKEND_PORT = 5000;

const FRONTEND_URL = `http://${SERVER_IP}:${FRONTEND_PORT}`;
const BACKEND_URL = `http://${SERVER_IP}:${BACKEND_PORT}`;

// Colors for output
const colors = {
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  reset: "\x1b[0m",
};

// Helper to make HTTP requests
function makeRequest(url, timeout = 10000) {
  return new Promise((resolve, reject) => {
    const request = (url.startsWith("https") ? https : http).get(url, {
      timeout,
      headers: {
        "User-Agent": "A1-Health-Check/1.0",
      },
    });

    request.on("response", (res) => {
      resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        url,
      });
    });

    request.on("error", (err) => {
      reject({
        error: err.message,
        url,
      });
    });

    request.on("timeout", () => {
      request.destroy();
      reject({
        error: "Request timeout",
        url,
      });
    });
  });
}

async function checkEndpoint(name, url, expectedStatus = 200) {
  try {
    log("blue", `???? Checking ${name}: ${url}`);
    const result = await makeRequest(url);

    if (result.statusCode === expectedStatus) {
      log("green", `??? ${name}: OK (${result.statusCode})`);
      return true;
    } else {
      log("yellow", `??????  ${name}: Unexpected status ${result.statusCode}`);
      return false;
    }
  } catch (err) {
    log("red", `??? ${name}: ${err.error || err.message}`);
    return false;
  }
}

async function checkProcesses() {
  log("blue", "\n???? Checking running processes...");

  try {
    // Check if Node.js processes are running on expected ports
    const netstat = execSync("netstat -tlnp 2>/dev/null || netstat -tln", {
      encoding: "utf8",
      timeout: 5000,
    });

    const frontendRunning = netstat.includes(`:${FRONTEND_PORT} `);
    const backendRunning = netstat.includes(`:${BACKEND_PORT} `);

    if (frontendRunning) {
      log("green", `??? Frontend process detected on port ${FRONTEND_PORT}`);
    } else {
      log("red", `??? No process found on frontend port ${FRONTEND_PORT}`);
    }

    if (backendRunning) {
      log("green", `??? Backend process detected on port ${BACKEND_PORT}`);
    } else {
      log("red", `??? No process found on backend port ${BACKEND_PORT}`);
    }

    return { frontendRunning, backendRunning };
  } catch (err) {
    log("yellow", `??????  Could not check processes: ${err.message}`);
    return { frontendRunning: false, backendRunning: false };
  }
}

async function runHealthCheck() {
  log("blue", "???? A1 Production Health Check");
  log("blue", "================================");
  log("blue", `Server IP: ${SERVER_IP}`);
  log("blue", `Frontend URL: ${FRONTEND_URL}`);
  log("blue", `Backend URL: ${BACKEND_URL}`);

  const results = {
    processes: await checkProcesses(),
    endpoints: {},
  };

  // Test core endpoints
  const endpoints = [
    ["Frontend Root", FRONTEND_URL, 200],
    ["Backend Health", `${BACKEND_URL}/health`, 200],
    ["Backend Public Projects", `${BACKEND_URL}/public/projects`, 200],
    ["Backend Public Users", `${BACKEND_URL}/public/users`, 200],
    ["Backend Public Materials", `${BACKEND_URL}/public/materials`, 200],
    ["Backend Public Activities", `${BACKEND_URL}/public/activitys`, 200],
    ["Backend Public Services", `${BACKEND_URL}/public/services`, 200],
    ["Backend Public Tools", `${BACKEND_URL}/public/tools`, 200],
    ["Backend Slideshow", `${BACKEND_URL}/slideshow`, 200],
  ];

  log("blue", "\n???? Testing endpoints...");

  for (const [name, url, expectedStatus] of endpoints) {
    results.endpoints[name] = await checkEndpoint(name, url, expectedStatus);
    // Small delay between requests
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  // Summary
  log("blue", "\n???? Health Check Summary");
  log("blue", "========================");

  const allEndpointsOk = Object.values(results.endpoints).every(Boolean);
  const processesOk =
    results.processes.frontendRunning && results.processes.backendRunning;

  if (allEndpointsOk && processesOk) {
    log("green", "???? All systems operational!");
    process.exit(0);
  } else {
    log("red", "??????  Some issues detected:");

    if (!results.processes.frontendRunning) {
      log("red", "  - Frontend process not running");
    }

    if (!results.processes.backendRunning) {
      log("red", "  - Backend process not running");
    }

    Object.entries(results.endpoints).forEach(([name, ok]) => {
      if (!ok) {
        log("red", `  - ${name} endpoint failed`);
      }
    });

    log("yellow", "\n???? Troubleshooting tips:");
    log(
      "yellow",
      "  - Check if backend server is running: node a1-backend/server.js"
    );
    log(
      "yellow",
      "  - Check if frontend is built and served: npm run build && node serve-build.js"
    );
    log("yellow", "  - Verify environment variables are set correctly");
    log("yellow", "  - Check server logs for errors");

    process.exit(1);
  }
}

// Handle script termination
process.on("SIGINT", () => {
  log("yellow", "\n??????  Health check interrupted");
  process.exit(130);
});

process.on("SIGTERM", () => {
  log("yellow", "\n??????  Health check terminated");
  process.exit(143);
});

// Run the health check
runHealthCheck().catch((err) => {
  log("red", "???? Health check failed:", err.message);
  process.exit(1);
});
