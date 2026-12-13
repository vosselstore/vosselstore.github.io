// VOSSEL · tienda v2 (dirección B · Archivo Cinético) · datos, carrito y WhatsApp.
// Orden de datos (CLAUDE.md: lo público sale SOLO de `releases`):
//   1. ?preview=1 con sesión de administrador → get_preview (borrador). Sin sesión → publicación.
//   2. localhost: localStorage «vossel.devSnapshot» si existe.
//   3. La última publicación (tabla `releases`).
//   4. Solo en localhost y si la publicación no tiene productos: dev/catalog-borrador.json (sin precios ni tallas).
import { SUPABASE_URL, SUPABASE_KEY, SUPABASE_JS, WHATSAPP_NUMBER, SITE_ROOT, imageUrl, money, esc } from "./config.js";
export { esc };

const IS_LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
const CART_KEY = "vossel.cart.v1";
const params = new URLSearchParams(location.search);
export const PREVIEW = params.has("preview");

export const S = { settings: {}, categories: [], products: [], cart: [], mode: "release", releaseAt: null };
export const get = (path, fb = "") => path.split(".").reduce((o, k) => (o && o[k] !== undefined && o[k] !== null ? o[k] : undefined), S.settings) ?? fb;
export const currency = () => get("store.currency", "MXN");
export const fmt = n => money(n, currency());

async function loadPreview() {
  try {
    const { createClient } = await import(SUPABASE_JS);
    const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { S.mode = "preview-nosession"; return null; }
    const all = params.get("all") === "1";
    const { data, error } = await sb.rpc("get_preview", { include_drafts: all });
    if (error) throw error;
    S.mode = all ? "preview-all" : "preview"; return data;
  } catch (e) { console.warn("[vossel] vista previa no disponible:", e.message); S.mode = "preview-error"; return null; }
}
export async function loadCatalog() {
  let snap = PREVIEW ? await loadPreview() : null;
  if (!snap && IS_LOCAL && !PREVIEW) { const dev = localStorage.getItem("vossel.devSnapshot"); if (dev) { try { snap = JSON.parse(dev); S.mode = "dev"; } catch {} } }
  let failed = null;
  if (!snap) try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/releases?select=id,published_at,snapshot&order=id.desc&limit=1`, { headers: { apikey: SUPABASE_KEY, Accept: "application/json" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const rows = await r.json(); if (rows[0]) { snap = rows[0].snapshot; S.releaseAt = rows[0].published_at; }
  } catch (e) { failed = e; console.warn("[vossel] sin conexión a la publicación:", e.message); }
  if (failed && !IS_LOCAL) throw failed;
  if ((!snap || !(snap.products || []).length) && IS_LOCAL && !PREVIEW && S.mode === "release") {
    const r = await fetch(new URL("dev/catalog-borrador.json", SITE_ROOT));
    const draft = await r.json();
    snap = { settings: { ...(snap?.settings || {}), ...draft.settings } /* en local manda el borrador */, categories: draft.categories, products: draft.products };
    S.mode = "borrador";
  }
  snap ||= { settings: {}, categories: [], products: [] };
  S.settings = snap.settings || {}; S.categories = snap.categories || []; S.products = (snap.products || []).filter(p => p && p.slug && (p.images || []).length); // sin fotos no se muestra (p. ej. playeras pendientes)
  loadCart(); if (!PREVIEW) reconcileCart();
  return S;
}

export const published = () => S.products;
export const productsIn = id => published().filter(p => p.category === id || (p.collections || []).includes(id));
export const catById = id => S.categories.find(c => c.id === id);
export const realCats = () => S.categories.filter(c => (c.type || "category") === "category" && productsIn(c.id).length);
export const models = () => [...new Set(published().map(p => p.model).filter(Boolean))];
export const bySlug = slug => published().find(p => p.slug === slug);
export const priced = p => Number(p?.price) > 0;
export const hasSizes = p => Array.isArray(p?.sizes) && p.sizes.length > 0;
// Agotado: la prenda marcada como agotada, o todas sus tallas agotadas (panel → Inventario).
// "Apartar": aviso por correo cuando vuelva (tabla restock_requests; el público solo puede insertar).
export async function requestRestock({ slug, productName, size, name, email }) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/restock_requests`, { method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ product_slug: slug, product_name: productName, size: size || null, name: name.trim(), email: email.trim().toLowerCase() }) });
  if (!r.ok) throw new Error(r.status === 400 ? "Revisa tu nombre y tu correo." : "No se pudo enviar. Intenta de nuevo.");
}
export const soldOutSizes = p => (p.sizes || []).filter(s => s.available === false).map(s => s.label);
export const isSoldOut = p => p?.availability === "soldout" || (hasSizes(p) && p.sizes.every(s => s.available === false));

