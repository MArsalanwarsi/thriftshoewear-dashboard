import axios from "axios";
import { createApiClient, dedupedGet } from "./client.js";

export const uploadClient = createApiClient("/upload");
export const uploadXhrClient = createApiClient("/upload", { useXhr: true, timeout: 120_000 });

export const ALLOWED_RASTER_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_VIDEO_MIME = new Set(["video/mp4", "video/webm", "video/quicktime"]);

export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

export function validateHeroVideo(file) {
  if (!file) {
    return { ok: false, error: "Please select a video file to upload" };
  }
  const normalizedType = String(file.type || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!ALLOWED_VIDEO_MIME.has(normalizedType)) {
    return {
      ok: false,
      error: `Unsupported video format '${file.type || "unknown"}'. Allowed: MP4, WebM, MOV.`,
    };
  }
  if (!file.size || file.size <= 0) {
    return { ok: false, error: "Selected video file is empty." };
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "Video size exceeds the 100 MB limit. Please compress or trim it to 100 MB or less.",
    };
  }
  return { ok: true, file };
}

export function validateRasterImages(
  files,
  { maxFiles = 10, allowedMimeTypes = ALLOWED_RASTER_MIME } = {},
) {
  const fileList = Array.from(files || []);
  if (fileList.length === 0) {
    return { ok: false, files: [], error: "No files selected for upload" };
  }
  if (fileList.length > maxFiles) {
    return { ok: false, files: [], error: `Maximum ${maxFiles} files can be uploaded per batch` };
  }
  for (const file of fileList) {
    if (!allowedMimeTypes.has(file.type)) {
      return {
        ok: false,
        files: [],
        error: `File "${file.name}" must be JPEG, PNG, WebP, AVIF, or GIF`,
      };
    }
    if (!file.size || file.size <= 0) {
      return {
        ok: false,
        files: [],
        error: `File "${file.name}" is empty (0 bytes)`,
      };
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        ok: false,
        files: [],
        error: `File "${file.name}" exceeds 10MB limit`,
      };
    }
  }
  return { ok: true, files: fileList };
}

function resolveUploadArgs(onProgressOrOptions, extraOptions = {}) {
  let onProgress = null;
  let folder = "products";
  if (typeof onProgressOrOptions === "function") {
    onProgress = onProgressOrOptions;
    if (extraOptions.folder) folder = extraOptions.folder;
  } else if (onProgressOrOptions && typeof onProgressOrOptions === "object") {
    if (typeof onProgressOrOptions.onProgress === "function") {
      onProgress = onProgressOrOptions.onProgress;
    }
    if (onProgressOrOptions.folder) {
      folder = onProgressOrOptions.folder;
    }
  }
  return { onProgress, folder };
}

