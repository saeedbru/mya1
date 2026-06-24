#!/usr/bin/env node

/**
 * Environment Configuration Checker
 * Validates that all required environment variables are set correctly
 */

const fs = require("fs");
const path = require("path");

// Colors for output
const colors = {
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  reset: "\x1b[0m",
};

function checkFileExists(filePath, description) {
  if (fs.existsSync(filePath)) {
    log("green", `??? ${description}: ${filePath}`);
    return true;
  } else {
    log("red", `??? ${description}: ${filePath} (not found)`);
    return false;
  }
}

function parseEnvFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const env = {};

    content.split("\n").forEach((line) => {
      line = line.trim();
      if (line && !line.startsWith("#")) {
        const [key, ...valueParts] = line.split("=");
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join("=").trim();
        }
      }
    });

    return env;
  } catch (err) {
    log("red", `??? Failed to parse ${filePath}: ${err.message}`);
    return {};
  }
}

function checkEnvVariable(env, key, description, required = true) {
  const value = env[key];

  if (value) {
    log("green", `??? ${description}: ${key}=${value}`);
    return true;
  } else if (required) {
    log("red", `??? ${description}: ${key} (missing or empty)`);
    return false;
  } else {
    log("yellow", `??????  ${description}: ${key} (optional, not set)`);
    return true;
  }
}

function checkEnvConsistency() {
  log("blue", "\n???? Checking environment configuration consistency...");

  const frontendProdPath = path.join(__dirname, ".env.production");
  const frontendDevPath = path.join(__dirname, ".env.development");
  const backendProdPath = path.join(__dirname, "a1-backend", ".env.production");
  const backendDevPath = path.join(__dirname, "a1-backend", ".env.development");

  // Check if files exist
  const filesExist = {
    frontendProd: checkFileExists(frontendProdPath, "Frontend Production .env"),
    frontendDev: checkFileExists(frontendDevPath, "Frontend Development .env"),
    backendProd: checkFileExists(backendProdPath, "Backend Production .env"),
    backendDev: checkFileExists(backendDevPath, "Backend Development .env"),
  };

  const allFilesExist = Object.values(filesExist).every(Boolean);

  if (!allFilesExist) {
    log("red", "??? Some environment files are missing!");
    return false;
  }

  // Parse environment files
  const envs = {
    frontendProd: parseEnvFile(frontendProdPath),
    frontendDev: parseEnvFile(frontendDevPath),
    backendProd: parseEnvFile(backendProdPath),
    backendDev: parseEnvFile(backendDevPath),
  };

  log("blue", "\n???? Checking Frontend Production Environment...");
  let frontendProdOk = true;
  frontendProdOk &= checkEnvVariable(
    envs.frontendProd,
    "REACT_APP_API_URL",
    "API URL"
  );
  frontendProdOk &= checkEnvVariable(
    envs.frontendProd,
    "REACT_APP_ENV",
    "Environment",
    false
  );
  frontendProdOk &= checkEnvVariable(
    envs.frontendProd,
    "GENERATE_SOURCEMAP",
    "Source Map Generation",
    false
  );

  log("blue", "\n???? Checking Frontend Development Environment...");
  let frontendDevOk = true;
  frontendDevOk &= checkEnvVariable(
    envs.frontendDev,
    "REACT_APP_API_URL",
    "API URL"
  );
  frontendDevOk &= checkEnvVariable(
    envs.frontendDev,
    "REACT_APP_ENV",
    "Environment",
    false
  );

  log("blue", "\n???? Checking Backend Production Environment...");
  let backendProdOk = true;
  backendProdOk &= checkEnvVariable(envs.backendProd, "PORT", "Server Port");
  backendProdOk &= checkEnvVariable(
    envs.backendProd,
    "NODE_ENV",
    "Node Environment"
  );
  backendProdOk &= checkEnvVariable(
    envs.backendProd,
    "FRONTEND_URL",
    "Frontend URL for CORS"
  );
  backendProdOk &= checkEnvVariable(
    envs.backendProd,
    "JWT_SECRET",
    "JWT Secret"
  );
  backendProdOk &= checkEnvVariable(
    envs.backendProd,
    "UPLOADS_DIR",
    "Uploads Directory"
  );
  backendProdOk &= checkEnvVariable(
    envs.backendProd,
    "SERVER_IP",
    "Server IP",
    false
  );

  log("blue", "\n???? Checking Backend Development Environment...");
  let backendDevOk = true;
  backendDevOk &= checkEnvVariable(envs.backendDev, "PORT", "Server Port");
  backendDevOk &= checkEnvVariable(
    envs.backendDev,
    "NODE_ENV",
    "Node Environment"
  );
  backendDevOk &= checkEnvVariable(envs.backendDev, "JWT_SECRET", "JWT Secret");
  backendDevOk &= checkEnvVariable(
    envs.backendDev,
    "UPLOADS_DIR",
    "Uploads Directory"
  );

  // Cross-check consistency
  log("blue", "\n???? Checking cross-environment consistency...");
  let consistencyOk = true;

  // Check if production API URL matches expected server IP
  const frontendApiUrl = envs.frontendProd["REACT_APP_API_URL"];
  const backendServerIp = envs.backendProd["SERVER_IP"];

  if (frontendApiUrl && backendServerIp) {
    const expectedApiUrl = `http://${backendServerIp}:5000`;
    if (frontendApiUrl === expectedApiUrl) {
      log(
        "green",
        `??? Frontend API URL matches backend server IP: ${frontendApiUrl}`
      );
    } else {
      log(
        "red",
        `??? Frontend API URL (${frontendApiUrl}) doesn't match expected (${expectedApiUrl})`
      );
      consistencyOk = false;
    }
  }

  // Check if backend FRONTEND_URL includes the correct frontend URL
  const backendFrontendUrls = envs.backendProd["FRONTEND_URL"];
  if (backendFrontendUrls && backendServerIp) {
    const expectedFrontendUrl = `http://${backendServerIp}:3000`;
    if (backendFrontendUrls.includes(expectedFrontendUrl)) {
      log(
        "green",
        `??? Backend CORS includes expected frontend URL: ${expectedFrontendUrl}`
      );
    } else {
      log(
        "red",
        `??? Backend CORS doesn't include expected frontend URL: ${expectedFrontendUrl}`
      );
      log("yellow", `   Current FRONTEND_URL: ${backendFrontendUrls}`);
      consistencyOk = false;
    }
  }

  return (
    frontendProdOk &&
    frontendDevOk &&
    backendProdOk &&
    backendDevOk &&
    consistencyOk
  );
}

