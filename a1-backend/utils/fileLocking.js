import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const LOCK_DIR = path.join(process.cwd(), "data", ".locks");

/**
 * Ensure lock directory exists
 */
function ensureLockDir() {
  try {
    if (!fs.existsSync(LOCK_DIR)) {
      fs.mkdirSync(LOCK_DIR, { recursive: true });
    }
  } catch (e) {
    console.warn("[FileLocking] Failed to create lock directory:", e.message);
  }
}

/**
 * Get lock file path for a data file
 */
function getLockPath(dataFilePath) {
  const filename = path.basename(dataFilePath);
  return path.join(LOCK_DIR, `${filename}.lock`);
}

/**
 * Acquire a lock on a file (non-blocking, returns immediately)
 */
function acquireLock(dataFilePath, timeout = 5000) {
  ensureLockDir();
  const lockPath = getLockPath(dataFilePath);
  const lockId = uuidv4();
  const startTime = Date.now();

  return new Promise((resolve, reject) => {
    const tryLock = () => {
      try {
        // Try to create lock file exclusively (atomic)
        const fd = fs.openSync(lockPath, fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY);
        fs.writeSync(fd, lockId);
        fs.closeSync(fd);
        resolve(lockId);
      } catch (e) {
        if (Date.now() - startTime > timeout) {
          reject(new Error(`[FileLocking] Failed to acquire lock on ${dataFilePath} after ${timeout}ms`));
          return;
        }
        // Retry after short delay
        setTimeout(tryLock, 10);
      }
    };
    tryLock();
  });
}

/**
 * Release a lock on a file
 */
function releaseLock(dataFilePath, lockId) {
  try {
    const lockPath = getLockPath(dataFilePath);
    if (fs.existsSync(lockPath)) {
      const currentLockId = fs.readFileSync(lockPath, "utf8").trim();
      if (currentLockId === lockId) {
        fs.unlinkSync(lockPath);
      }
    }
  } catch (e) {
    console.warn("[FileLocking] Failed to release lock:", e.message);
  }
}

/**
 * Read file with locking (atomic read)
 */
export async function readFileLocked(filePath, timeout = 5000) {
  let lockId;
  try {
    lockId = await acquireLock(filePath, timeout);
    const data = fs.readFileSync(filePath, "utf8");
    return data;
  } finally {
    if (lockId) releaseLock(filePath, lockId);
  }
}

/**
 * Write file with locking (atomic write using temp file + rename)
 */
export async function writeFileLocked(filePath, data, timeout = 5000) {
  let lockId;
  const tempPath = `${filePath}.tmp.${Date.now()}`;

  try {
    lockId = await acquireLock(filePath, timeout);

    // Write to temporary file first
    fs.writeFileSync(tempPath, data);

    // Atomic rename
    fs.renameSync(tempPath, filePath);
  } catch (e) {
    // Clean up temp file if it exists
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    } catch (_) {}
    throw e;
  } finally {
    if (lockId) releaseLock(filePath, lockId);
  }
}

/**
 * Execute a function with a file lock (for complex read-modify-write operations)
 */
export async function withFileLock(filePath, callback, timeout = 5000) {
  let lockId;
  try {
    lockId = await acquireLock(filePath, timeout);
    return await callback();
  } finally {
    if (lockId) releaseLock(filePath, lockId);
  }
}

/**
 * Clean up old lock files (useful for debugging stuck locks)
 */
export function cleanupStaleLocks(maxAgeMs = 60000) {
  try {
    ensureLockDir();
    const files = fs.readdirSync(LOCK_DIR);
    const now = Date.now();

    files.forEach((file) => {
      const lockPath = path.join(LOCK_DIR, file);
      try {
        const stat = fs.statSync(lockPath);
        if (now - stat.mtimeMs > maxAgeMs) {
          fs.unlinkSync(lockPath);
          console.log(`[FileLocking] Cleaned up stale lock: ${file}`);
        }
      } catch (_) {}
    });
  } catch (e) {
    console.warn("[FileLocking] Failed to cleanup stale locks:", e.message);
  }
}
