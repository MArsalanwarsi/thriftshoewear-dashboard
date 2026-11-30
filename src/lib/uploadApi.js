import { getActiveCsrfToken, getClientApiBaseUrl, purgeLegacyAuthStorage } from "./api.js"

export const ALLOWED_RASTER_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
])

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export const ALLOWED_VIDEO_MIME = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
])

export const MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024 // 100 MB

/**
 * Validate a single video File object strictly (MP4 / WebM / MOV, <= 100 MB).
 * Returns { ok: boolean, file?: File, error?: string }.
 */
export function validateHeroVideo(file) {
  if (!file) {
    return { ok: false, error: "Please select a video file to upload" }
  }
  const normalizedType = String(file.type || "").split(";")[0].trim().toLowerCase()
  if (!ALLOWED_VIDEO_MIME.has(normalizedType)) {
    return {
      ok: false,
      error: `Unsupported video format '${file.type || "unknown"}'. Allowed: MP4, WebM, MOV.`,
    }
  }
  if (!file.size || file.size <= 0) {
    return { ok: false, error: "Selected video file is empty." }
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    return {
      ok: false,
      error: "Video size exceeds the 100 MB limit. Please compress or trim it to 100 MB or less.",
    }
  }
  return { ok: true, file }
}

/**
 * Validate raster image File objects before client-side compression & R2 upload.
 * Returns { ok: boolean, files: File[], error?: string }.
 */
export function validateRasterImages(
  files,
  { maxFiles = 10, allowedMimeTypes = ALLOWED_RASTER_MIME } = {}
) {
  const fileList = Array.from(files || [])
  if (fileList.length === 0) {
    return { ok: false, files: [], error: "No files selected for upload" }
  }
  if (fileList.length > maxFiles) {
    return { ok: false, files: [], error: `Maximum ${maxFiles} files can be uploaded per batch` }
  }
  for (const file of fileList) {
    if (!allowedMimeTypes.has(file.type)) {
      return {
        ok: false,
        files: [],
        error: `File "${file.name}" must be JPEG, PNG, WebP, AVIF, or GIF`,
      }
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return {
        ok: false,
        files: [],
        error: `File "${file.name}" exceeds 10MB limit`,
      }
    }
  }
  return { ok: true, files: fileList }
}

/**
 * Retrieve the active in-memory session CSRF token (never read credentials from browser storage).
 */
export function getAuthToken() {
  return ""
}

/**
 * Handle 401 unauthorized session expiry
 */
function handleAuthExpiry() {
  purgeLegacyAuthStorage()
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.href = "/login"
  }
}

/**
 * Upload a single file with live progress tracking (0% - 100%)
 * Supports signatures:
 *   uploadSingle(file, onProgress)
 *   uploadSingle(file, { onProgress, folder })
 *   uploadSingle(file, onProgress, { folder })
 *
 * @param {File} file
 * @param {Function|Object} onProgressOrOptions
 * @param {Object} [extraOptions]
 * @returns {Promise<{ success: boolean, url: string, key: string, size: number, format: string, width?: number, height?: number, originalName?: string }>}
 */
export function uploadSingle(file, onProgressOrOptions, extraOptions = {}) {
  let onProgress = null
  let folder = "products"

  if (typeof onProgressOrOptions === "function") {
    onProgress = onProgressOrOptions
    if (extraOptions.folder) folder = extraOptions.folder
  } else if (onProgressOrOptions && typeof onProgressOrOptions === "object") {
    if (typeof onProgressOrOptions.onProgress === "function") {
      onProgress = onProgressOrOptions.onProgress
    }
    if (onProgressOrOptions.folder) {
      folder = onProgressOrOptions.folder
    }
  }

  return new Promise((resolve, reject) => {
    if (!file) {
      return reject(new Error("No file provided for upload"))
    }

    const xhr = new XMLHttpRequest()
    const url = `${getClientApiBaseUrl()}/upload/single`
    xhr.open("POST", url, true)
    xhr.withCredentials = true

    const csrf = getActiveCsrfToken()
    if (csrf) {
      xhr.setRequestHeader("X-CSRF-Token", csrf)
    }
    xhr.setRequestHeader("Accept", "application/json")

    if (xhr.upload && typeof onProgress === "function") {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.min(100, Math.round((event.loaded / event.total) * 100))
          onProgress(percent)
        }
      }
    }

    xhr.onload = () => {
      let data = {}
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : {}
      } catch {
        return reject(new Error(`Server returned invalid response (status ${xhr.status})`))
      }

      if (xhr.status === 401) {
        handleAuthExpiry()
        return reject(new Error("Authentication expired. Please log in again."))
      }

      if (xhr.status >= 200 && xhr.status < 300 && (data.success || data.url)) {
        if (typeof onProgress === "function") onProgress(100)
        resolve({
          success: true,
          url: data.url,
          key: data.key,
          size: data.size,
          format: data.format,
          width: data.width,
          height: data.height,
          originalName: data.originalName || file.name,
          mediaId: data.mediaId || data._id,
        })
      } else {
        const errorMsg = data.message || `Upload failed with status ${xhr.status}`
        reject(new Error(errorMsg))
      }
    }

    xhr.onerror = () => reject(new Error("Network connection error during image upload"))
    xhr.ontimeout = () => reject(new Error("Upload timed out. Please check your network."))

    const formData = new FormData()
    formData.append("file", file)
    formData.append("image", file)
    if (folder) formData.append("folder", folder)

    xhr.send(formData)
  })
}