/* ---------- imágenes: recorte con alfa o placa (creative-direction/CUTOUTS_LOG.md) ---------- */
// Los *-detail son acercamientos con corte recto: solo dentro de placa, nunca flotando.
const ALT_FIX = { "stretchlimo-pants-back.webp": "Pants ESSENTIALS Stretch Limo, detalle de cintura" }; // la foto es frontal (ver CUTOUTS_LOG)
const NO_CUT = new Set([]); // fotos sin recorte posible (se muestran completas sobre placa)
const CUT_FOR = { "stretchlimo-pants-back.webp": "stretchlimo-pants-detail.webp" };
export function media(img, p) {
  if (!img) return null;
  const file = (img.path || "").split("/").pop();
  const isStatic = img.source !== "storage" && /^assets\/products\//.test(img.path || "");
  const cutFile = CUT_FOR[file] || file;
  const noCut = NO_CUT.has(file); // foto con corte recto (mangas fuera de cuadro): va completa sobre placa
  const plate = /-detail\.webp$/.test(cutFile) || !isStatic || noCut;
  return {
    src: isStatic && !noCut ? new URL(`assets/products/cutouts/${cutFile}`, SITE_ROOT).href : imageUrl(img),
    original: imageUrl(img),
    plate,
    alt: ALT_FIX[file] || img.alt || p?.name || "",
    origin: img.origin || ""
  };
}
export const mainMedia = p => media((p.images || [])[0], p);
export const altMedia = p => media((p.images || [])[1], p);

