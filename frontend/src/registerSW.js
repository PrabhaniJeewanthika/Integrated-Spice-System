/**
 * Register the service worker for PWA / offline support.
 * Only active in production builds (process.env.NODE_ENV === 'production').
 */
export function registerSW() {
  if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          // Check for updates every hour
          setInterval(() => reg.update(), 3_600_000);
        })
        .catch((err) => {
          console.error("SW registration failed:", err);
        });
    });
  }
}
