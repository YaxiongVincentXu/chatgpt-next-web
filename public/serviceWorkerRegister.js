if ("serviceWorker" in navigator) {
  window.addEventListener("DOMContentLoaded", async () => {
    try {
      const registration =
        await navigator.serviceWorker.register("/serviceWorker.js");
      if (!registration) return;
      window._SW_ENABLED = true;
    } catch {
      // Private browsing or browser policy may disable local attachment storage.
      window._SW_ENABLED = false;
    }
  });
}
