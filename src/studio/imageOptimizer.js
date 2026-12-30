function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function sanitizeSlug(input, fallback = "upload") {
  const cleaned = (input || "")
    .toLowerCase()
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

export async function readFileAsUpload(file, targetDir, options = {}) {
  const { maxDimension = 1600, quality = 0.86, prefix = "file" } = options;
  const originalName = file.name || `${prefix}.bin`;
  const rawExt = (originalName.match(/\.([a-zA-Z0-9]+)$/)?.[1] || "").toLowerCase();
  const slug = sanitizeSlug(originalName, prefix);
  const stamp = Date.now().toString(36).slice(-5);

  // Pass PDFs and SVGs straight through without canvas re-encoding.
  if (rawExt === "pdf" || file.type === "application/pdf" || rawExt === "svg" || file.type === "image/svg+xml") {
    const ext = rawExt === "pdf" || file.type === "application/pdf" ? "pdf" : "svg";
    const buffer = await file.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);
    const previewUrl = URL.createObjectURL(file);
    const repoPath = `${targetDir}/${slug}-${stamp}.${ext}`;
    return {
      repoPath,
      configAssetPath: repoPath.startsWith("src/") ? repoPath.slice("src/".length) : `/${repoPath.replace(/^public\//, "")}`,
      base64,
      previewUrl,
      bytes: buffer.byteLength,
    };
  }

  // Raster photos: resize oversized images on an offscreen canvas to crisp JPEG/WebP.
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("无法读取所选图片文件。"));
      element.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const isPngWithTransparency = rawExt === "png" || file.type === "image/png";

    if (!isPngWithTransparency) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mime = isPngWithTransparency ? "image/webp" : "image/jpeg";
    const ext = isPngWithTransparency ? "webp" : "jpg";
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("图片压缩失败。"))),
        mime,
        quality,
      );
    });

    const buffer = await blob.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);
    const previewUrl = URL.createObjectURL(blob);
    const repoPath = `${targetDir}/${slug}-${stamp}.${ext}`;

    return {
      repoPath,
      configAssetPath: repoPath.startsWith("src/") ? repoPath.slice("src/".length) : `/${repoPath.replace(/^public\//, "")}`,
      base64,
      previewUrl,
      bytes: buffer.byteLength,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