/* ---------- textos de producto sin inventar ---------- */
export const priceText = p => priced(p) ? fmt(p.price) : (isSoldOut(p) ? "Agotado" : "Precio por confirmar");
export const comparePrice = p => (priced(p) && Number(p.compare_at) > Number(p.price)) ? fmt(p.compare_at) : "";
export const code = (p) => `Nº ${String(published().indexOf(p) + 1).padStart(2, "0")}`;
export const availability = p => isSoldOut(p) ? "Agotado" : ({ available: "Disponible", preorder: "Sobre pedido" }[p.availability || "available"] || "Disponible");
export function shortName(p) { return (p.name || "").replace(new RegExp(`\\s*${(p.model || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "") || p.name; }

/* ---------- precio por cantidad (playeras) ----------
   price = precio de 1 a 4 piezas. price_tiers = [{min, price}] se aplica según el TOTAL de piezas del mismo tier_group en el pedido. */
export function unitPrice(base, tiers, qty) {
  let u = Number(base);
  for (const t of (tiers || []).slice().sort((a, b) => a.min - b.min)) if (qty >= t.min) u = Number(t.price);
  return u;
}
export const groupQty = (group, lines = S.cart) => group ? lines.filter(l => l.group === group).reduce((s, l) => s + l.qty, 0) : 0;
export function linePrice(l, lines = S.cart) { return l.group ? unitPrice(l.base ?? l.price, l.tiers, groupQty(l.group, lines)) : l.price; }
export const withPrices = (lines) => lines.map(l => ({ ...l, price: linePrice(l, lines) }));
export function tiersText(p) {
  if (!(p?.price_tiers || []).length || !priced(p)) return "";
  const t = p.price_tiers.slice().sort((a, b) => a.min - b.min);
  return [`1–${t[0].min - 1} PZAS ${fmt(p.price)}`, ...t.map(x => `${x.min}+ ${fmt(x.price)}`)].join(" · ");
}

/* ---------- carrito (misma lógica que la tienda) ---------- */
const listeners = new Set();
export const onCart = fn => listeners.add(fn);
function emit(newKey) { listeners.forEach(fn => fn(newKey)); }
export function lineFrom(p, size, color, qty) {
  return { key: `${p.id}|${size || ""}|${color || ""}`, id: p.id, slug: p.slug, name: p.name, brand: p.brand || "", model: p.model || "", size: size || "", color: color || "", qty, price: Number(p.price), base: Number(p.price), tiers: p.price_tiers || null, group: p.tier_group || "", image: p.images?.[0] || null };
}
function loadCart() { try { S.cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { S.cart = []; } }
function saveCart(newKey) { try { localStorage.setItem(CART_KEY, JSON.stringify(S.cart)); } catch {} emit(newKey); }
function reconcileCart() {
  S.cart = S.cart.filter(l => {
    const p = published().find(x => x.id === l.id);
    if (!p || !priced(p) || p.availability === "soldout") return false;
    if (l.size && !(p.sizes || []).some(s => s.label === l.size && s.available !== false)) return false;
    Object.assign(l, { name: p.name, slug: p.slug, brand: p.brand || "", model: p.model || "", price: Number(p.price), base: Number(p.price), tiers: p.price_tiers || null, group: p.tier_group || "", image: p.images?.[0] || null });
    return true;
  });
  saveCart();
}
export function canBuy(p) {
  if (!p) return { ok: false, why: "" };
  if (isSoldOut(p)) return { ok: false, why: "Agotado" };
  if (!priced(p)) return { ok: false, why: "Precio por confirmar" };
  return { ok: true, why: "" };
}
export function addToCart(p, size, color, qty) {
  if (!canBuy(p).ok) return null;
  const l = lineFrom(p, size, color, qty);
  const ex = S.cart.find(x => x.key === l.key);
  if (ex) ex.qty = Math.min(maxQty(ex), ex.qty + qty); else S.cart.push(l);
  saveCart(l.key); return l.key;
}
// Con precio por cantidad (mayoreo) se permiten pedidos grandes; el resto, hasta 10 piezas por línea.
export const maxQty = x => ((x?.tiers || x?.price_tiers || []).length ? 5000 : 10);
export function setQty(key, d, abs = false) { const l = S.cart.find(x => x.key === key); if (!l) return; l.qty = Math.min(maxQty(l), Math.max(1, abs ? d : l.qty + d)); saveCart(); }
export function removeLine(key) { S.cart = S.cart.filter(x => x.key !== key); saveCart(); }
export const cartCount = () => S.cart.reduce((s, l) => s + l.qty, 0);
export const cartTotal = () => S.cart.reduce((s, l) => s + linePrice(l) * l.qty, 0);
export const lineImage = l => media(l.image, l);

/* ---------- WhatsApp (igual que la tienda: nunca simula pagos) ---------- */
export function waNumber() {
  const d = String(get("whatsapp.number", WHATSAPP_NUMBER) || "").replace(/\D/g, "");
  return d.length >= 10 && d.length <= 15 ? d : null;
}
export function buildMessage(raw, isCart = false) {
  const lines = withPrices(raw);
  const out = [get("whatsapp.greeting", "Hola VOSSEL, quiero hacer este pedido:"), ""];
  lines.forEach((l, i) => {
    out.push(`${i + 1}) ${l.brand} — ${l.name}`);
    if (l.model) out.push(`   Modelo: ${l.model}`);
    const v = [l.size && `Talla: ${l.size}`, l.color && `Color: ${l.color}`].filter(Boolean).join(" · ");
    if (v) out.push(`   ${v}`);
    out.push(`   Cantidad: ${l.qty} × ${fmt(l.price)} = ${fmt(l.price * l.qty)}`);
    out.push("");
  });
  const tq = [...new Set(lines.map(l => l.group).filter(Boolean))].map(g => [g, groupQty(g, lines)]).filter(([, n]) => n >= 5);
  tq.forEach(([g, n]) => out.push(`Precio de mayoreo aplicado: ${n} ${g} en total.`));
  out.push(`${isCart ? "Total del pedido" : "Subtotal"}: ${fmt(lines.reduce((s, l) => s + l.price * l.qty, 0))} ${currency()}`);
  out.push("(Envío y forma de pago por confirmar)", "", get("whatsapp.closing", "¿Me confirman disponibilidad y forma de pago?"));
  return out.join("\n");
}
// Devuelve null si abrió WhatsApp; si no hay número, devuelve el HTML del aviso para el modal de cada prototipo.
export function whatsappOrNotice(msg) {
  const n = waNumber();
  if (n) { window.open(`https://wa.me/${n}?text=${encodeURIComponent(msg)}`, "_blank", "noopener"); return null; }
  return `<p class="m-kicker">WHATSAPP</p><h3 id="modalTitle">Aún no está configurado</h3>
    <p>El número de pedidos se está configurando. Mientras tanto, copia tu mensaje y envíalo a ${esc(get("contact.whatsapp_label", "[WhatsApp]"))}.</p>
    <label class="sr-only" for="waMsg">Mensaje del pedido</label><textarea id="waMsg" readonly>${esc(msg)}</textarea>`;
}
export function sizeGuideHTML() {
  const t = get("sizeGuide.text", "");
  return `<p class="m-kicker">Guía de tallas</p><h3 id="modalTitle">Encuentra tu talla</h3>
    ${t ? `<p>${esc(t)}</p>` : `<p>La tabla de medidas de ESSENTIALS todavía no está cargada en el panel. Escríbenos a ${esc(get("contact.whatsapp_label", "[WhatsApp]"))} con tu estatura y cómo te gusta el ajuste, y te recomendamos una talla.</p>
    <p class="m-note">Pendiente: falta agregar la guía en el panel → Configuración.</p>`}`;
}

/* ---------- reloj en vivo (settings.store.city; sin ciudad: solo fecha y hora) ---------- */
export function clock(el) {
  if (!el) return;
  const city = get("store.city", "");
  const f = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const d = new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short" });
  const tick = () => { const now = new Date(); el.textContent = `${city ? city.toUpperCase() + " · " : ""}${d.format(now).replace(".", "").toUpperCase()} · ${f.format(now)}`; };
  tick(); return setInterval(tick, 1000);
}

/* ---------- aviso de modo (vista previa, datos locales o borrador) ---------- */
export function modeBand() {
  const admin = new URL("admin/", SITE_ROOT).href;
  const msg = {
    "preview": "Vista previa — así se verá al publicar. Esto aún NO está publicado.",
    "preview-all": "Vista previa con borradores e incompletos — NO publicado.",
    "preview-nosession": `Vista previa: inicia sesión en el <a href="${admin}">panel</a> para ver el borrador. Mostrando la versión publicada.`,
    "preview-error": "No se pudo cargar la vista previa. Mostrando la versión publicada.",
    "dev": "Datos de prueba locales (solo en este navegador). Borra localStorage «vossel.devSnapshot» para volver.",
    "borrador": "Solo en este equipo · catálogo de borrador: precios, tallas y guía de tallas pendientes. Nada de esto está publicado."
  }[S.mode];
  if (!msg) return;
  const b = document.createElement("div"); b.className = "mode-band"; b.setAttribute("role", "note"); b.innerHTML = msg;
  document.body.prepend(b);
}