/**
 * Upload multiple files with live progress tracking (0% - 100%)
 * Supports signatures:
 *   uploadMultiple(files, onProgress)
 *   uploadMultiple(files, { onProgress, folder })
 *   uploadMultiple(files, onProgress, { folder })
 *
 * @param {File[]|FileList} files
 * @param {Function|Object} onProgressOrOptions
 * @param {Object} [extraOptions]
 * @returns {Promise<{ success: boolean, files: Array<{ url: string, key: string, size: number, format: string, width?: number, height?: number, originalName?: string }> }>}
 */
export function uploadMultiple(files, onProgressOrOptions, extraOptions = {}) {
  let onProgress = null
  let folder = "products"

  if (typeof onProgressOrOptions === "function") {
    onProgress = onProgressOrOptions
    if (extraOptions.folder) folder = extraOptions.folder
  } else if (onProgressOrOptions && typeof onProgressOrOptions === "object") {
    if (typeof onProgressOrOptions.onProgress === "function") {
      onProgress = onProgressOrOptions.onProgress
    }
    if (onProgressOrOptions.folder) {
      folder = onProgressOrOptions.folder
    }
  }

  const fileArray = Array.from(files || [])
  if (fileArray.length === 0) {
    return Promise.reject(new Error("No files selected for upload"))
  }
  if (fileArray.length > 10) {
    return Promise.reject(new Error("A maximum of 10 files can be uploaded simultaneously"))
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const url = `${getClientApiBaseUrl()}/upload/multiple`
    xhr.open("POST", url, true)
    xhr.withCredentials = true

    const csrf = getActiveCsrfToken()
    if (csrf) {
      xhr.setRequestHeader("X-CSRF-Token", csrf)
    }
    xhr.setRequestHeader("Accept", "application/json")

    if (xhr.upload && typeof onProgress === "function") {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const percent = Math.min(100, Math.round((event.loaded / event.total) * 100))
          onProgress(percent)
        }
      }
    }

    xhr.onload = () => {
      let data = {}
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : {}
      } catch {
        return reject(new Error(`Server returned invalid response (status ${xhr.status})`))
      }

      if (xhr.status === 401) {
        handleAuthExpiry()
        return reject(new Error("Authentication expired. Please log in again."))
      }

      if (xhr.status >= 200 && xhr.status < 300 && (data.success || Array.isArray(data.files))) {
        if (typeof onProgress === "function") onProgress(100)
        resolve({
          success: true,
          files: data.files || [],
        })
      } else {
        const errorMsg = data.message || `Multiple upload failed with status ${xhr.status}`
        reject(new Error(errorMsg))
      }
    }

    xhr.onerror = () => reject(new Error("Network connection error during multiple upload"))
    xhr.ontimeout = () => reject(new Error("Multiple upload timed out"))

    const formData = new FormData()
    fileArray.forEach((f) => {
      formData.append("files", f)
      formData.append("images", f)
    })
    if (folder) formData.append("folder", folder)

    xhr.send(formData)
  })
}

