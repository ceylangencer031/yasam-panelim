// YaşamPanelim Temel PWA Service Worker (Faz 0)
// Faz 6'da Web Push bildirimleri bu dosyaya entegre edilecektir.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Ağ öncelikli geçiş — kişisel finans verileri asla eski önbellekten sunulmaz.
});
