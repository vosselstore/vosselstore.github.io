// VOSSEL · tienda v2 (dirección B · Archivo Cinético) · datos, carrito y WhatsApp.
// Orden de datos (CLAUDE.md: lo público sale SOLO de `releases`):
//   1. ?preview=1 con sesión de administrador → get_preview (borrador). Sin sesión → publicación.
//   2. localhost: localStorage «vossel.devSnapshot» si existe.
//   3. La última publicación (tabla `releases`).
//   4. Solo en localhost y si la publicación no tiene productos: dev/catalog-borrador.json (sin precios ni tallas).
import IMG_SIZES from "./img-sizes.js";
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
  S.settings = snap.settings || {}; S.categories = snap.categories || [];
  // Sin fotos no se muestra. Orden estable: primero lo disponible, después lo agotado (en todas las vistas).
  S.products = (snap.products || []).filter(p => p && p.slug && (p.images || []).length).sort((a, b) => isSoldOut(a) - isSoldOut(b));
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
export const inStock = p => !isSoldOut(p);
// Categoría con piezas publicadas pero ninguna disponible (panel → Configuración decide si se marca o se oculta en el menú).
export const catSoldOut = id => { const l = productsIn(id); return l.length > 0 && !l.some(inStock); };

/* ---------- imágenes: recorte con alfa o placa (creative-direction/CUTOUTS_LOG.md) ---------- */
// Los *-detail son acercamientos con corte recto: solo dentro de placa, nunca flotando.
const ALT_FIX = { "stretchlimo-pants-back.webp": "Pants ESSENTIALS Stretch Limo, detalle de cintura" }; // la foto es frontal (ver CUTOUTS_LOG)
const NO_CUT = new Set([]); // fotos sin recorte posible (se muestran completas sobre placa)
const CUT_FOR = { "stretchlimo-pants-back.webp": "stretchlimo-pants-detail.webp" };
// Recortes: tamaño real y versión ligera de 400 px (solo reducida, nunca ampliada) para tarjetas.
function cutSet(file) {
  const wh = IMG_SIZES[file]; if (!wh) return {};
  const full = new URL(`assets/products/cutouts/${file}`, SITE_ROOT).href;
  return { w: wh[0], h: wh[1], srcset: wh[0] > 480 ? `${new URL(`assets/products/cutouts/400/${file}`, SITE_ROOT).href} 400w, ${full} ${wh[0]}w` : "" };
}
export function media(img, p) {
  if (!img) return null;
  const file = (img.path || "").split("/").pop();
  const isStatic = img.source !== "storage" && /^assets\/products\//.test(img.path || "");
  const cutFile = CUT_FOR[file] || file;
  const noCut = NO_CUT.has(file); // foto con corte recto (mangas fuera de cuadro): va completa sobre placa
  const plate = /-detail\.webp$/.test(cutFile) || !isStatic || noCut;
  return {
    src: isStatic && !noCut ? new URL(`assets/products/cutouts/${cutFile}`, SITE_ROOT).href : imageUrl(img),
    ...(isStatic && !noCut ? cutSet(cutFile) : {}),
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
// Código de la prenda: el SKU si el panel lo trae; si no, el identificador de la ficha en mayúsculas (estable).
export const itemCode = p => String(p?.sku || p?.slug || "").toUpperCase();
const listeners = new Set();
export const onCart = fn => listeners.add(fn);
function emit(newKey) { listeners.forEach(fn => fn(newKey)); }
export function lineFrom(p, size, color, qty) {
  return { key: `${p.id}|${size || ""}|${color || ""}`, id: p.id, slug: p.slug, code: itemCode(p), name: p.name, brand: p.brand || "", model: p.model || "", size: size || "", color: color || "", qty, price: Number(p.price), base: Number(p.price), tiers: p.price_tiers || null, group: p.tier_group || "", image: p.images?.[0] || null };
}
function loadCart() { try { S.cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { S.cart = []; } }
function saveCart(newKey) { try { localStorage.setItem(CART_KEY, JSON.stringify(S.cart)); } catch {} emit(newKey); }
function reconcileCart() {
  S.cart = S.cart.filter(l => {
    const p = published().find(x => x.id === l.id);
    if (!p || !priced(p) || p.availability === "soldout") return false;
    if (l.size && !(p.sizes || []).some(s => s.label === l.size && s.available !== false)) return false;
    Object.assign(l, { name: p.name, slug: p.slug, code: itemCode(p), brand: p.brand || "", model: p.model || "", price: Number(p.price), base: Number(p.price), tiers: p.price_tiers || null, group: p.tier_group || "", image: p.images?.[0] || null });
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

/* ---------- envío y datos del pedido ---------- */
const fee = v => { const n = Number(String(v ?? "").replace(/[^\d.]/g, "")); return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : null; };
// count = piezas del pedido (envío nacional gratis desde shipping.nationalFreeFrom piezas). 0 = vista general (ficha).
export function shipping(count = cartCount()) {
  const zone = String(get("shipping.localZone", "") || "").trim(), local = fee(get("shipping.localFee")), national = fee(get("shipping.nationalFee"));
  const freeFrom = fee(get("shipping.nationalFreeFrom")), time = String(get("shipping.quoteTime", "") || "").trim();
  const nFree = national !== null && freeFrom > 0 && count >= freeFrom;
  const note = national > 0 && freeFrom > 0 ? (nFree ? `por llevar ${freeFrom} piezas o más` : `gratis desde ${freeFrom} piezas`) : "";
  const opts = [];
  if (zone || local !== null) opts.push({ id: "local", label: zone ? `Entrega local en ${zone}` : "Entrega local", fee: local, note: "" });
  opts.push({ id: "envio", label: "Envío nacional", fee: nFree ? 0 : national, note });
  const rates = opts.filter(o => o.fee !== null);
  const price = o => `${o.fee === 0 ? "gratis" : fmt(o.fee)}${o.note ? ` (${o.note})` : ""}`;
  const summary = rates.length ? rates.map(o => `${o.id === "local" ? (zone ? zone.split(",")[0] : "Local") : "Nacional"} ${price(o)}`).join(" · ")
    : time ? `Te confirmamos el costo exacto en menos de ${time}` : "Se confirma por WhatsApp";
  return { opts, rates: rates.length > 0, summary, hasLocal: opts.length > 1, price };
}
// Entrega elegida en la bolsa; sin elección, se cuenta el envío nacional (la mayoría de pedidos es fuera de la zona local).
export const deliveryChoice = (sh = shipping()) =>
  sh.opts.find(o => o.id === buyer.delivery && o.fee !== null) || sh.opts.find(o => o.id === "envio" && o.fee !== null) || null;
// Datos opcionales del comprador (se guardan solo en este navegador).
const BUYER_KEY = "vossel.buyer.v1";
export const buyer = (() => { try { return JSON.parse(localStorage.getItem(BUYER_KEY) || "{}"); } catch { return {}; } })();
export const saveBuyer = () => { try { localStorage.setItem(BUYER_KEY, JSON.stringify(buyer)); } catch {} };
// Temporada: cada promoción se activa por separado en el panel (y requiere la temporada activa, salvo la barra de volumen).
export const promo = {
  tierBar: () => !!get("season.tierBar"),
  giftWrap: () => !!(get("season.christmas") && get("season.giftWrap")),
  deadline: () => get("season.christmas") ? String(get("season.shipDeadline", "") || "").trim() : "",
  exchange: () => get("season.christmas") ? String(get("season.exchangeUntil", "") || "").trim() : "",
  deposit: () => !!(get("season.christmas") && get("season.deposit")),
};
// Progreso del precio por volumen por grupo: "Agrega 2 hoodies más y paga $550 c/u".
export function tierProgress(lines = S.cart) {
  const groups = [...new Set(lines.map(l => l.group).filter(Boolean))];
  return groups.map(g => {
    const l = lines.find(x => x.group === g), q = groupQty(g, lines), tiers = (l.tiers || []).slice().sort((a, b) => a.min - b.min);
    if (!tiers.length) return null;
    const next = tiers.find(t => t.min > q), cur = [...tiers].reverse().find(t => t.min <= q);
    const one = n => n === 1 ? g.split(" ").map(w => w.replace(/s$/, "")).join(" ") : g; // "hoodies cerradas" → "hoodie cerrada"
    return next ? { g, q, goal: next.min, done: false, text: `Agrega ${next.min - q} ${one(next.min - q)} más y paga ${fmt(next.price)} c/u` }
                : { g, q, goal: q, done: true, text: `Precio por volumen aplicado: ${fmt(cur.price)} c/u en ${g}` };
  }).filter(Boolean);
}

/* ---------- WhatsApp (igual que la tienda: nunca simula pagos) ---------- */
export function waNumber() {
  const d = String(get("whatsapp.number", WHATSAPP_NUMBER) || "").replace(/\D/g, "");
  return d.length >= 10 && d.length <= 15 ? d : null;
}
export function buildMessage(raw, isCart = false) {
  const lines = withPrices(raw);
  // Temporada navideña: encabezado, pinos en cada pieza y cierre festivo (textos editables en el panel → Textos).
  const xmas = !!get("season.christmas"), xHead = xmas ? String(get("season.waHeader", "")).trim() : ""; // sin encabezado hasta que haya promociones
  const xFoot = xmas ? (String(get("season.waFooter", "")).trim() || "🎁✨ ¡Felices fiestas! ✨🎁") : "";
  const out = [...(xHead ? [xHead, ""] : []), get("whatsapp.greeting", "Hola VOSSEL, quiero hacer este pedido:"), ""];
  lines.forEach((l, i) => {
    out.push(`${xmas ? "🎄 " : ""}${i + 1}) ${l.brand} — ${l.name}`);
    if (l.code) out.push(`   Código: ${l.code}`);
    if (l.model) out.push(`   Modelo: ${l.model}`);
    const v = [l.size && `Talla: ${l.size}`, l.color && `Color: ${l.color}`].filter(Boolean).join(" · ");
    if (v) out.push(`   ${v}`);
    out.push(`   Cantidad: ${l.qty} × ${fmt(l.price)} = ${fmt(l.price * l.qty)}`);
    out.push("");
  });
  const tq = [...new Set(lines.map(l => l.group).filter(Boolean))].map(g => [g, groupQty(g, lines)]).filter(([, n]) => n >= 5);
  tq.forEach(([g, n]) => out.push(`Precio de mayoreo aplicado: ${n} ${g} en total.`));
  const sh = shipping(lines.reduce((n, l) => n + l.qty, 0)), opt = isCart ? deliveryChoice(sh) : null;
  const sub = lines.reduce((s, l) => s + l.price * l.qty, 0), shipFee = opt && opt.fee !== null ? opt.fee : null;
  if (shipFee !== null) out.push(`Subtotal: ${fmt(sub)} ${currency()}`, `Envío: ${shipFee === 0 ? "gratis" : fmt(shipFee)}`);
  out.push(`${isCart ? "Total del pedido" : "Subtotal"}: ${fmt(sub + (shipFee || 0))} ${currency()}`);
  if (isCart) {
    const data = [buyer.name && `Nombre: ${buyer.name}`, buyer.place && `Ciudad o código postal: ${buyer.place}`,
      opt && `Entrega: ${opt.label}${opt.fee !== null ? ` (${opt.fee === 0 ? "gratis" : fmt(opt.fee)})` : ""}${opt.id === "local" ? " · lugar y hora por acordar" : ""}`,
      promo.giftWrap() && buyer.gift && "Envolver para regalo: sí (gratis)", promo.giftWrap() && buyer.gift && buyer.note && `Dedicatoria: "${buyer.note}"`].filter(Boolean);
    if (data.length) out.push("", "Mis datos:", ...data.map(x => `   ${x}`), "");
  }
  out.push(opt && opt.fee !== null ? "(Forma de pago por confirmar)" : "(Envío y forma de pago por confirmar)", "", get("whatsapp.closing", "¿Me confirman disponibilidad y forma de pago?"), ...(xFoot ? ["", xFoot] : []));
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
// Guía de tallas. Nunca muestra textos internos: con tabla (texto o imagen) la enseña; sin tabla, ofrece ayuda por WhatsApp.
// La frase de corte oversize solo aparece si el cliente lo confirmó en el panel (sizeGuide.oversize).
export function sizeGuideHTML(p) {
  const t = String(get("sizeGuide.text", "") || "").trim(), im = String(get("sizeGuide.image", "") || "").trim();
  const table = (im ? `<img class="m-guide-img" src="${esc(/^(https?:)?\/\//.test(im) ? im : new URL(im.replace(/^\//, ""), SITE_ROOT).href)}" alt="Tabla de medidas">` : "")
    + (t ? t.split(/\n{2,}/).map(par => `<p>${esc(par).replace(/\n/g, "<br>")}</p>`).join("") : "");
  return `<p class="m-kicker">Guía de tallas</p><h3 id="modalTitle">Encuentra tu talla</h3>
    ${table || (get("sizeGuide.oversize") && p?.brand === "ESSENTIALS" ? `<p>¿Dudas con tu talla? ESSENTIALS tiene corte oversize.</p>` : `<p>¿Dudas con tu talla? Te ayudamos a elegirla.</p>`)}
    <button class="btn-buy" type="button" id="askSize"><span data-label>Pregúntanos tu talla por WhatsApp</span></button>
    <p class="m-note">Escríbenos tu estatura y tu peso aproximados${p ? ` y te recomendamos una talla de ${esc(p.name)}` : " y te recomendamos una talla"}.</p>`;
}
export const sizeQuestion = p => `Hola VOSSEL, ¿qué talla me recomiendan${p ? ` en ${p.name}` : ""}?\nMido: ___ cm\nPeso aproximado: ___ kg`;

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
