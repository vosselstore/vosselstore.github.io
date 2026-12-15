// VOSSEL · tienda pública v3 "Casa" (13-dic-2026): estructura y ritmo de las tiendas de moda grandes
// (Fear of God / ESSENTIALS, Kith, COS, Aimé Leon Dore): foto grande, fondo blanco, Inter limpia, botones redondeados
// y movimiento discreto. Conserva todas las funciones de VOSSEL_WEB_SPEC.md §6. Respaldos: VOSSEL_WEB_backup_2026-12-13/.
import { S, get, esc, fmt, loadCatalog, published, productsIn, catById, realCats, models, bySlug, mainMedia, altMedia, media,
  priceText, priced, comparePrice, availability, isSoldOut, inStock, catSoldOut, requestRestock, soldOutSizes, shortName, modeBand, canBuy, PREVIEW, shipping, promo } from "./data.js";
import { gsap, ST, reduce, $, $$, smooth, toTop, lockScroll, trap } from "./motion.js";
import OG_SLUGS from "./og-slugs.js";
import { initAnalytics } from "./analytics.js";
import { snow, snowCap, xmasDeco } from "./snow.js";
import { mountShell, openModal, toast, bindBuy, sizesHTML, buyButtonsHTML } from "./shell.js";

const VIEW = $("#view");
// Enlaces de correo de Supabase (confirmación / recuperación) → panel
if (/access_token=|error_description=|type=recovery|type=signup/.test(location.hash)) location.replace(new URL("../../admin/", import.meta.url).href + location.hash);
const HERO_SLUG = "hoodie-light-oatmeal";   // si no hay foto con modelo, el hero usa esta prenda
const FEATURE_SLUG = "hoodie-stretch-limo"; // "La pieza"
const href = p => `#/p/${encodeURIComponent(p.slug)}`;
const cap = s => { const t = String(s || "").toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const logo = (cls = "") => `<svg class="logo ${cls}" viewBox="0 0 429.69 77.85" aria-hidden="true"><use href="#logotipo"/></svg>`;

/* ============================ piezas ============================ */
const sizeAttrs = (m, sizes) => `${m.srcset ? ` srcset="${esc(m.srcset)}" sizes="${sizes}"` : ""}${m.w ? ` width="${m.w}" height="${m.h}"` : ""}`;
function img(m, { cls = "", eager = false, sizes = "(max-width: 899px) 50vw, 25vw" } = {}) {
  if (!m) return "";
  return `<img class="${cls} ${m.plate ? "is-plate-img" : ""}" src="${esc(m.src)}"${sizeAttrs(m, sizes)} alt="${esc(m.alt)}" ${eager ? `fetchpriority="high"` : `loading="lazy" decoding="async"`}>`;
}
function card(p) {
  const a = mainMedia(p), b = altMedia(p);
  const out = isSoldOut(p);
  return `<a class="card ${out ? "is-out" : ""}" href="${href(p)}" data-reveal>
    <span class="card-media ${a?.plate ? "is-plate" : ""}">${out ? `<span class="card-badge">Agotado</span>` : ""}${img(a, { cls: "card-img" })}${b ? img(b, { cls: "card-img card-alt" }) : ""}</span>
    <span class="card-info"><span class="card-brand">${esc(p.brand || "")}</span><span class="card-name">${esc(p.name)}</span><span class="card-price">${out ? "Agotado" : esc(priceText(p))}</span></span>
  </a>`;
}
const secHead = (title, link = "", linkText = "") => `<div class="sec-head" data-reveal><h2 class="sec-title">${esc(title)}</h2>${link ? `<a class="link-u" href="${link}">${esc(linkText)}</a>` : ""}</div>`;
// Tabla de precios por cantidad (playeras): price = 1 a (primer mínimo − 1) piezas; price_tiers = mayoreo.
function tiersHTML(p) {
  const t = (p.price_tiers || []).slice().sort((a, b) => a.min - b.min);
  if (!t.length || !priced(p)) return "";
  const rows = [[`1–${t[0].min - 1} piezas`, p.price], ...t.map((x, i) => [t[i + 1] ? `${x.min}–${t[i + 1].min - 1} piezas` : `${x.min} o más`, x.price])];
  return `<div class="pdp-tiers"><p>Precio por pieza según el total de ${esc(p.tier_group || "piezas")} de tu pedido (puedes mezclar modelos, colores y tallas).</p>
    <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join("")}</dl></div>`;
}
// Instagram y WhatsApp como enlaces cuando ya hay datos reales; los marcadores [..] quedan como texto.
const igLink = v => { const h = String(v || "").trim().replace(/^@/, ""); return /^[\w.]+$/.test(h) ? `<a href="https://instagram.com/${h}" target="_blank" rel="noopener">@${esc(h)}</a>` : esc(v || "[@usuario]"); };
const waLink = v => { const n = String(get("whatsapp.number", "") || "").replace(/\D/g, ""); return n ? `<a href="https://wa.me/${n}" target="_blank" rel="noopener">${esc(v || n)}</a>` : esc(v || "[WhatsApp]"); };
const money = v => fmt(v).replace(/\.00(?!\d)/, "");
// Lo más barato disponible de una categoría (para "Comprar hoodies desde $650"); 0 si no hay precio.
const fromPrice = id => { const v = productsIn(id).filter(p => inStock(p) && priced(p)).map(p => Number(p.price)); return v.length ? Math.min(...v) : 0; };
// Precio por volumen real (price_tiers), por grupo: "3 o más hoodies cerradas: $550 c/u".
function volumeFacts() {
  const g = {};
  for (const p of published().filter(inStock)) {
    const t = (p.price_tiers || []).slice().sort((a, b) => a.min - b.min)[0]; if (!t || !p.tier_group) continue;
    const x = g[p.tier_group] ||= { min: t.min, prices: [] }; x.min = Math.min(x.min, t.min); x.prices.push(Number(t.price));
  }
  return Object.entries(g).map(([name, x]) => { const lo = Math.min(...x.prices); return `${x.min} o más ${name}: ${x.prices.every(v => v === lo) ? "" : "desde "}${money(lo)} c/u`; });
}
const waHref = (text = "Hola VOSSEL") => { const n = String(get("whatsapp.number", "") || "").replace(/\D/g, ""); return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ""; };
// Texto del panel: vacío = no se muestra. Párrafos separados por una línea en blanco.
const txt = k => String(get(k, "") || "").trim();
// Párrafos del panel: una línea corta sin punto final seguida de texto = subtítulo; líneas que empiezan con «•» o «-» = lista.
const paras = (t, h = "h2") => t ? t.split(/\n{2,}/).map(par => { const ls = par.split("\n"); let out = "", ul = [], txt = [];
  const flush = () => { if (txt.length) out += `<p>${txt.map(esc).join("<br>")}</p>`; if (ul.length) out += `<ul>${ul.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; txt = []; ul = []; };
  ls.forEach((l, k) => { const b = l.match(/^\s*[•\-–]\s+(.*)/);
    if (k === 0 && ls.length > 1 && !b && l.length <= 48 && !/[.:;!?]$/.test(l.trim())) { out += `<${h}>${esc(l.trim())}</${h}>`; return; }
    if (b) { if (txt.length) { out += `<p>${txt.map(esc).join("<br>")}</p>`; txt = []; } ul.push(b[1]); } else { if (ul.length) { out += `<ul>${ul.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; ul = []; } txt.push(l); } });
  flush(); return out; }).join("") : "";
