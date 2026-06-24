#!/usr/bin/env node

// Smart Build Script - Auto-detects environment
console.log("🚀 Smart Build Script Starting...");

const { execSync } = require("child_process");
const fs = require("fs");
const os = require("os");

// Auto-detect environment based on various factors
function detectEnvironment() {
  // Check environment variables first
  if (process.env.NODE_ENV) {
    console.log(`📋 NODE_ENV detected: ${process.env.NODE_ENV}`);
    return process.env.NODE_ENV;
  }

  // Check if we're on a server (common server indicators)
  const serverIndicators = [
    process.env.SERVER_NAME,
    process.env.HOSTNAME?.includes("vps"),
    process.env.PWD?.includes("/root"),
    process.env.PWD?.includes("/home"),
    os.hostname().includes("vps"),
    os.hostname().includes("server"),
    // Add your VPS hostname pattern here
    os.hostname().includes("debian") || os.hostname().includes("ubuntu"),
  ];

  const isServer = serverIndicators.some((indicator) => indicator);

  // Check for specific files that indicate production
  const productionFiles = [
    ".env.production",
    "production.config.js",
    "/etc/nginx/nginx.conf", // Common on production servers
  ];

  const hasProductionFiles = productionFiles.some((file) =>
    fs.existsSync(file)
  );

  // Platform check
  const isLinux = os.platform() === "linux";

  console.log(`🔍 Environment Detection:`);
  console.log(`   Platform: ${os.platform()}`);
  console.log(`   Hostname: ${os.hostname()}`);
  console.log(`   Server indicators: ${isServer ? "Yes" : "No"}`);
  console.log(`   Production files: ${hasProductionFiles ? "Yes" : "No"}`);
  console.log(`   Is Linux: ${isLinux ? "Yes" : "No"}`);

  // Decision logic
  if (isServer || (isLinux && hasProductionFiles)) {
    console.log("🎯 Detected: PRODUCTION environment");
    return "production";
  } else {
    console.log("🎯 Detected: DEVELOPMENT environment");
    return "development";
  }
}

// Set build environment
const environment = detectEnvironment();
const isProduction = environment === "production";

// Clean previous build
console.log("🧹 Cleaning previous build...");
if (fs.existsSync("build")) {
  fs.rmSync("build", { recursive: true, force: true });
}

// Environment-specific configurations
const baseEnv = {
  ...process.env,
  NODE_OPTIONS: "--max-old-space-size=4096 --no-deprecation",
  NODE_ENV: environment,
  GENERATE_SOURCEMAP: "false",
  DISABLE_ESLINT_PLUGIN: "true",
  TSC_COMPILE_ON_ERROR: "true",
  CI: "false",
  FAST_REFRESH: "false",
};

let buildEnv;

if (isProduction) {
  // Production environment
  buildEnv = {
    ...baseEnv,
    REACT_APP_API_URL: "http://45.84.156.110:5000",
    REACT_APP_ENV: "production",
    REACT_APP_DEBUG: "false",
  };
} else {
  // Development environment
  buildEnv = {
    ...baseEnv,
    REACT_APP_API_URL: "http://localhost:5000",
    REACT_APP_ENV: "development",
    REACT_APP_DEBUG: "true",
  };
}

console.log("📋 Build Configuration:");
console.log(`   Environment: ${environment.toUpperCase()}`);
console.log(`   API URL: ${buildEnv.REACT_APP_API_URL}`);
console.log(`   Debug: ${buildEnv.REACT_APP_DEBUG}`);
console.log(`   Source Maps: ${buildEnv.GENERATE_SOURCEMAP}`);

const startTime = Date.now();

try {
  console.log("⚡ Starting build process...");
  console.log(
    `💾 Available memory: ${Math.round(os.totalmem() / 1024 / 1024 / 1024)}GB`
  );
  console.log(`🔧 Node version: ${process.version}`);

  // Use react-scripts build
  execSync("npx react-scripts build", {
    stdio: "inherit",
    env: buildEnv,
    timeout: 600000, // 10 minutes timeout
  });

  const buildTime = Math.round((Date.now() - startTime) / 1000);
  console.log(`✅ Build completed successfully in ${buildTime} seconds!`);

  // Verify build
  if (fs.existsSync("build")) {
    console.log("📦 Build verification:");

    // Check if index.html exists and contains the API URL
    const indexPath = "build/index.html";
    if (fs.existsSync(indexPath)) {
      const indexContent = fs.readFileSync(indexPath, "utf8");
      console.log("   ✅ index.html created");

      // This won't show the actual API URL since it's bundled, but confirms build
      console.log(`   📍 Built for: ${environment.toUpperCase()}`);
    }

    // Show build directory stats
    try {
      const buildFiles = fs.readdirSync("build", { recursive: true });
      console.log(`   📊 Total files: ${buildFiles.length}`);
    } catch (e) {
      console.log("   📊 Build directory ready");
    }
  }

  console.log("🎉 Build ready for deployment!");

  if (isProduction) {
    console.log("\n🚀 Production Deployment Tips:");
    console.log("   • Upload build/ folder to your web server");
    console.log("   • Make sure backend is running on VPS:5000");
    console.log("   • Serve build folder on port 3000 or use nginx");
    console.log("   • Test with: curl http://your-vps-ip:3000");
  }
} catch (error) {
  console.error("❌ Build failed:");
  console.error(error.message);

  console.log("\n🔧 Debug Information:");
  console.log(`   Platform: ${os.platform()}`);
  console.log(`   Architecture: ${os.arch()}`);
  console.log(`   Node version: ${process.version}`);
  console.log(`   Free memory: ${Math.round(os.freemem() / 1024 / 1024)}MB`);
  console.log(`   Total memory: ${Math.round(os.totalmem() / 1024 / 1024)}MB`);
  console.log(`   Environment: ${environment}`);

  process.exit(1);
}
