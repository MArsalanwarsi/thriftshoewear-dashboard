export async function purgeAdminRuntimeCaches() {
  if (typeof caches === "undefined") return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => !k.startsWith("serwist-precache"))
        .map((k) => caches.delete(k).catch(() => false)),
    );
  } catch {
    // Ignore storage quota or sandbox errors
  }
}
