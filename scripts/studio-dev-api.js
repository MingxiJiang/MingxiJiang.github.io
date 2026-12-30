import fs from "node:fs";
import path from "node:path";
import { configTypes, loadConfigs, root, validateConfigs } from "./config-validation.js";

const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
const EXTRA_CONFIG_FILES = new Set(["service.json", "i18n-zh.json"]);
const ALLOWED_UPLOAD_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".svg", ".pdf", ".mp4"]);
const SAFE_UPLOAD_PATH_RE = /^(src\/assets|public\/papers)\/[a-zA-Z0-9._/-]+$/;
const MAX_BODY_BYTES = 35 * 1024 * 1024;

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function isLoopbackRequest(req) {
  const remote = req.socket?.remoteAddress || "";
  return LOOPBACK_ADDRESSES.has(remote);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error("Payload exceeds 35 MB safety limit."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON request body."));
      }
    });
    req.on("error", reject);
  });
}

function validateUploadEntry(upload) {
  if (!upload || typeof upload !== "object") return "Invalid upload object.";
  const relPath = typeof upload.path === "string" ? upload.path.trim() : "";
  if (!SAFE_UPLOAD_PATH_RE.test(relPath) || relPath.split("/").includes("..")) {
    return `Unsafe upload path rejected: ${relPath}`;
  }
  const ext = path.extname(relPath).toLowerCase();
  if (!ALLOWED_UPLOAD_EXT.has(ext)) {
    return `Unsupported file extension rejected: ${ext || "(none)"}`;
  }
  if (typeof upload.base64 !== "string" || !upload.base64.length) {
    return `Missing base64 content for upload: ${relPath}`;
  }
  const resolved = path.resolve(root, relPath);
  const allowedRoot = relPath.startsWith("src/assets/")
    ? path.resolve(root, "src/assets")
    : path.resolve(root, "public/papers");
  if (!resolved.startsWith(`${allowedRoot}${path.sep}`)) {
    return `Upload path escapes target directory: ${relPath}`;
  }
  return null;
}

export function studioDevApiPlugin() {
  return {
    name: "anleeno-studio-dev-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__studio_api/ping", (req, res) => {
        if (!isLoopbackRequest(req)) {
          sendJson(res, 403, { ok: false, error: "Forbidden: loopback requests only." });
          return;
        }
        sendJson(res, 200, { ok: true, mode: "local" });
      });

      server.middlewares.use("/__studio_api/save", async (req, res) => {
        if (!isLoopbackRequest(req)) {
          sendJson(res, 403, { ok: false, error: "Forbidden: loopback requests only." });
          return;
        }
        if (req.method !== "POST") {
          sendJson(res, 405, { ok: false, error: "Method not allowed. Use POST." });
          return;
        }

        let payload;
        try {
          payload = await readJsonBody(req);
        } catch (error) {
          sendJson(res, 400, { ok: false, errors: [error.message] });
          return;
        }

        const incomingConfigs = payload?.configs;
        const incomingUploads = Array.isArray(payload?.uploads) ? payload.uploads : [];
        if (!incomingConfigs || typeof incomingConfigs !== "object" || Array.isArray(incomingConfigs)) {
          sendJson(res, 400, { ok: false, errors: ["Missing configs object in request payload."] });
          return;
        }

        const allowedConfigKeys = new Set([...Object.keys(configTypes), ...EXTRA_CONFIG_FILES]);
        const unknownKeys = Object.keys(incomingConfigs).filter((key) => !allowedConfigKeys.has(key));
        if (unknownKeys.length > 0) {
          sendJson(res, 400, { ok: false, errors: [`Disallowed config file(s): ${unknownKeys.join(", ")}`] });
          return;
        }

        const uploadErrors = [];
        const pendingSrcAssets = new Set();
        for (const upload of incomingUploads) {
          const err = validateUploadEntry(upload);
          if (err) {
            uploadErrors.push(err);
          } else if (upload.path.startsWith("src/assets/")) {
            pendingSrcAssets.add(upload.path.slice("src/".length));
          }
        }
        if (uploadErrors.length > 0) {
          sendJson(res, 400, { ok: false, errors: uploadErrors });
          return;
        }

        for (const extraName of EXTRA_CONFIG_FILES) {
          if (extraName in incomingConfigs) {
            const val = incomingConfigs[extraName];
            if (!val || typeof val !== "object" || Array.isArray(val)) {
              sendJson(res, 400, { ok: false, errors: [`config/${extraName} must be a JSON object.`] });
              return;
            }
          }
        }

        // Validate schema, IDs, previews, and assets BEFORE writing anything to disk.
        const mergedSchemaConfigs = loadConfigs();
        for (const key of Object.keys(configTypes)) {
          if (key in incomingConfigs) {
            mergedSchemaConfigs[key] = incomingConfigs[key];
          }
        }
        const validationErrors = validateConfigs(
          mergedSchemaConfigs,
          (assetRel) => pendingSrcAssets.has(assetRel) || fs.existsSync(path.join(root, "src", assetRel)),
        );
        if (validationErrors.length > 0) {
          sendJson(res, 400, { ok: false, errors: validationErrors });
          return;
        }

        try {
          for (const upload of incomingUploads) {
            const absTarget = path.resolve(root, upload.path);
            fs.mkdirSync(path.dirname(absTarget), { recursive: true });
            const buffer = Buffer.from(upload.base64, "base64");
            fs.writeFileSync(absTarget, buffer);
          }

          for (const [filename, value] of Object.entries(incomingConfigs)) {
            const absConfigPath = path.join(root, "config", filename);
            const serialized = `${JSON.stringify(value, null, 2)}\n`;
            fs.writeFileSync(absConfigPath, serialized, "utf8");
          }

          sendJson(res, 200, {
            ok: true,
            savedConfigs: Object.keys(incomingConfigs),
            savedUploads: incomingUploads.map((item) => item.path),
          });
        } catch (error) {
          sendJson(res, 500, { ok: false, errors: [error.message || "Failed to write files to disk."] });
        }
      });
    },
  };
}
