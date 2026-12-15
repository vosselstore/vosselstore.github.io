// VOSSEL · medición (GoatCounter: gratis, sin cookies ni datos personales).
// APAGADA por defecto: solo funciona si en el panel → Configuración → Medición se activa y se escribe el código
// de GoatCounter (tu-codigo en tu-codigo.goatcounter.com). Activarla requiere la aprobación del cliente.
// No carga scripts externos: envía cada conteo a /count de GoatCounter con una imagen de 1 px o sendBeacon.
import { get } from "./data.js";

const code = () => String(get("analytics.goatcounter", "") || "").trim().toLowerCase();
export const analyticsOn = () => !!get("analytics.enabled") && /^[a-z0-9-]{2,40}$/.test(code()) && !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

function send(params) {
  if (!analyticsOn()) return;
  const q = new URLSearchParams({ ...params, rnd: Math.random().toString(36).slice(2, 8) });
  if (document.referrer && !params.e) q.set("r", document.referrer);
  const url = `https://${code()}.goatcounter.com/count?${q}`;
  if (navigator.sendBeacon) navigator.sendBeacon(url); else new Image().src = url;
}
// Página vista: la ruta de la tienda (#/shop → /shop, #/p/hoodie-ss22 → /p/hoodie-ss22).
export const trackView = () => send({ p: "/" + (location.hash.replace(/^#\/?/, "") || ""), t: document.title });
// Eventos: anadir-a-la-bolsa, comprar-por-whatsapp, iniciar-pedido, instagram.
export const track = (name, label = "") => send({ p: name, t: label || name, e: "true" });

export function initAnalytics() {
  if (!analyticsOn()) return;
  trackView();
  addEventListener("hashchange", () => setTimeout(trackView, 50)); // después de que cambie el título
  document.addEventListener("click", e => { if (e.target.closest('a[href*="instagram.com"]')) track("instagram"); });
}
