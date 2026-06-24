#!/usr/bin/env node


const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

// Clean previous build
if (fs.existsSync("build")) {
  fs.rmSync("build", { recursive: true, force: true });
}

// Set environment variables for faster build
process.env.NODE_OPTIONS = "--max-old-space-size=4096 --no-deprecation";
process.env.GENERATE_SOURCEMAP = "false";
process.env.DISABLE_ESLINT_PLUGIN = "true";
process.env.TSC_COMPILE_ON_ERROR = "true";

const startTime = Date.now();

try {
  execSync("npx react-scripts build", {
    stdio: "inherit",
    env: { ...process.env },
  });

  const buildTime = Math.round((Date.now() - startTime) / 1000);
} catch (error) {
  console.error("??? Build failed:", error.message);
  process.exit(1);
}
