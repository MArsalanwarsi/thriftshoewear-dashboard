function stripUnsafeChars(value, allowNewlines = false) {
  let out = ""
  const str = String(value ?? "")
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i)
    if (code === 60 || code === 62 || code === 0x7f) continue
    if (code <= 0x1f) {
      if (allowNewlines && (code === 9 || code === 10 || code === 13)) out += str[i]
      continue
    }
    out += str[i]
  }
  return out
}

function hasControlCode(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

/**
 * Normalize plain text form fields by trimming and stripping angle brackets and control characters.
 */
export function sanitizePlainText(value, { multiline = false, maxLength } = {}) {
  const trimmed = stripUnsafeChars(value, multiline).trim()
  return typeof maxLength === "number" && maxLength > 0 ? trimmed.slice(0, maxLength) : trimmed
}

/**
 * Validate safe HTTP(S) or optional single-slash relative URLs (blocks javascript:/data:/vbscript:/protocol-relative).
 */
export function isSafeInputUrl(value, { allowRelative = true } = {}) {
  const trimmed = String(value ?? "").trim()
  if (!trimmed) return true
  if (hasControlCode(trimmed)) return false
  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) return true
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}
