#!/usr/bin/env node

// Server Build Script for VPS - Node.js version

const { execSync } = require("child_process");
const fs = require("fs");
const os = require("os");

// Check if we're on Linux/Unix
const isLinux = os.platform() !== "win32";

// Clean previous build
if (fs.existsSync("build")) {
  fs.rmSync("build", { recursive: true, force: true });
}

// Server-specific optimizations
const serverEnv = {
  ...process.env,
  NODE_OPTIONS: "--max-old-space-size=4096 --no-deprecation",
  NODE_ENV: "production",
  REACT_APP_API_URL: "http://45.84.156.110:5000",
  GENERATE_SOURCEMAP: "false",
  DISABLE_ESLINT_PLUGIN: "true",
  TSC_COMPILE_ON_ERROR: "true",
  CI: "false",
  FAST_REFRESH: "false",
};
const startTime = Date.now();

try {
  // Use different commands based on platform
  const buildCommand = isLinux ? "npm run build" : "npx react-scripts build";

  execSync(buildCommand, {
    stdio: "inherit",
    env: serverEnv,
    timeout: 600000, // 10 minutes timeout
  });

  const buildTime = Math.round((Date.now() - startTime) / 1000);

  // Show build info
  if (fs.existsSync("build")) {
    const stats = fs.statSync("build");

    // Try to get build size (works on both platforms)
    try {
      const buildFiles = fs.readdirSync("build", { recursive: true });
    } catch (e) {
    }
  }

} catch (error) {
  console.error("??? Build failed:");
  console.error(error.message);
  process.exit(1);
}