function checkDataFiles() {
  log("blue", "\n???? Checking required data files...");

  const dataDir = path.join(__dirname, "a1-backend", "data");
  const requiredFiles = [
    "users.json",
    "projects.json",
    "activities.json",
    "resources.json",
    "posts.json",
    "likes.json",
    "comments.json",
    "inbox.json",
  ];

  let allFilesOk = true;

  requiredFiles.forEach((fileName) => {
    const filePath = path.join(dataDir, fileName);
    const exists = checkFileExists(filePath, `Data file: ${fileName}`);
    allFilesOk &= exists;
  });

  return allFilesOk;
}

function checkUploadsDir() {
  log("blue", "\n???? Checking uploads directory structure...");

  const uploadsDir = path.join(__dirname, "a1-backend", "uploads");
  const requiredDirs = [
    "users",
    "projects",
    "activities",
    "resources",
    "posts",
    "tmp",
    "orphaned",
  ];

  let allDirsOk = checkFileExists(uploadsDir, "Main uploads directory");

  if (allDirsOk) {
    requiredDirs.forEach((dirName) => {
      const dirPath = path.join(uploadsDir, dirName);
      const exists =
        fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
      if (exists) {
        log("green", `??? Upload directory: ${dirName}`);
      } else {
        log(
          "yellow",
          `??????  Upload directory: ${dirName} (will be created as needed)`
        );
      }
    });
  }

  return allDirsOk;
}

function main() {
  log("blue", "???? A1 Environment Configuration Check");
  log("blue", "======================================");

  const results = {
    env: checkEnvConsistency(),
    data: checkDataFiles(),
    uploads: checkUploadsDir(),
  };

  log("blue", "\n???? Configuration Check Summary");
  log("blue", "===============================");

  const allOk = Object.values(results).every(Boolean);

  if (allOk) {
    log("green", "???? All configuration checks passed!");
    log("green", "Your environment is properly configured for deployment.");
    process.exit(0);
  } else {
    log("red", "??????  Configuration issues detected:");

    Object.entries(results).forEach(([check, ok]) => {
      if (!ok) {
        log("red", `  - ${check} configuration has issues`);
      }
    });

    log("yellow", "\n???? Fix the issues above and run this script again.");
    process.exit(1);
  }
}

// Handle script termination
process.on("SIGINT", () => {
  log("yellow", "\n??????  Configuration check interrupted");
  process.exit(130);
});

main();