// Páginas de ayuda y políticas (panel → Textos → Páginas). Una página vacía no existe en la tienda.
const PAGES = [
  { id: "como-comprar", key: "howto", title: "Cómo comprar", always: true },
  { id: "envios", key: "envios", title: "Envíos" },
  { id: "cambios", key: "cambios", title: "Cambios y devoluciones" },
  { id: "pagos", key: "pagos", title: "Pagos" },
  { id: "privacidad", key: "privacidad", title: "Aviso de privacidad" }];
const pageOn = pg => pg.always || !!txt(`pages.${pg.key}.text`);
const pageTitle = pg => txt(`pages.${pg.key}.title`) || pg.title;
const mailLink = v => /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(v || "").trim()) ? `<a href="mailto:${esc(String(v).trim())}">${esc(String(v).trim())}</a>` : esc(v || "[correo]");
function soonSection() {
  const ig = get("contact.instagram", "[@usuario]"), wa = get("contact.whatsapp_label", "[WhatsApp]");
  return `<section class="soon" aria-labelledby="soonT"><div class="soon-in" data-reveal>
    <h2 class="soon-title" id="soonT">${esc(get("comingSoon.title", "Más productos, muy pronto."))}</h2>
    <p class="soon-text">${esc(get("comingSoon.text", "Mantente al tanto."))} Las nuevas referencias se anuncian primero en Instagram ${igLink(ig)} y por WhatsApp ${waLink(wa)}.</p>
    <a class="btn btn-light" href="#/about">Contacto</a>
  </div></section>`;
}

