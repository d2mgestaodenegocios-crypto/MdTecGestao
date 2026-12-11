// Permite instalar o totem como app. Não guarda nada em cache:
// o cardápio e os pedidos sempre vêm atualizados do servidor.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
