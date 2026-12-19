function stripUnsafeChars(value, allowNewlines = false) {
  let out = "";
  const str = String(value ?? "");
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code === 60 || code === 62 || code === 0x7f) continue;
    if (code <= 0x1f) {
      if (allowNewlines && (code === 9 || code === 10 || code === 13)) out += str[i];
      continue;
    }
    out += str[i];
  }
  return out;
}

function hasControlCode(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Normalize plain text form fields by trimming and stripping angle brackets and control characters.
 */
export function sanitizePlainText(value, { multiline = false, maxLength } = {}) {
  const trimmed = stripUnsafeChars(value, multiline).trim();
  return typeof maxLength === "number" && maxLength > 0 ? trimmed.slice(0, maxLength) : trimmed;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validate standard email address format without control characters or whitespace.
 */
export function isValidEmailInput(value) {
  const clean = sanitizePlainText(value, { maxLength: 254 });
  return clean.length > 0 && EMAIL_REGEX.test(clean);
}

/**
 * Recursively sanitize plain-text string values in objects and arrays while preserving secrets/tokens verbatim.
 */
export function sanitizeObjectStrings(
  input,
  { multilineKeys = [], skipKeys = ["password", "currentPassword", "newPassword", "token"] } = {},
) {
  const skipSet = new Set(skipKeys);
  const multilineSet = new Set(multilineKeys);

  const walk = (val, keyName = "") => {
    if (typeof val === "string") {
      if (skipSet.has(keyName)) return val;
      return sanitizePlainText(val, { multiline: multilineSet.has(keyName) });
    }
    if (Array.isArray(val)) {
      return val.map((item) => walk(item, keyName));
    }
    if (val && typeof val === "object" && !(val instanceof Date)) {
      const next = {};
      for (const [k, v] of Object.entries(val)) {
        next[k] = walk(v, k);
      }
      return next;
    }
    return val;
  };

  return walk(input);
}

/**
 * Validate safe HTTP(S) or optional single-slash relative URLs (blocks javascript:/data:/vbscript:/protocol-relative).
 */
export function isSafeInputUrl(value, { allowRelative = true } = {}) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return true;
  if (hasControlCode(trimmed)) return false;
  if (
    allowRelative &&
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes("\\")
  )
    return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