/* ============================ vistas ============================ */
function viewHome() {
  const ps = published();
  const avail = ps.filter(inStock);
  // Prenda del hero y "La pieza": se eligen en el panel → Textos → Página de inicio (si no, las de siempre).
  const heroP = bySlug(get("home.heroSlug", "") || HERO_SLUG) || avail[0] || ps[0];
  const featPick = bySlug(get("home.featureSlug", "") || FEATURE_SLUG);
  const feat = featPick && inStock(featPick) ? featPick : (avail[1] || avail[0]);
  // Foto con modelo (settings.home.model = { src, alt, credit }, recortada). Sin ella, la prenda.
  const model = get("home.model", null);
  const hm = model?.src ? { src: model.src, alt: model.alt || "", credit: model.credit || "" } : (heroP ? mainMedia(heroP) : null);
  const h = get("home", {});
  const hideOut = get("nav.soldOutCats", "mark") === "hide";
  const cats = realCats().filter(c => productsIn(c.id).length && !(hideOut && catSoldOut(c.id)));
  const ctaCats = cats.filter(c => !catSoldOut(c.id)); // los botones del hero llevan solo a lo que se puede comprar
  const season = get("season.christmas") ? get("season.label", "Edición de temporada") : "";
  const fm = feat && mainMedia(feat), fd = feat && altMedia(feat);
  // Regalos: bloque propio (no otra cuadrícula de las mismas prendas). Solo con temporada activa y contenido real.
  const giftFacts = get("season.christmas") ? volumeFacts() : [];
  const giftText = get("season.christmas") ? String(get("season.gifts_text", "") || "").trim() : "";
  const about = get("about.text", "");
  return `
  <section class="hero ${model?.src ? "has-model" : "has-product"}${get("season.christmas") ? " is-xmas" : ""}" aria-labelledby="heroT">
    <div class="hero-mark" aria-hidden="true">${logo()}${get("season.christmas") ? snowCap() : ""}</div>
    ${get("season.christmas") ? xmasDeco() : ""}
    ${hm ? `<figure class="hero-figure"><img src="${esc(hm.src)}" alt="${esc(hm.alt)}" fetchpriority="high">${hm.credit ? `<figcaption>${esc(hm.credit)}</figcaption>` : ""}</figure>` : ""}
    <div class="hero-copy">
      <p class="kicker">${esc(season || "ESSENTIALS · Selección VOSSEL")}</p>
      <h1 class="hero-title" id="heroT">${esc(h.title || "Lo esencial, con presencia.")}</h1>
      ${h.text ? `<p class="hero-lead">${esc(h.text)}</p>` : ""}
      <div class="hero-ctas">${ctaCats.slice(0, 3).map((c, k) => { const fp = fromPrice(c.id);
        return k === 0 ? `<a class="btn btn-dark hero-buy" href="#/c/${c.id}">Comprar ${esc(String(c.name).toLowerCase())}${fp ? ` desde ${money(fp)}` : ""}</a>` : `<a class="btn btn-outline" href="#/c/${c.id}">${esc(cap(c.name))}</a>`; }).join("")}<a class="btn btn-outline" href="#/shop">${esc(cap(h.cta || "Ver todo"))}</a></div>
    </div>
  </section>

  ${cats.length ? `<section class="cats" aria-label="Categorías"><div class="cats-grid">${cats.map(c => { const list = productsIn(c.id), ok = list.filter(inStock), out = !ok.length; const m = mainMedia(ok[0] || list[0]);
    return `<a class="cat ${out ? "is-out" : ""}" href="#/c/${c.id}" data-reveal><span class="cat-media ${m?.plate ? "is-plate" : ""}">${out ? `<span class="card-badge">Agotado</span>` : ""}${img(m)}</span>
      <span class="cat-info"><span class="cat-name">${esc(cap(c.name))}</span><span class="cat-n">${out ? "Agotado por ahora · Avísame cuando vuelva" : `${ok.length} ${ok.length === 1 ? "pieza" : "piezas"} · Ver todo`}</span></span></a>`; }).join("")}</div></section>` : ""}

  <section class="sel">
    ${secHead("Selección", "#/shop", `Ver todo (${avail.length})`)}
    <div class="grid">${avail.filter(x => x !== feat).slice(0, 8).map(card).join("")}</div>
  </section>

  ${feat ? `<section class="feature" aria-labelledby="featT">
    <div class="feature-media" data-reveal>
      <span class="feature-tile ${fm?.plate ? "is-plate" : ""}">${img(fm, { sizes: "(max-width: 899px) 100vw, 50vw" })}</span>
      ${fd ? `<span class="feature-tile is-small ${fd.plate ? "is-plate" : ""}">${img(fd)}</span>` : ""}
    </div>
    <div class="feature-copy" data-reveal>
      <p class="kicker">La pieza</p>
      <h2 class="feature-title" id="featT">${esc(feat.name)}</h2>
      <p class="feature-text">${esc(feat.description || `${feat.brand || ""}${feat.model ? " · " + feat.model : ""}. Revisada por VOSSEL antes de llegar a ti.`)}</p>
      <p class="feature-price">${esc(priceText(feat))}</p>
      <a class="btn btn-dark" href="${href(feat)}">Ver la pieza</a>
    </div>
  </section>` : ""}

  ${giftFacts.length ? `<section class="gifts-band" aria-labelledby="giftsT"><div class="gifts-in" data-reveal>
    <div><h2 class="gifts-title" id="giftsT">${esc(get("season.gifts_title", "Regalos con presencia"))}</h2>${giftText ? `<p class="gifts-text">${esc(giftText)}</p>` : ""}</div>
    <div><p class="gifts-sub">Para regalar en grupo, el precio baja al sumar piezas (puedes mezclar modelos, colores y tallas):</p>
      <ul class="gifts-list">${giftFacts.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <a class="btn btn-dark" href="#/shop">Arma tu regalo</a></div>
  </div></section>` : ""}

  ${about ? `<section class="about-home" data-reveal>
    <p class="kicker">${esc(get("about.title", "Sobre VOSSEL"))}</p>
    <p class="about-quote">${esc(about)}</p>
    <a class="link-u" href="#/about">Conoce VOSSEL</a>
  </section>` : ""}

  ${soonSection()}`;
}

let shopState = { cat: "all", model: "all", color: "all", size: "all", out: false, sort: "featured", q: "", more: false };
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const colorOf = p => (p.colors || [])[0]?.name || "";
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// Búsqueda rápida (16 piezas: basta un filtro por texto). Los colores son nombres en inglés; se aceptan los básicos en español.
const SYN = { negro: "black limo", negra: "black limo", blanco: "white", blanca: "white", gris: "oatmeal heather", sudadera: "hoodie", playera: "playera tee", short: "shorts" };
const inCat = p => shopState.cat === "all" || p.category === shopState.cat || (p.collections || []).includes(shopState.cat);
const okModel = p => shopState.model === "all" || p.model === shopState.model;
const okColor = p => shopState.color === "all" || colorOf(p) === shopState.color;
const okSize = p => shopState.size === "all" || (p.sizes || []).some(s => s.label === shopState.size && s.available !== false);
const okQ = p => {
  const words = norm(shopState.q).split(/\s+/).filter(Boolean); if (!words.length) return true;
  const hay = norm(`${p.name} ${p.model} ${colorOf(p)} ${catById(p.category)?.name || ""}`);
  return words.every(w => hay.includes(w) || (SYN[w] || "").split(" ").some(x => x && hay.includes(x)));
};
const shopBase = () => published().filter(p => inCat(p) && (shopState.out || inStock(p)));
const outInView = () => published().filter(p => inCat(p) && !inStock(p)).length;
const sizesOf = list => [...new Set(list.flatMap(p => (p.sizes || []).filter(s => s.available !== false).map(s => s.label)))]
  .sort((a, b) => (SIZE_ORDER.indexOf(a) + 1 || 99) - (SIZE_ORDER.indexOf(b) + 1 || 99));
// Filtros que existen en la vista actual (y que se cruzan entre sí): nunca llevan a una página vacía.
function facets() {
  const calc = () => { const b = shopBase();
    return { ms: [...new Set(b.filter(p => okColor(p) && okSize(p)).map(p => p.model).filter(Boolean))].sort(),
             cs: [...new Set(b.filter(p => okModel(p) && okSize(p)).map(colorOf).filter(Boolean))].sort(),
             ss: sizesOf(b.filter(p => inStock(p) && okModel(p) && okColor(p))) }; }; // tallas: solo de lo disponible
  const r = calc();
  if (shopState.model !== "all" && !r.ms.includes(shopState.model)) shopState.model = "all";
  if (shopState.color !== "all" && !r.cs.includes(shopState.color)) shopState.color = "all";
  if (shopState.size !== "all" && !r.ss.includes(shopState.size)) shopState.size = "all";
  return calc();
}
const priceOf = p => priced(p) ? Number(p.price) : Infinity;
function filtered() {
  const list = shopBase().filter(p => okModel(p) && okColor(p) && okSize(p) && okQ(p));
  if (shopState.sort === "asc") list.sort((a, b) => priceOf(a) - priceOf(b));
  if (shopState.sort === "desc") list.sort((a, b) => (priceOf(b) === Infinity ? -1 : priceOf(b)) - (priceOf(a) === Infinity ? -1 : priceOf(a)));
  return list.sort((a, b) => isSoldOut(a) - isSoldOut(b)); // lo agotado siempre al final
}
const shopNoun = n => !shopState.out && outInView() ? (n === 1 ? "disponible" : "disponibles") : (n === 1 ? "pieza" : "piezas");
function filtersHTML() {
  const { ms, cs, ss } = facets(), nOut = outInView();
  const pill = (f, v, label) => `<button class="pill" type="button" data-f="${f}" data-v="${esc(v)}" aria-pressed="${shopState[f] === v}">${esc(label)}</button>`;
  const group = (f, label, vals) => vals.length > 1 ? `<div class="pills pills-soft" role="group" aria-label="${label}"><span class="pills-label">${label}</span>${vals.map(v => pill(f, v, v)).join("")}</div>` : "";
  const nOn = ["model", "color", "size"].filter(f => shopState[f] !== "all").length + (shopState.out && !(shopState.cat !== "all" && catSoldOut(shopState.cat)) ? 1 : 0); // en una categoría agotada, ver agotados no es un filtro elegido
  const extra = group("model", "Modelo", ms) + group("color", "Color", cs) + group("size", "Talla", ss);
  return `<div class="pills">${pill("cat", "all", "Todo")}${realCats().map(c => pill("cat", c.id, cap(c.name))).join("")}</div>
      ${extra || nOut ? `<button class="filters-toggle" type="button" data-more aria-expanded="${shopState.more}" aria-controls="filtersExtra"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>Filtros${nOn ? ` <span class="filters-n">${nOn}</span>` : ""}</button>` : ""}
      <div class="filters-extra ${shopState.more ? "is-open" : ""}" id="filtersExtra">${extra}
      ${nOut ? `<label class="out-toggle"><input type="checkbox" data-out ${shopState.out ? "checked" : ""}><span class="switch" aria-hidden="true"></span>Mostrar agotados (${nOut})</label>` : ""}</div>`;
}
function shopBody() {
  const list = filtered();
  if (!list.length) {
    if (shopState.q) return `<div class="empty empty-out"><p class="empty-title">No encontramos «${esc(shopState.q)}».</p><p>Prueba con el tipo de prenda (hoodie, playera), el modelo (SS22, SS25) o el color.</p><button class="btn btn-outline" type="button" data-clear-q>Borrar búsqueda</button></div>`;
    if (!shopState.out && outInView()) return `<div class="empty empty-out"><p class="empty-title">Por ahora todo aquí está agotado.</p><p>Puedes ver las piezas y pedir que te avisemos cuando vuelvan.</p><button class="btn btn-outline" type="button" data-show-out>Ver agotados</button></div>`;
    return `<p class="empty">Todavía no hay piezas con esta combinación.</p>`;
  }
  return `<div class="grid">${list.map(card).join("")}</div>`;
}
function viewShop(catId) {
  if (catId !== undefined) shopState.cat = catById(catId) ? catId : "all";
  const all = shopState.cat === "all";
  const title = all ? "Shop" : cap(catById(shopState.cat).name);
  const fl = filtersHTML(), n = filtered().length;
  const opt = (v, l) => `<option value="${v}" ${shopState.sort === v ? "selected" : ""}>${l}</option>`;
  return `<section class="shop">
    <div class="shop-head"><h1 class="page-title">${esc(title)}</h1><p class="count" aria-live="polite"><span id="shopCount">${n}</span> <span id="shopNoun">${shopNoun(n)}</span></p></div>
    <div class="shop-tools">
      <label class="shop-search"><span class="sr-only">Buscar en la tienda</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" data-q placeholder="Buscar" value="${esc(shopState.q)}" autocomplete="off" enterkeyhint="search"></label>
      <label class="shop-sort"><span>Ordenar</span><select data-sort>${opt("featured", "Destacados")}${opt("asc", "Menor precio")}${opt("desc", "Mayor precio")}</select></label>
    </div>
    <div class="filters" id="filters" role="toolbar" aria-label="Filtros">${fl}</div>
    <div id="shopBody">${shopBody()}</div>
  </section>${!all && !filtered().length && !outInView() ? soonSection() : ""}`;
}

function viewProduct(slug) {
  const p = bySlug(slug); if (!p) return viewNotFound();
  const ps = published();
  const ims = (p.images || []).map(im => media(im, p));
  const cat = catById(p.category);
  const pool = ps.filter(x => x !== p && inStock(x)); // relacionados: solo lo que se puede comprar
  const rel = [...pool.filter(x => x.model === p.model), ...pool.filter(x => x.category === p.category), ...pool].filter((x, k, a) => a.indexOf(x) === k).slice(0, 4);
  const old = comparePrice(p);
  return `<section class="pdp">
    <nav class="crumbs" aria-label="Ruta"><a href="#/shop">Shop</a><span aria-hidden="true">/</span>${cat ? `<a href="#/c/${cat.id}">${esc(cap(cat.name))}</a><span aria-hidden="true">/</span>` : ""}<span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pdp-grid">
      <div class="pdp-gallery-wrap">
        <div class="pdp-gallery" id="gallery" aria-label="Fotos">${ims.map((m, k) => `<figure class="pdp-shot ${m.plate ? "is-plate" : ""}"><button type="button" class="pdp-zoom" data-zoom="${k}" aria-label="Ampliar foto ${k + 1} de ${ims.length}"><img src="${esc(m.src)}"${sizeAttrs(m, "(max-width: 899px) 100vw, 58vw")} alt="${esc(m.alt)}" ${k === 0 ? `fetchpriority="high"` : `loading="lazy"`}></button></figure>`).join("")}</div>
        ${ims.length > 1 ? `<div class="pdp-dots" aria-hidden="true">${ims.map((_, k) => `<i class="${k === 0 ? "is-on" : ""}"></i>`).join("")}</div>` : ""}
      </div>
      <div class="pdp-info" id="buy"><div class="pdp-sticky">
        <p class="pdp-brand">${esc(p.brand || "")}${p.model ? ` · ${esc(p.model)}` : ""}</p>
        <div class="pdp-head"><h1 class="pdp-title">${esc(p.name)}</h1><button type="button" class="pdp-share" data-share aria-label="Compartir ${esc(p.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7.5 8.5 12 4l4.5 4.5M5 13v6h14v-6"/></svg></button></div>
        ${priced(p) || !isSoldOut(p) ? `<p class="pdp-price">${old ? `<s>${esc(old)}</s> ` : ""}<span id="price">${esc(priceText(p))}</span></p>` : ""}
        ${tiersHTML(p)}
        <p class="pdp-avail is-${isSoldOut(p) ? "soldout" : esc(p.availability || "available")}"><i aria-hidden="true"></i>${availability(p)}</p>
        ${p.description ? `<p class="pdp-desc">${esc(p.description)}</p>` : ""}
        <div class="opt"><div class="opt-label"><span>Talla</span><button type="button" class="link-u" data-guide>Guía de tallas</button></div>${sizesHTML(p)}${!isSoldOut(p) && soldOutSizes(p).length ? `<p class="size-out">¿Tu talla está agotada? <button type="button" class="link-u" data-reserve>Avísame cuando vuelva</button></p>` : ""}</div>
        ${isSoldOut(p) ? "" : `<div class="opt"><div class="opt-label"><span>Cantidad</span></div>
          <div class="qty" role="group" aria-label="Cantidad"><button type="button" data-q="-1" aria-label="Menos">−</button>${(p.price_tiers || []).length ? `<input type="number" inputmode="numeric" min="1" max="5000" value="1" data-qty aria-label="Número de piezas">` : `<output data-qty>1</output>`}<button type="button" data-q="1" aria-label="Más">+</button></div></div>`}
        <div class="pdp-actions" id="actions">${isSoldOut(p) ? `<button class="btn-buy" type="button" data-reserve><span data-label>Avísame cuando vuelva</span></button>` : buyButtonsHTML(p)}</div>
        <p class="pdp-note">${isSoldOut(p) ? "Esta pieza está agotada. Déjanos tu nombre, talla y correo y te avisamos en cuanto vuelva." : `${p.availability === "preorder" ? "Sobre pedido: confirmamos tiempos por WhatsApp. " : ""}El pedido se confirma por WhatsApp; ahí acordamos envío y forma de pago. No se cobra nada en este sitio.`}</p>
        ${pdpPromos(p)}
        <details class="pdp-more" open><summary>Detalles</summary>
          <dl class="pdp-meta">
            <div><dt>Marca</dt><dd>${esc(p.brand || "")}</dd></div>
            ${p.model ? `<div><dt>Modelo</dt><dd>${esc(p.model)}</dd></div>` : ""}
            ${(p.colors || [])[0] ? `<div><dt>Color</dt><dd>${esc(p.colors[0].name)}</dd></div>` : ""}
            ${cat ? `<div><dt>Categoría</dt><dd>${esc(cap(cat.name))}</dd></div>` : ""}
            <div><dt>Revisión</dt><dd>Revisado por VOSSEL</dd></div>
            <div><dt>Código</dt><dd>${esc(String(p.sku || p.slug).toUpperCase())}</dd></div>
          </dl>
        </details>
        ${pdpSections(p)}
      </div></div>
    </div>
    ${rel.length ? `<div class="rel">${secHead("También te puede gustar")}<div class="grid">${rel.map(card).join("")}</div></div>` : ""}
  </section>
  <div class="buybar" id="buybar" aria-hidden="true"><span class="buybar-name">${esc(shortName(p))}<small>${esc(priceText(p))}</small></span>${isSoldOut(p) ? `<button type="button" class="btn btn-dark" data-reserve-bar tabindex="-1">Avísame</button>` : `<button type="button" class="btn btn-dark" data-add ${canBuy(p).ok ? "" : `aria-disabled="true"`} tabindex="-1">${canBuy(p).ok ? "Añadir" : esc(canBuy(p).why)}</button>`}</div>`;
}

function pdpPromos(p) {
  if (isSoldOut(p)) return "";
  const ex = promo.exchange(), wa = promo.deposit() ? waHref(`Hola VOSSEL, quiero apartar con anticipo: ${p.name}.`) : "";
  const sh = shipping(0);
  return `${ex ? `<p class="pdp-badge">Cambio de talla hasta el ${esc(ex)}</p>` : ""}
    ${sh.rates || txt("shipping.quoteTime") ? `<p class="pdp-ship"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/></svg>Envío: ${esc(sh.summary)}</p>` : ""}
    ${wa ? `<p class="pdp-deposit"><a class="link-u" href="${wa}" target="_blank" rel="noopener">Apártalo con anticipo por WhatsApp</a></p>` : ""}`;
}
// Secciones plegables de la ficha. Cada una toma el texto corto del panel (Ficha de producto) o, si no hay, el de su página.
function pdpSections(p) {
  const more = (pg, label = "Ver la política completa") => pageOn(PAGES.find(x => x.id === pg)) ? `<p><a class="link-u" href="#/${pg}">${label}</a></p>` : "";
  const sec = (title, body) => body.trim() ? `<details class="pdp-more"><summary>${title}</summary><div class="pdp-acc">${body.replace(/<(\/?)h2>/g, "<$1h4>")}</div></details>` : "";
  const sh = shipping(0), zone = txt("shipping.localZone");
  const rates = sh.rates && !txt("pdp.shipping") ? `<ul class="pdp-rates">${sh.opts.filter(o => o.fee !== null).map(o => `<li><span>${esc(o.label)}</span><span>${esc(sh.price(o))}</span></li>`).join("")}</ul>` : "";
  const video = txt("pdp.video");
  return [
    sec("Descripción y composición", paras(String(p.composition || "").trim()) + paras(txt("pdp.composition"))),
    sec("Envío", rates + paras(txt("pdp.shipping") || txt("pages.envios.text")) + (zone && !sh.rates ? `<p>Entrega local en ${esc(zone)}.</p>` : "") + (txt("pdp.shipping") ? more("envios") : "")),
    sec(txt("pdp.guarantee") ? "Cambios y garantía" : "Cambios y devoluciones", paras(txt("pdp.returns") || txt("pages.cambios.text")) + paras(txt("pdp.guarantee")) + (txt("pdp.returns") ? more("cambios") : "")),
    sec("Originalidad", paras(txt("pdp.authenticity") || txt("about.promise")) + (/^https?:\/\//.test(video) ? `<p><a class="link-u" href="${esc(video)}" target="_blank" rel="noopener">Ver el video de verificación</a></p>` : "")),
    sec("Formas de pago", paras(txt("pdp.payments") || txt("pages.pagos.text")) + (txt("pdp.payments") ? more("pagos") : "")),
  ].join("");
}

function aboutMore() {
  const promise = txt("about.promise"), steps = (get("about.steps", []) || []).filter(Boolean).slice(0, 5), loc = txt("about.location");
  const photos = (get("about.photos", []) || []).filter(Boolean).slice(0, 6);
  const step = line => { const [h, ...r] = String(line).split(/\s*[:—–]\s*/); return r.length ? [h, r.join(": ")] : ["", h]; };
  return `${promise ? `<div class="about-block" data-reveal><h2>Nuestra promesa</h2>${paras(promise)}</div>` : ""}
    ${steps.length ? `<div class="about-block" data-reveal><h2>Cómo revisamos cada pieza</h2><ol class="steps">${steps.map((l, k) => { const [h, x] = step(l); return `<li><span class="step-n">${k + 1}</span><div>${h ? `<h3>${esc(h)}</h3>` : ""}<p>${esc(x)}</p></div></li>`; }).join("")}</ol></div>` : ""}
    ${photos.length ? `<div class="about-photos" data-reveal>${photos.map(src => `<figure><img src="${esc(/^(https?:)?\/\//.test(src) ? src : src.replace(/^\//, ""))}" alt="Empaque y revisión VOSSEL" loading="lazy"></figure>`).join("")}</div>` : ""}
    ${loc ? `<p class="about-loc" data-reveal>${esc(loc)}</p>` : ""}`;
}
function viewAbout() {
  const c = get("contact", {});
  return `<section class="about">
    <div class="about-in">
      <p class="kicker">About / Contacto</p>
      <h1 class="about-title">${esc(get("about.title", "Sobre VOSSEL"))}</h1>
      <p class="about-text" data-reveal>${esc(get("about.text", ""))}</p>
      ${aboutMore()}
      <dl class="about-contact" data-reveal>
        <div><dt>Instagram</dt><dd>${igLink(c.instagram)}</dd></div>
        <div><dt>Correo</dt><dd>${mailLink(c.email)}</dd></div>
        <div><dt>WhatsApp</dt><dd>${waLink(c.whatsapp_label)}</dd></div>
      </dl>
    </div>
  </section>${soonSection()}`;
}
function viewHowTo() {
  const t = String(get("pages.howto.text", "") || "").trim(), wa = waHref("Hola VOSSEL, tengo una duda sobre cómo comprar.");
  const tiers = published().some(p => (p.price_tiers || []).length);
  const steps = [
    ["Elige tu prenda", "Escoge talla y cantidad. Si dudas con la talla, abre la guía de tallas y pregúntanos por WhatsApp."],
    ["Agrégala a la bolsa", `Puedes mezclar modelos, colores y tallas.${tiers ? " El precio por volumen se aplica solo al sumar piezas." : ""}`],
    ["Inicia tu pedido por WhatsApp", "Se abre un mensaje con tu pedido ya escrito: solo envíalo."],
    ["Confirmamos contigo", "Por WhatsApp te confirmamos disponibilidad, envío y forma de pago. En este sitio no se cobra nada."]];
  return `<section class="page">
    <h1 class="page-title">${esc(get("pages.howto.title", "") || "Cómo comprar")}</h1>
    ${t ? `<div class="page-text">${t.split(/\n{2,}/).map(par => `<p>${esc(par).replace(/\n/g, "<br>")}</p>`).join("")}</div>`
      : `<ol class="steps">${steps.map(([h, x], k) => `<li data-reveal><span class="step-n">${k + 1}</span><div><h2>${h}</h2><p>${x}</p></div></li>`).join("")}</ol>`}
    <div class="page-ctas"><a class="btn btn-dark" href="#/shop">Ir a la tienda</a>${wa ? `<a class="btn btn-outline" href="${wa}" target="_blank" rel="noopener">Pregúntanos por WhatsApp</a>` : ""}</div>
  </section>`;
}
function viewPolicy(id) {
  const pg = PAGES.find(x => x.id === id); if (!pg || !pageOn(pg)) return viewNotFound();
  const wa = waHref(`Hola VOSSEL, tengo una duda sobre ${pageTitle(pg).toLowerCase()}.`);
  return `<section class="page">
    <h1 class="page-title">${esc(pageTitle(pg))}</h1>
    <div class="page-text">${paras(txt(`pages.${pg.key}.text`))}</div>
    <div class="page-ctas"><a class="btn btn-dark" href="#/shop">Ir a la tienda</a>${wa ? `<a class="btn btn-outline" href="${wa}" target="_blank" rel="noopener">Pregúntanos por WhatsApp</a>` : ""}</div>
  </section>`;
}
function viewNotFound() { return `<section class="shop"><div class="shop-head"><h1 class="page-title">Aquí no hay nada</h1></div><p class="empty"><a class="btn btn-dark" href="#/shop">Ir a la tienda</a></p></section>`; }

/* ============================ comportamiento ============================ */
let cleanups = [];
function reveal(root) {
  const els = $$("[data-reveal]", root);
  if (!els.length || reduce || !ST) return;
  gsap.set(els, { opacity: 0, y: 28 });
  ST.batch(els, { start: "top 92%", once: true, onEnter: b => gsap.to(b, { opacity: 1, y: 0, duration: .9, ease: "power3.out", stagger: .07, overwrite: true }) });
}
function bindHome(root) {
  if (reduce) return;
  const fig = $(".hero-figure", root), mark = $(".hero-mark", root), copy = $$(".hero-copy > *", root);
  gsap.timeline({ defaults: { ease: "power3.out" } })
    .from(mark, { opacity: 0, y: 30, duration: 1.4 }, 0)
    .from(fig, { opacity: 0, y: 50, duration: 1.3 }, .15)
    .from(copy, { opacity: 0, y: 20, duration: .9, stagger: .08 }, .35);
  if (ST) gsap.timeline({ scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: .5 } })
    .to(fig, { yPercent: 8, ease: "none" }, 0).to(mark, { yPercent: 22, ease: "none" }, 0);
}
function bindShop(root) {
  const ac = new AbortController(); cleanups.push(() => ac.abort());
  const body = () => $("#shopBody", root);
  const swap = () => { const b = body(); b.innerHTML = shopBody(); const n = filtered().length; $("#shopCount", root).textContent = n; $("#shopNoun", root).textContent = shopNoun(n);
    $$("[data-reveal]", b).forEach(e => e.removeAttribute("data-reveal")); ST?.refresh();
    if (!reduce) gsap.fromTo($$(".card", b), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .5, stagger: .04, ease: "power2.out" }); };
  const refreshBody = () => { if (reduce) return swap(); gsap.to(body(), { opacity: 0, duration: .15, onComplete: () => { swap(); gsap.set(body(), { opacity: 1 }); } }); };
  const refresh = (focusSel) => { const fl = $("#filters", root); fl.innerHTML = filtersHTML(); if (focusSel) $(focusSel, fl)?.focus({ preventScroll: true }); refreshBody(); };
  root.addEventListener("click", e => {
    if (e.target.closest("[data-show-out]")) { shopState.out = true; return refresh("[data-out]"); }
    const more = e.target.closest("[data-more]");
    if (more) { shopState.more = !shopState.more; more.setAttribute("aria-expanded", shopState.more); $("#filtersExtra", root).classList.toggle("is-open", shopState.more); return; }
    if (e.target.closest("[data-clear-q]")) { shopState.q = ""; const i = $("[data-q]", root); i.value = ""; i.focus(); return refresh(); }
    const ch = e.target.closest(".pill"); if (!ch || !$("#filters", root)?.contains(ch)) return;
    const f = ch.dataset.f, v = ch.dataset.v;
    shopState[f] = shopState[f] === v && v !== "all" ? "all" : v;
    refresh(`.pill[data-f="${f}"][data-v="${CSS.escape(v)}"]`);
  }, { signal: ac.signal });
  root.addEventListener("change", e => {
    if (e.target.matches("[data-out]")) { shopState.out = e.target.checked; refresh("[data-out]"); }
    if (e.target.matches("[data-sort]")) { shopState.sort = e.target.value; refreshBody(); }
  }, { signal: ac.signal });
  let qT; root.addEventListener("input", e => {
    if (!e.target.matches("[data-q]")) return;
    clearTimeout(qT); qT = setTimeout(() => { shopState.q = e.target.value.trim(); refreshBody(); }, 160);
  }, { signal: ac.signal });
}
function bindProduct(root, slug) {
  const p = bySlug(slug); if (!p) return;
  bindBuy(root, p, { onAdd: addedFeedback });
  $("[data-share]", root)?.addEventListener("click", async () => {
    // Enlace con vista previa (página fija p/<slug>/ generada por dev/og-pages.mjs); si aún no existe, el enlace directo.
    const url = OG_SLUGS.includes(p.slug) ? new URL(`p/${p.slug}/`, location.href.split("#")[0]).href : location.href;
    try { if (navigator.share) return await navigator.share({ title: `${p.name} · VOSSEL`, url }); await navigator.clipboard.writeText(url); toast("Enlace copiado"); }
    catch (e) { if (e?.name !== "AbortError") toast("No se pudo compartir"); }
  });
  setProductLD(p);
  $("#buybar [data-add]")?.addEventListener("click", () => $("#actions [data-add]", root).click()); // misma talla elegida
  $("#buybar [data-reserve-bar]")?.addEventListener("click", () => reserveForm(p));
  $$("[data-reserve]", root).forEach(b => b.addEventListener("click", () => reserveForm(p, $("[data-size][aria-checked=true]", root)?.dataset.size)));
  $("#gallery", root)?.addEventListener("click", e => { const b = e.target.closest("[data-zoom]"); if (b) openZoom((p.images || []).map(im => media(im, p)), +b.dataset.zoom, b); });
  // galería en móvil: carrusel con snap y puntos
  const gal = $("#gallery", root), dots = $$(".pdp-dots i", root);
  if (gal && dots.length) gal.addEventListener("scroll", () => { const k = Math.round(gal.scrollLeft / gal.clientWidth); dots.forEach((d, i) => d.classList.toggle("is-on", i === k)); }, { passive: true });
  // barra de compra fija en móvil cuando el botón principal sale de pantalla
  const bb = $("#buybar"), act = $("#actions", root);
  if (bb && act && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0 && innerWidth < 900;
      bb.classList.toggle("is-on", on); bb.setAttribute("aria-hidden", String(!on)); $("[data-add], [data-reserve-bar]", bb).tabIndex = on ? 0 : -1; });
    io.observe(act); cleanups.push(() => io.disconnect());
  }
}
// Zoom de fotos: visor a pantalla completa. Clic o toque acerca al punto elegido; el cursor recorre la foto; flechas y Escape.
function openZoom(ims, k, opener) {
  const box = document.createElement("div");
  box.className = "zoom"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Foto ampliada"); box.setAttribute("data-lenis-prevent", "");
  box.innerHTML = `<div class="zoom-stage"><img alt=""></div>
    <button type="button" class="zoom-x" aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    ${ims.length > 1 ? `<button type="button" class="zoom-nav is-prev" data-d="-1" aria-label="Foto anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="zoom-nav is-next" data-d="1" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : ""}
    <p class="zoom-hint" aria-live="polite"></p>`;
  document.body.appendChild(box);
  const im = $("img", box), stage = $(".zoom-stage", box), hint = $(".zoom-hint", box);
  let zoomed = false;
  const show = () => { const m = ims[k]; im.src = m.src; im.alt = m.alt; box.classList.toggle("is-plate", !!m.plate); setZoom(false); hint.textContent = `${k + 1} / ${ims.length} · ${matchMedia("(hover: hover)").matches ? "Clic para acercar" : "Toca para acercar"}`; };
  const origin = e => { const r = im.getBoundingClientRect(); im.style.transformOrigin = `${((e.clientX - r.left) / r.width * 100).toFixed(1)}% ${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`; };
  const setZoom = (on, e) => { zoomed = on; if (on && e) origin(e); box.classList.toggle("is-zoomed", on); };
  stage.addEventListener("click", e => { if (e.target === im) setZoom(!zoomed, e); else if (!zoomed) close(); });
  stage.addEventListener("pointermove", e => { if (zoomed && e.pointerType === "mouse") origin(e); });
  const go = d => { k = (k + d + ims.length) % ims.length; show(); };
  $$(".zoom-nav", box).forEach(b => b.addEventListener("click", () => go(+b.dataset.d)));
  const onKey = e => { if (e.key === "Escape") { e.preventDefault(); return close(); } if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
  document.addEventListener("keydown", onKey);
  lockScroll(true); const untrap = trap(box, () => {}); // Escape lo atiende onKey (también con el foco fuera del visor)
  let closed = false;
  function close() { if (closed) return; closed = true; document.removeEventListener("keydown", onKey); lockScroll(false); untrap?.(); box.remove(); opener?.focus({ preventScroll: true }); }
  $(".zoom-x", box).addEventListener("click", close);
  show(); $(".zoom-x", box).focus();
  if (!reduce) gsap.fromTo(box, { opacity: 0 }, { opacity: 1, duration: .25 });
}
// Apartar: nombre, talla y correo → lista de aviso (panel → Apartados). Sin cobros ni compromisos.
function reserveForm(p, pre = "") {
  const out = isSoldOut(p), sizes = out ? (p.sizes || []).map(s => s.label) : soldOutSizes(p);
  openModal(`<p class="m-kicker">Avísame cuando vuelva</p><h3 id="modalTitle">${esc(p.name)}</h3>
    <p>${out ? "Esta pieza está agotada." : "Esta talla está agotada."} Déjanos tus datos y te escribimos en cuanto vuelva a estar disponible.</p>
    <form class="rs-form" id="rsForm" novalidate>
      <label class="rs-field"><span>Nombre</span><input name="name" autocomplete="name" required maxlength="120"></label>
      ${sizes.length ? `<label class="rs-field"><span>Talla</span><select name="size" required><option value="">Elige tu talla</option>${sizes.map(s => `<option ${s === pre ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>` : ""}
      <label class="rs-field"><span>Correo</span><input name="email" type="email" autocomplete="email" inputmode="email" required maxlength="254"></label>
      <label class="rs-hp" aria-hidden="true">No llenar<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="rs-check"><input type="checkbox" name="ok" required><span>Acepto que VOSSEL use mi correo solo para avisarme sobre esta pieza.</span></label>
      <p class="rs-err" id="rsErr" role="alert"></p>
      <button class="btn-buy" type="submit"><span data-label>Avisarme cuando vuelva</span></button>
      <p class="m-note">No es una compra ni un pago. Cuando vuelva, te escribimos para confirmar tu pedido.</p>
    </form>`);
  const f = $("#rsForm"), err = $("#rsErr");
  f.addEventListener("submit", async e => {
    e.preventDefault(); err.textContent = "";
    const d = Object.fromEntries(new FormData(f));
    if (d.website) return; // robot
    if (!String(d.name || "").trim()) return err.textContent = "Escribe tu nombre.";
    if (sizes.length && !d.size) return err.textContent = "Elige tu talla.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email || "").trim())) return err.textContent = "Escribe un correo válido.";
    if (!d.ok) return err.textContent = "Necesitamos tu permiso para escribirte.";
    const btn = $("button[type=submit]", f); btn.disabled = true; $("[data-label]", btn).textContent = "Enviando…";
    try {
      await requestRestock({ slug: p.slug, productName: p.name, size: d.size || "", name: d.name, email: d.email });
      $("#modalBody").innerHTML = `<p class="m-kicker">Listo</p><h3 id="modalTitle">Listo, ${esc(String(d.name).trim().split(" ")[0])}.</h3><p>Te escribiremos a <b>${esc(String(d.email).trim())}</b> cuando <b>${esc(p.name)}</b>${d.size ? ` en talla <b>${esc(d.size)}</b>` : ""} vuelva a estar disponible.</p><button class="btn-buy" type="button" data-close><span data-label>Entendido</span></button>`;
    } catch (x) { err.textContent = x.message; btn.disabled = false; $("[data-label]", btn).textContent = "Avisarme cuando vuelva"; }
  });
  setTimeout(() => $("input[name=name]", f)?.focus(), 80);
}

// Añadir a la bolsa: confirmación breve en el mismo botón (solo corre si hay precio).
function addedFeedback(btn) {
  const lab = $("[data-label]", btn) || btn, txt = lab.textContent;
  btn.classList.add("is-added"); lab.textContent = "Añadido ✓";
  setTimeout(() => { btn.classList.remove("is-added"); lab.textContent = txt; }, 1400);
  return new Promise(r => setTimeout(r, reduce ? 0 : 320));
}

/* ============================ router ============================ */
// Datos estructurados schema.org/Product (precio en MXN y disponibilidad reales). Se quitan al salir de la ficha.
function setProductLD(p) {
  const ims = (p.images || []).map(im => media(im, p)?.src).filter(Boolean);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, sku: String(p.sku || p.slug).toUpperCase(), image: ims,
    brand: { "@type": "Brand", name: p.brand || "ESSENTIALS" }, ...(p.description ? { description: p.description } : {}), ...((p.colors || [])[0] ? { color: p.colors[0].name } : {}) };
  if (priced(p)) ld.offers = { "@type": "Offer", url: location.href, priceCurrency: get("store.currency", "MXN"), price: Number(p.price).toFixed(2),
    availability: isSoldOut(p) ? "https://schema.org/OutOfStock" : p.availability === "preorder" ? "https://schema.org/PreOrder" : "https://schema.org/InStock", seller: { "@type": "Organization", name: "VOSSEL" } };
  const el = document.createElement("script"); el.type = "application/ld+json"; el.id = "ldProduct"; el.textContent = JSON.stringify(ld);
  document.head.appendChild(el); cleanups.push(() => el.remove());
}
function teardown() {
  cleanups.forEach(f => f()); cleanups = [];
  ST?.getAll().forEach(t => t.kill());
  $("#buybar")?.remove();
}
function render() {
  const [, a, b] = (location.hash || "#/").slice(1).split("/");
  let out, after, title = "VOSSEL — ESSENTIALS";
  if (a === "shop" || a === "c") Object.assign(shopState, { model: "all", color: "all", size: "all", out: false, sort: "featured", q: "", more: false }); // cada página de tienda empieza sin filtros
  if (!a) { out = viewHome(); after = bindHome; }
  else if (a === "shop") { shopState.cat = "all"; out = viewShop(); after = bindShop; title = "Shop · VOSSEL"; }
  else if (a === "c") { if (catSoldOut(decodeURIComponent(b || ""))) shopState.out = true; out = viewShop(decodeURIComponent(b || "")); after = bindShop; title = `${cap(catById(b)?.name || "Shop")} · VOSSEL`; }
  else if (a === "p") { const slug = decodeURIComponent(b || ""); out = viewProduct(slug); after = r => bindProduct(r, slug); title = `${bySlug(slug)?.name || "Pieza"} · VOSSEL`; }
  else if (a === "about") { out = viewAbout(); title = "About / Contacto · VOSSEL"; }
  else if (a === "como-comprar") { out = viewHowTo(); title = "Cómo comprar · VOSSEL"; }
  else if (PAGES.some(pg => pg.id === a)) { out = viewPolicy(a); title = `${pageTitle(PAGES.find(pg => pg.id === a))} · VOSSEL`; }
  else out = viewNotFound();
  teardown();
  document.title = title;
  document.body.dataset.route = a || "home";
  snow(!a && !!get("season.christmas", false)); // nieve solo en el inicio, con la temporada activa
  VIEW.innerHTML = out;
  toTop();
  markNav(); headState();
  after?.(VIEW);
  reveal(VIEW);
  requestAnimationFrame(() => ST?.refresh());
}
let first = true;
async function route() {
  const h = location.hash;
  if (h && !h.startsWith("#/")) return;
  closeMenu();
  if (first || reduce) { first = false; render(); VIEW.focus({ preventScroll: true }); return; }
  await gsap.to(VIEW, { opacity: 0, duration: .2, ease: "power1.in" }).then();
  render();
  gsap.fromTo(VIEW, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .45, ease: "power2.out", clearProps: "transform" });
  VIEW.focus({ preventScroll: true });
}