export async function uploadSingle(file, onProgressOrOptions, extraOptions = {}) {
  if (!file) {
    throw new Error("No file provided for upload");
  }
  const { onProgress, folder } = resolveUploadArgs(onProgressOrOptions, extraOptions);
  const formData = new FormData();
  formData.append("file", file);
  if (folder) formData.append("folder", folder);

  const data = await uploadXhrClient.post("/single", formData, {
    withCredentials: true,
    onUploadProgress: (event) => {
      if (typeof onProgress === "function" && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    },
  });

  if (!data?.success && !data?.url) {
    throw new Error(data?.message || "Upload failed");
  }
  if (typeof onProgress === "function") onProgress(100);
  return {
    success: true,
    url: data.url,
    key: data.key,
    size: data.size,
    format: data.format,
    width: data.width,
    height: data.height,
    originalName: data.originalName || file.name,
    mediaId: data.mediaId || data._id,
  };
}

export async function uploadMultiple(files, onProgressOrOptions, extraOptions = {}) {
  const { onProgress, folder } = resolveUploadArgs(onProgressOrOptions, extraOptions);
  const fileArray = Array.from(files || []);
  if (fileArray.length === 0) {
    throw new Error("No files selected for upload");
  }
  if (fileArray.length > 10) {
    throw new Error("A maximum of 10 files can be uploaded simultaneously");
  }

  const formData = new FormData();
  fileArray.forEach((f) => {
    formData.append("files", f);
  });
  if (folder) formData.append("folder", folder);

  const data = await uploadXhrClient.post("/multiple", formData, {
    withCredentials: true,
    onUploadProgress: (event) => {
      if (typeof onProgress === "function" && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    },
  });

  if (!data?.success && !Array.isArray(data?.files)) {
    throw new Error(data?.message || "Multiple upload failed");
  }
  if (typeof onProgress === "function") onProgress(100);
  return {
    success: true,
    files: data.files || [],
  };
}

export async function fetchMedia({
  page = 1,
  limit = 24,
  search = "",
  format = "",
  folder = "",
  sync = true,
} = {}) {
  const params = {};
  if (page) params.page = String(page);
  if (limit) params.limit = String(limit);
  if (search && String(search).trim()) params.search = String(search).trim();
  if (format && String(format).trim()) params.format = String(format).trim().toLowerCase();
  if (folder && folder !== "all" && String(folder).trim()) params.folder = String(folder).trim();
  if (sync === false) params.sync = "false";

  const data = await dedupedGet(uploadClient, "/media", { params });
  return {
    success: true,
    media: Array.isArray(data.media) ? data.media : [],
    pagination: data.pagination || {
      page: Number(page) || 1,
      limit: Number(limit) || 24,
      total: Array.isArray(data.media) ? data.media.length : 0,
      pages: 1,
    },
  };
}

export async function fetchMediaUsage(keyOrUrl) {
  if (!keyOrUrl) {
    throw new Error("A media key or URL is required");
  }
  const clean = String(keyOrUrl).trim();
  const isUrl = clean.startsWith("http://") || clean.startsWith("https://");
  const data = await dedupedGet(uploadClient, "/usage", {
    params: isUrl ? { url: clean } : { key: clean },
  });
  return {
    success: true,
    key: data.key || clean,
    inUse: Boolean(data.inUse),
    count: Number(data.count || 0),
    usages: Array.isArray(data.usages) ? data.usages : [],
  };
}

export async function deleteMedia(keyOrUrl) {
  if (!keyOrUrl) {
    throw new Error("A media key or URL is required for deletion");
  }
  const cleanKey = String(keyOrUrl).trim();
  const isUrl = cleanKey.startsWith("http://") || cleanKey.startsWith("https://");
  const data = await uploadClient.delete("", {
    data: isUrl ? { url: cleanKey } : { key: cleanKey },
  });
  return {
    success: true,
    message: data.message || "Media deleted successfully",
    key: data.key || cleanKey,
  };
}

export async function fetchStorageStats({ sync = false } = {}) {
  const data = await dedupedGet(uploadClient, "/storage-stats", {
    params: sync ? { sync: "true" } : undefined,
  });
  return {
    success: true,
    data: data.data || data,
  };
}

export async function uploadVideo(file, onProgress, { folder = "hero-videos" } = {}) {
  const check = validateHeroVideo(file);
  if (!check.ok) {
    throw new Error(check.error);
  }

  if (typeof onProgress === "function") onProgress(2);

  const presignData = await uploadClient.post("/presign-video", {
    fileName: file.name,
    contentType: file.type,
    size: file.size,
    folder,
  });

  if (!presignData?.uploadUrl || !presignData?.key) {
    throw new Error(presignData?.message || "Failed to initialize video upload session");
  }
  let parsedUploadUrl;
  try {
    parsedUploadUrl = new URL(presignData.uploadUrl);
  } catch {
    throw new Error("Received invalid pre-signed upload URL");
  }
  if (
    parsedUploadUrl.protocol !== "https:" ||
    !parsedUploadUrl.hostname.toLowerCase().endsWith(".r2.cloudflarestorage.com")
  ) {
    throw new Error("Untrusted upload destination returned by server");
  }

  await axios.put(presignData.uploadUrl, file, {
    adapter: "xhr",
    withCredentials: false,
    timeout: 300_000,
    headers: {
      "Content-Type": presignData.mimeType || file.type,
    },
    onUploadProgress: (event) => {
      if (typeof onProgress === "function" && event.total > 0) {
        const pct = 5 + Math.round((event.loaded / event.total) * 90);
        onProgress(Math.min(95, pct));
      }
    },
  });

  if (typeof onProgress === "function") onProgress(97);

  const regData = await uploadClient.post("/register", {
    key: presignData.key,
    url: presignData.url,
    originalName: file.name,
    size: file.size,
    mimeType: presignData.mimeType || file.type,
    format: presignData.format,
  });

  if (typeof onProgress === "function") onProgress(100);
  return {
    success: true,
    url: regData.url || presignData.url,
    key: regData.key || presignData.key,
    size: regData.size || file.size,
    format: regData.format || presignData.format,
    mimeType: regData.mimeType || file.type,
    originalName: regData.originalName || file.name,
    mediaId: regData.mediaId || null,
  };
}

export const uploadApi = {
  uploadSingle,
  uploadMultiple,
  uploadVideo,
  fetchMedia,
  fetchMediaUsage,
  deleteMedia,
  fetchStorageStats,
  uploadSingleFile: uploadSingle,
};

export const uploadSingleFile = uploadSingle;

export default uploadApi;