/**
 * Fetch paginated media assets from Cloudflare R2 via backend
 *
 * @param {Object} [params]
 * @param {number} [params.page=1]
 * @param {number} [params.limit=24]
 * @param {string} [params.search=""]
 * @param {string} [params.format=""]
 * @param {string} [params.folder=""]
 * @param {boolean} [params.sync=true]
 * @returns {Promise<{ success: boolean, media: Array<Object>, pagination: { page: number, limit: number, total: number, pages: number } }>}
 */
export async function fetchMedia({
  page = 1,
  limit = 24,
  search = "",
  format = "",
  folder = "",
  sync = true,
} = {}) {
  const query = new URLSearchParams()
  if (page) query.set("page", String(page))
  if (limit) query.set("limit", String(limit))
  if (search && String(search).trim()) query.set("search", String(search).trim())
  if (format && String(format).trim()) query.set("format", String(format).trim().toLowerCase())
  if (folder && folder !== "all" && String(folder).trim()) query.set("folder", String(folder).trim())
  if (sync === false) query.set("sync", "false")

  const url = `${getClientApiBaseUrl()}/upload/media?${query.toString()}`

  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  })

  let data = {}
  try {
    data = await response.json()
  } catch {
    throw new Error(`Failed to parse media library response (status ${response.status})`)
  }

  if (response.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  if (!response.ok) {
    throw new Error(data.message || `Failed to fetch media (status ${response.status})`)
  }

  return {
    success: true,
    media: Array.isArray(data.media) ? data.media : [],
    pagination: data.pagination || {
      page: Number(page) || 1,
      limit: Number(limit) || 24,
      total: Array.isArray(data.media) ? data.media.length : 0,
      pages: 1,
    },
  }
}

/**
 * Check where a Cloudflare R2 image is referenced before deletion
 *
 * @param {string} keyOrUrl
 * @returns {Promise<{ success: boolean, key: string, inUse: boolean, count: number, usages: Array<Object> }>}
 */
export async function fetchMediaUsage(keyOrUrl) {
  if (!keyOrUrl) {
    throw new Error("A media key or URL is required")
  }

  const clean = String(keyOrUrl).trim()
  const isUrl = clean.startsWith("http://") || clean.startsWith("https://")
  const query = new URLSearchParams(isUrl ? { url: clean } : { key: clean })

  const response = await fetch(`${getClientApiBaseUrl()}/upload/usage?${query.toString()}`, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  })

  let data = {}
  try {
    data = await response.json()
  } catch {
    throw new Error(`Failed to parse media usage response (status ${response.status})`)
  }

  if (response.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  if (!response.ok) {
    throw new Error(data.message || `Failed to verify media usage (status ${response.status})`)
  }

  return {
    success: true,
    key: data.key || clean,
    inUse: Boolean(data.inUse),
    count: Number(data.count || 0),
    usages: Array.isArray(data.usages) ? data.usages : [],
  }
}

/**
 * Permanently delete image from Cloudflare R2 and media library
 *
 * @param {string} keyOrUrl
 * @returns {Promise<{ success: boolean, message: string, key: string }>}
 */
export async function deleteMedia(keyOrUrl) {
  if (!keyOrUrl) {
    throw new Error("A media key or URL is required for deletion")
  }

  const csrf = getActiveCsrfToken()
  const cleanKey = String(keyOrUrl).trim()
  const isUrl = cleanKey.startsWith("http://") || cleanKey.startsWith("https://")

  const response = await fetch(`${getClientApiBaseUrl()}/upload`, {
    method: "DELETE",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(csrf ? { "X-CSRF-Token": csrf } : {}),
    },
    body: JSON.stringify(isUrl ? { url: cleanKey } : { key: cleanKey }),
  })

  let data = {}
  try {
    data = await response.json()
  } catch {
    throw new Error(`Failed to parse deletion response (status ${response.status})`)
  }

  if (response.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  if (!response.ok) {
    const err = new Error(data.message || `Failed to delete media (status ${response.status})`)
    err.status = response.status
    err.code = data.code || ""
    err.usages = Array.isArray(data.usages) ? data.usages : []
    throw err
  }

  return {
    success: true,
    message: data.message || "Media deleted successfully",
    key: data.key || cleanKey,
  }
}

/**
 * Retrieve live Cloudflare R2 storage metrics from backend
 *
 * @param {Object} [options]
 * @param {boolean} [options.sync=false]
 * @returns {Promise<{ success: boolean, data: Object }>}
 */