/* ============================ cabecera, aviso y menú ============================ */
function navItems() {
  const hide = get("nav.soldOutCats", "mark") === "hide";
  const gifts = get("season.christmas") && catById("regalos") && productsIn("regalos").some(inStock) ? [{ h: "#/c/regalos", l: cap(catById("regalos").name || "Regalos") }] : [];
  return [{ h: "#/shop", l: "Shop" }, ...realCats().filter(c => !(hide && catSoldOut(c.id))).map(c => ({ h: `#/c/${c.id}`, l: cap(c.name), out: catSoldOut(c.id) })), ...gifts, { h: "#/como-comprar", l: "Cómo comprar", aux: true }, { h: "#/about", l: "About" }];
}
const navLink = n => `<a href="${n.h}">${esc(n.l)}${n.out ? `<span class="nav-out">Agotado</span>` : ""}</a>`;
// Meta descripción desde lo publicado (categorías con piezas y si hay zip hoodies).
function metaDescription() {
  const names = realCats().map(c => String(c.name).toLowerCase());
  const k = names.indexOf("hoodies"); if (k >= 0 && published().some(p => /zip/i.test(p.name))) names.splice(k + 1, 0, "zip hoodies");
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : (names[0] || "prendas");
  return `VOSSEL · ESSENTIALS revisado por VOSSEL: ${list}. Pedidos y pagos se confirman por WhatsApp.`;
}
function markNav() {
  const cur = location.hash || "#/";
  $$("#headNav a, #menuNav a").forEach(a => a.getAttribute("href") === cur ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
}
// Sobre el hero la cabecera es transparente; al bajar se vuelve blanca y se esconde; al subir reaparece.
let lastY = 0;
function headState() {
  const head = $("#head"), y = scrollY, overHero = document.body.dataset.route === "home" && y < innerHeight * .6;
  head.classList.toggle("is-over", overHero);
  head.classList.toggle("is-solid", !overHero);
  head.classList.toggle("is-hidden", y > 240 && y > lastY && !document.documentElement.classList.contains("is-locked"));
  lastY = y;
}
function announce() {
  const lines = [...(get("promo.bar", []) || [])].filter(Boolean);
  if (get("season.christmas") && get("season.label")) lines.unshift(get("season.label"));
  if (promo.deadline()) lines.unshift(`Para recibir antes del 24: pide a más tardar el ${promo.deadline()}`);
  const list = [...new Set(lines.length ? lines : ["Pedidos por WhatsApp"])];
  const el = $("#announce"); let i = 0;
  const show = () => { el.textContent = list[i % list.length]; i++; };
  show();
  if (list.length > 1 && !reduce) setInterval(() => gsap.to(el, { opacity: 0, duration: .3, onComplete: () => { show(); gsap.to(el, { opacity: 1, duration: .4 }); } }), 4500);
}
let menuRelease = null;
function openMenu() {
  const m = $("#menu"); m.hidden = false; $("#menuBtn").setAttribute("aria-expanded", "true"); lockScroll(true);
  if (!reduce) { gsap.fromTo(".menu-panel", { xPercent: -100 }, { xPercent: 0, duration: .55, ease: "power3.out" }); gsap.fromTo(".menu-scrim", { opacity: 0 }, { opacity: 1, duration: .4 });
    gsap.from("#menuNav a", { opacity: 0, x: -16, duration: .5, stagger: .05, delay: .15 }); }
  menuRelease = trap(m, closeMenu); setTimeout(() => $("#menuClose").focus(), 50);
}
function closeMenu() {
  const m = $("#menu"); if (m.hidden) return;
  const done = () => { m.hidden = true; $("#menuBtn").setAttribute("aria-expanded", "false"); lockScroll(false); menuRelease?.(); };
  if (reduce) return done();
  gsap.to(".menu-panel", { xPercent: -100, duration: .35, ease: "power2.in" }); gsap.to(".menu-scrim", { opacity: 0, duration: .35, onComplete: done });
}

/* ============================ inicio ============================ */
async function init() {
  await loadCatalog();
  modeBand();
  document.documentElement.classList.toggle("is-season", !!get("season.christmas", false));
  const theme = get("theme", {});
  for (const k of ["plum", "bordeaux"]) if (/^#[0-9a-f]{6}$/i.test(theme[k] || "")) document.documentElement.style.setProperty(`--${k}`, theme[k]);
  announce(); initAnalytics();
  smooth();
  mountShell({ cartTitle: "Bolsa", emptyText: "Tu bolsa está vacía.", countFmt: n => String(n) });
  const nav = navItems();
  $("#headNav").innerHTML = nav.filter(n => !n.aux).map(navLink).join(""); // en escritorio "Cómo comprar" vive en el pie (Ayuda)
  $("#menuNav").innerHTML = nav.map(navLink).join("");
  $("#footNav").innerHTML = nav.filter(n => !n.aux).map(n => `<li>${navLink(n)}</li>`).join("");
  document.querySelector('meta[name="description"]')?.setAttribute("content", metaDescription());
  const c = get("contact", {});
  const help = $("#footHelp"); if (help) help.innerHTML = PAGES.filter(pageOn).map(pg => `<li><a href="#/${pg.id}">${esc(pageTitle(pg))}</a></li>`).join("");
  $("#footContact").innerHTML = `<li>Instagram · ${igLink(c.instagram)}</li><li>Correo · ${mailLink(c.email)}</li><li>WhatsApp · ${waLink(c.whatsapp_label)}</li>`;
  const waMenu = waHref();
  $("#menuFoot").innerHTML = `${waMenu ? `<a class="btn btn-dark menu-wa" href="${waMenu}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3Z"/></svg>Escríbenos por WhatsApp</a>` : ""}<p>${igLink(c.instagram)} · ${waLink(c.whatsapp_label)}</p>`;
  $("#footTag").textContent = get("brand.tagline", "Presencia que distingue.");
  $("#year").textContent = new Date().getFullYear();
  $("#menuBtn").addEventListener("click", openMenu); $("#menuClose").addEventListener("click", closeMenu);
  $(".menu-scrim").addEventListener("click", closeMenu);
  addEventListener("scroll", headState, { passive: true });
  addEventListener("hashchange", route);
  void PREVIEW;
  await route();
}
init();
