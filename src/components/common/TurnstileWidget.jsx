"use client";

import { useEffect, useRef } from "react";

const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let turnstileLoadPromise = null;

function loadTurnstileScript() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile?.render) return Promise.resolve();
  if (turnstileLoadPromise) return turnstileLoadPromise;

  turnstileLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[data-turnstile-script="true"], script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]',
    );

    if (existing) {
      if (window.turnstile?.render) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          turnstileLoadPromise = null;
          reject(new Error("Failed to load Cloudflare Turnstile"));
        },
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.setAttribute("data-turnstile-script", "true");
    script.onload = () => resolve();
    script.onerror = () => {
      turnstileLoadPromise = null;
      reject(new Error("Failed to load Cloudflare Turnstile"));
    };
    document.head.appendChild(script);
  });

  return turnstileLoadPromise;
}

export const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();

/**
 * Explicit SPA wrapper for Cloudflare Turnstile on dashboard auth forms.
 */
export default function TurnstileWidget({
  action = "dashboard_login",
  theme = "auto",
  size = "flexible",
  resetSignal = 0,
  onTokenChange,
  onLoadError,
  className = "",
}) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onTokenChange);
  const onLoadErrorRef = useRef(onLoadError);
  const prevResetRef = useRef(resetSignal);

  useEffect(() => {
    onTokenRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    onLoadErrorRef.current = onLoadError;
  }, [onLoadError]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !containerRef.current) return undefined;

    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile?.render) return;

        if (widgetIdRef.current !== null) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // Ignore stale widget cleanup errors
          }
          widgetIdRef.current = null;
        }

        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          theme,
          size,
          callback: (token) => {
            onTokenRef.current?.(typeof token === "string" ? token : "");
          },
          "expired-callback": () => {
            onTokenRef.current?.("");
          },
          "error-callback": () => {
            onTokenRef.current?.("");
          },
          "timeout-callback": () => {
            onTokenRef.current?.("");
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          onTokenRef.current?.("");
          onLoadErrorRef.current?.();
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore unmount cleanup errors
        }
        widgetIdRef.current = null;
      }
    };
  }, [action, theme, size]);

  useEffect(() => {
    if (prevResetRef.current === resetSignal) return;
    prevResetRef.current = resetSignal;
    onTokenRef.current?.("");
    if (widgetIdRef.current !== null && window.turnstile?.reset) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors if widget unmounted concurrently
      }
    }
  }, [resetSignal]);

  if (!TURNSTILE_SITE_KEY) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      data-turnstile-action={action}
      className={`min-h-[66px] w-full overflow-hidden ${className}`.trim()}
    />
  );
}