export async function fetchStorageStats({ sync = false } = {}) {
  const query = sync ? "?sync=true" : ""
  const url = `${getClientApiBaseUrl()}/upload/storage-stats${query}`

  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  })

  let data = {}
  try {
    data = await response.json()
  } catch {
    throw new Error(`Failed to parse storage statistics response (status ${response.status})`)
  }

  if (response.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  if (!response.ok) {
    throw new Error(data.message || `Failed to fetch storage statistics (status ${response.status})`)
  }

  return {
    success: true,
    data: data.data || data,
  }
}

/**
 * Upload a hero/campaign video strictly <= 100 MB directly to Cloudflare R2 via pre-signed PUT URL
 * and register the resulting object in MongoDB Media collection.
 *
 * @param {File} file
 * @param {Function} [onProgress]
 * @param {Object} [options]
 * @param {string} [options.folder="hero-videos"]
 * @returns {Promise<{ success: boolean, url: string, key: string, size: number, format: string, mimeType: string, originalName: string, mediaId?: string }>}
 */
export async function uploadVideo(file, onProgress, { folder = "hero-videos" } = {}) {
  const check = validateHeroVideo(file)
  if (!check.ok) {
    throw new Error(check.error)
  }

  const baseUrl = getClientApiBaseUrl()
  const csrf = getActiveCsrfToken()
  const commonHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...(csrf ? { "X-CSRF-Token": csrf } : {}),
  }

  if (typeof onProgress === "function") onProgress(2)

  // Step 1: Request pre-signed R2 PUT URL from backend
  const presignRes = await fetch(`${baseUrl}/upload/presign-video`, {
    method: "POST",
    credentials: "include",
    headers: commonHeaders,
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      size: file.size,
      folder,
    }),
  })

  if (presignRes.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  const presignData = await presignRes.json().catch(() => ({}))
  if (!presignRes.ok || !presignData.uploadUrl || !presignData.key) {
    throw new Error(presignData.message || "Failed to initialize video upload session")
  }

  // Step 2: Direct browser -> R2 PUT with XHR upload progress
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", presignData.uploadUrl, true)
    xhr.timeout = 300000 // 5 minutes for up to 100 MB
    xhr.setRequestHeader("Content-Type", presignData.mimeType || file.type)

    if (xhr.upload && typeof onProgress === "function") {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = 5 + Math.round((event.loaded / event.total) * 90)
          onProgress(Math.min(95, pct))
        }
      }
    }

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
      } else {
        reject(new Error(`Storage upload failed with status ${xhr.status}`))
      }
    }
    xhr.onerror = () => reject(new Error("Network error while uploading video to storage"))
    xhr.ontimeout = () => reject(new Error("Video upload timed out. Please check your connection."))
    xhr.send(file)
  })

  if (typeof onProgress === "function") onProgress(97)

  // Step 3: Verify size via R2 HEAD & register Media record in MongoDB
  const registerRes = await fetch(`${baseUrl}/upload/register`, {
    method: "POST",
    credentials: "include",
    headers: commonHeaders,
    body: JSON.stringify({
      key: presignData.key,
      url: presignData.url,
      originalName: file.name,
      size: file.size,
      mimeType: presignData.mimeType || file.type,
      format: presignData.format,
    }),
  })

  if (registerRes.status === 401) {
    handleAuthExpiry()
    throw new Error("Authentication expired. Please log in again.")
  }

  const regData = await registerRes.json().catch(() => ({}))
  if (!registerRes.ok) {
    throw new Error(regData.message || "Failed to finalize uploaded video metadata")
  }

  if (typeof onProgress === "function") onProgress(100)
  return {
    success: true,
    url: regData.url || presignData.url,
    key: regData.key || presignData.key,
    size: regData.size || file.size,
    format: regData.format || presignData.format,
    mimeType: regData.mimeType || file.type,
    originalName: regData.originalName || file.name,
    mediaId: regData.mediaId || null,
  }
}

// Aliases for compatibility
export const uploadSingleFile = uploadSingle
export const uploadMultipleFiles = uploadMultiple
export const fetchMediaLibrary = fetchMedia
export const deleteMediaImage = deleteMedia

export default {
  uploadSingle,
  uploadMultiple,
  uploadVideo,
  fetchMedia,
  fetchMediaUsage,
  deleteMedia,
  fetchStorageStats,
  uploadSingleFile,
  uploadMultipleFiles,
  fetchMediaLibrary,
  deleteMediaImage,
  getAuthToken,
}
