export const formatCurrency = (value, currency = "PKR") =>
  new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

export const formatDate = (value, { fallback = "Not set" } = {}) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
};

export const formatBytes = (bytes) => {
  const num = Number(bytes) || 0;
  if (num <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let idx = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(num) / Math.log(1024))));
  let val = num / Math.pow(1024, idx);
  if (Number(val.toFixed(1)) >= 1024 && idx < units.length - 1) {
    idx += 1;
    val = num / Math.pow(1024, idx);
  }
  return `${Number(val.toFixed(1))} ${units[idx]}`;
};

export const getErrorMessage = (err, fallback = "Something went wrong") =>
  err?.data?.message || err?.response?.data?.message || err?.message || fallback;

export async function copyWithToast(text, label = "Copied to clipboard", toastFn) {
  if (!text || typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(String(text));
    toastFn?.success?.(label);
    return true;
  } catch {
    toastFn?.error?.("Failed to copy to clipboard");
    return false;
  }
}

export const humanize = (value) => {
  if (value === undefined || value === null || value === "") return "Not set";
  return String(value).replaceAll("_", " ");
};

export const readPath = (item, path) =>
  String(path)
    .split(".")
    .reduce((value, key) => value?.[key], item);

export const shortId = (value) => (value ? String(value).slice(-6).toUpperCase() : "NA");

export const toDateInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

export const userDisplayName = (user, fallback = "Staff Member") =>
  user?.displayName ||
  `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
  user?.name ||
  user?.email ||
  fallback;

export const userInitials = (user, fallback = "AD") => {
  const name = userDisplayName(user, "");
  if (!name) return fallback;
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || fallback
  );
};
