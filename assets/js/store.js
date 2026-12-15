// VOSSEL · tienda pública v3 "Casa" (13-dic-2026): estructura y ritmo de las tiendas de moda grandes
// (Fear of God / ESSENTIALS, Kith, COS, Aimé Leon Dore): foto grande, fondo blanco, Inter limpia, botones redondeados
// y movimiento discreto. Conserva todas las funciones de VOSSEL_WEB_SPEC.md §6. Respaldos: VOSSEL_WEB_backup_2026-12-13/.
import { S, get, esc, fmt, loadCatalog, published, productsIn, catById, realCats, models, bySlug, mainMedia, altMedia, media,
  priceText, priced, comparePrice, availability, isSoldOut, requestRestock, soldOutSizes, shortName, modeBand, canBuy, PREVIEW } from "./data.js";
import { gsap, ST, reduce, $, $$, smooth, toTop, lockScroll, trap } from "./motion.js";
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
function img(m, { cls = "", eager = false } = {}) {
  if (!m) return "";
  return `<img class="${cls} ${m.plate ? "is-plate-img" : ""}" src="${esc(m.src)}" alt="${esc(m.alt)}" ${eager ? `fetchpriority="high"` : `loading="lazy" decoding="async"`}>`;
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
const mailLink = v => /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(v || "").trim()) ? `<a href="mailto:${esc(String(v).trim())}">${esc(String(v).trim())}</a>` : esc(v || "[correo]");
function soonSection() {
  const ig = get("contact.instagram", "[@usuario]"), wa = get("contact.whatsapp_label", "[WhatsApp]");
  return `<section class="soon" aria-labelledby="soonT"><div class="soon-in" data-reveal>
    <p class="kicker">Próximamente</p>
    <h2 class="soon-title" id="soonT">${esc(get("comingSoon.title", "Más productos, muy pronto."))}</h2>
    <p class="soon-text">${esc(get("comingSoon.text", "Mantente al tanto."))} Las nuevas referencias se anuncian primero en Instagram ${igLink(ig)} y por WhatsApp ${waLink(wa)}.</p>
    <a class="btn btn-light" href="#/about">Contacto</a>
  </div></section>`;
}

/* ============================ vistas ============================ */
function viewHome() {
  const ps = published();
  const heroP = bySlug(HERO_SLUG) || ps[0];
  const feat = bySlug(FEATURE_SLUG) || ps[1] || ps[0];
  // Foto con modelo (settings.home.model = { src, alt, credit }, recortada). Sin ella, la prenda.
  const model = get("home.model", null);
  const hm = model?.src ? { src: model.src, alt: model.alt || "", credit: model.credit || "" } : (heroP ? mainMedia(heroP) : null);
  const h = get("home", {});
  const cats = realCats().filter(c => productsIn(c.id).length);
  const season = get("season.christmas") ? get("season.label", "Edición de temporada") : "";
  const fm = feat && mainMedia(feat), fd = feat && altMedia(feat);
  const gifts = get("season.christmas") ? productsIn("regalos") : [];
  const about = get("about.text", "");
  return `
  <section class="hero ${model?.src ? "has-model" : "has-product"}" aria-labelledby="heroT">
    <div class="hero-mark" aria-hidden="true">${logo()}</div>
    ${hm ? `<figure class="hero-figure"><img src="${esc(hm.src)}" alt="${esc(hm.alt)}" fetchpriority="high">${hm.credit ? `<figcaption>${esc(hm.credit)}</figcaption>` : ""}</figure>` : ""}
    <div class="hero-copy">
      <p class="kicker">${esc(season || "ESSENTIALS · Selección VOSSEL")}</p>
      <h1 class="hero-title" id="heroT">${esc(h.title || "Lo esencial, con presencia.")}</h1>
      ${h.text ? `<p class="hero-lead">${esc(h.text)}</p>` : ""}
      <div class="hero-ctas">${cats.slice(0, 3).map(c => `<a class="btn btn-dark" href="#/c/${c.id}">${esc(cap(c.name))}</a>`).join("")}<a class="btn btn-outline" href="#/shop">${esc(cap(h.cta || "Ver todo"))}</a></div>
    </div>
  </section>

  ${cats.length ? `<section class="cats" aria-label="Categorías"><div class="cats-grid">${cats.map(c => { const list = productsIn(c.id); const m = mainMedia(list[0]);
    return `<a class="cat" href="#/c/${c.id}" data-reveal><span class="cat-media ${m?.plate ? "is-plate" : ""}">${img(m)}</span>
      <span class="cat-info"><span class="cat-name">${esc(cap(c.name))}</span><span class="cat-n">${list.length} ${list.length === 1 ? "pieza" : "piezas"} · Ver todo</span></span></a>`; }).join("")}</div></section>` : ""}

  <section class="sel">
    ${secHead("Selección", "#/shop", `Ver todo (${ps.length})`)}
    <div class="grid">${ps.slice(0, 8).map(card).join("")}</div>
  </section>

  ${feat ? `<section class="feature" aria-labelledby="featT">
    <div class="feature-media" data-reveal>
      <span class="feature-tile ${fm?.plate ? "is-plate" : ""}">${img(fm)}</span>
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

  ${gifts.length ? `<section class="sel gifts">${secHead(get("season.gifts_title", "Regalos con presencia"), "#/c/regalos", "Ver regalos")}<div class="grid">${gifts.slice(0, 4).map(card).join("")}</div></section>` : ""}

  ${about ? `<section class="about-home" data-reveal>
    <p class="kicker">${esc(get("about.title", "Sobre VOSSEL"))}</p>
    <p class="about-quote">${esc(about)}</p>
    <a class="link-u" href="#/about">Conoce VOSSEL</a>
  </section>` : ""}

  ${soonSection()}`;
}

let shopState = { cat: "all", model: "all", color: "all" };
const colorOf = p => (p.colors || [])[0]?.name || "";
function filtered() { return published().filter(p => (shopState.cat === "all" || p.category === shopState.cat || (p.collections || []).includes(shopState.cat)) && (shopState.model === "all" || p.model === shopState.model) && (shopState.color === "all" || colorOf(p) === shopState.color)); }
function shopBody() {
  const list = filtered();
  if (!list.length) return `<p class="empty">Todavía no hay piezas con esta combinación.</p>`;
  return `<div class="grid">${list.map(card).join("")}</div>`;
}
function viewShop(catId) {
  if (catId !== undefined) shopState.cat = catById(catId) ? catId : "all";
  const cats = realCats(), ms = models().sort(), cs = [...new Set(published().map(colorOf).filter(Boolean))].sort(), n = filtered().length;
  const all = shopState.cat === "all";
  const title = all ? "Shop" : cap(catById(shopState.cat).name);
  const pill = (f, v, label) => `<button class="pill" type="button" data-f="${f}" data-v="${esc(v)}" aria-pressed="${shopState[f] === v}">${esc(label)}</button>`;
  return `<section class="shop">
    <div class="shop-head"><h1 class="page-title">${esc(title)}</h1><p class="count"><span id="shopCount">${n}</span> ${n === 1 ? "pieza" : "piezas"}</p></div>
    <div class="filters" role="toolbar" aria-label="Filtros">
      <div class="pills">${pill("cat", "all", "Todo")}${cats.map(c => pill("cat", c.id, cap(c.name))).join("")}</div>
      ${ms.length > 1 ? `<div class="pills pills-soft" aria-label="Modelo"><span class="pills-label">Modelo</span>${ms.map(m => pill("model", m, m)).join("")}</div>` : ""}
      ${cs.length > 1 ? `<div class="pills pills-soft" aria-label="Color"><span class="pills-label">Color</span>${cs.map(c => pill("color", c, c)).join("")}</div>` : ""}
    </div>
    <div id="shopBody">${shopBody()}</div>
  </section>${!all && !filtered().length ? soonSection() : ""}`;
}

function viewProduct(slug) {
  const p = bySlug(slug); if (!p) return viewNotFound();
  const ps = published();
  const ims = (p.images || []).map(im => media(im, p));
  const cat = catById(p.category);
  const rel = [...ps.filter(x => x !== p && x.model === p.model), ...ps.filter(x => x !== p && x.category === p.category && x.model !== p.model)].filter((x, k, a) => a.indexOf(x) === k).slice(0, 4);
  const old = comparePrice(p);
  const origin = ims.find(m => m.origin)?.origin;
  return `<section class="pdp">
    <nav class="crumbs" aria-label="Ruta"><a href="#/shop">Shop</a><span aria-hidden="true">/</span>${cat ? `<a href="#/c/${cat.id}">${esc(cap(cat.name))}</a><span aria-hidden="true">/</span>` : ""}<span aria-current="page">${esc(p.name)}</span></nav>
    <div class="pdp-grid">
      <div class="pdp-gallery-wrap">
        <div class="pdp-gallery" id="gallery" aria-label="Fotos">${ims.map((m, k) => `<figure class="pdp-shot ${m.plate ? "is-plate" : ""}"><img src="${esc(m.src)}" alt="${esc(m.alt)}" ${k === 0 ? `fetchpriority="high"` : `loading="lazy"`}></figure>`).join("")}</div>
        ${ims.length > 1 ? `<div class="pdp-dots" aria-hidden="true">${ims.map((_, k) => `<i class="${k === 0 ? "is-on" : ""}"></i>`).join("")}</div>` : ""}
      </div>
      <div class="pdp-info" id="buy"><div class="pdp-sticky">
        <p class="pdp-brand">${esc(p.brand || "")}${p.model ? ` · ${esc(p.model)}` : ""}</p>
        <h1 class="pdp-title">${esc(p.name)}</h1>
        ${priced(p) || !isSoldOut(p) ? `<p class="pdp-price">${old ? `<s>${esc(old)}</s> ` : ""}<span id="price">${esc(priceText(p))}</span></p>` : ""}
        ${tiersHTML(p)}
        <p class="pdp-avail is-${isSoldOut(p) ? "soldout" : esc(p.availability || "available")}"><i aria-hidden="true"></i>${availability(p)}</p>
        ${p.description ? `<p class="pdp-desc">${esc(p.description)}</p>` : ""}
        <div class="opt"><div class="opt-label"><span>Talla</span><button type="button" class="link-u" data-guide>Guía de tallas</button></div>${sizesHTML(p)}${!isSoldOut(p) && soldOutSizes(p).length ? `<p class="size-out">¿Tu talla está agotada? <button type="button" class="link-u" data-reserve>Apártala</button> y te avisamos cuando vuelva.</p>` : ""}</div>
        ${isSoldOut(p) ? "" : `<div class="opt"><div class="opt-label"><span>Cantidad</span></div>
          <div class="qty" role="group" aria-label="Cantidad"><button type="button" data-q="-1" aria-label="Menos">−</button>${(p.price_tiers || []).length ? `<input type="number" inputmode="numeric" min="1" max="5000" value="1" data-qty aria-label="Número de piezas">` : `<output data-qty>1</output>`}<button type="button" data-q="1" aria-label="Más">+</button></div></div>`}
        <div class="pdp-actions" id="actions">${isSoldOut(p) ? `<button class="btn-buy" type="button" data-reserve><span data-label>Apartar</span></button>` : buyButtonsHTML(p)}</div>
        <p class="pdp-note">${isSoldOut(p) ? "Esta pieza está agotada. Apártala con tu nombre, talla y correo, y te avisamos en cuanto vuelva a estar disponible." : `${p.availability === "preorder" ? "Sobre pedido: confirmamos tiempos por WhatsApp. " : ""}El pedido se confirma por WhatsApp; ahí acordamos envío y forma de pago. No se cobra nada en este sitio.`}</p>
        <details class="pdp-more" open><summary>Detalles</summary>
          <dl class="pdp-meta">
            <div><dt>Marca</dt><dd>${esc(p.brand || "")}</dd></div>
            ${p.model ? `<div><dt>Modelo</dt><dd>${esc(p.model)}</dd></div>` : ""}
            ${(p.colors || [])[0] ? `<div><dt>Color</dt><dd>${esc(p.colors[0].name)}</dd></div>` : ""}
            ${cat ? `<div><dt>Categoría</dt><dd>${esc(cap(cat.name))}</dd></div>` : ""}
            <div><dt>Revisión</dt><dd>Revisado por VOSSEL</dd></div>
          </dl>
        </details>
        ${origin ? `<p class="pdp-origin">Foto: ${esc(origin)}</p>` : ""}
      </div></div>
    </div>
    ${rel.length ? `<div class="rel">${secHead("También te puede gustar")}<div class="grid">${rel.map(card).join("")}</div></div>` : ""}
  </section>
  <div class="buybar" id="buybar" aria-hidden="true"><span class="buybar-name">${esc(shortName(p))}<small>${esc(priceText(p))}</small></span>${isSoldOut(p) ? `<button type="button" class="btn btn-dark" data-reserve-bar tabindex="-1">Apartar</button>` : `<button type="button" class="btn btn-dark" data-add ${canBuy(p).ok ? "" : `aria-disabled="true"`} tabindex="-1">${canBuy(p).ok ? "Añadir" : esc(canBuy(p).why)}</button>`}</div>`;
}

function viewAbout() {
  const c = get("contact", {});
  return `<section class="about">
    <div class="about-in">
      <p class="kicker">About / Contacto</p>
      <h1 class="about-title">${esc(get("about.title", "Sobre VOSSEL"))}</h1>
      <p class="about-text" data-reveal>${esc(get("about.text", ""))}</p>
      <dl class="about-contact" data-reveal>
        <div><dt>Instagram</dt><dd>${igLink(c.instagram)}</dd></div>
        <div><dt>Correo</dt><dd>${mailLink(c.email)}</dd></div>
        <div><dt>WhatsApp</dt><dd>${waLink(c.whatsapp_label)}</dd></div>
      </dl>
    </div>
  </section>${soonSection()}`;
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
  $$(".pill", root).forEach(ch => ch.addEventListener("click", () => {
    const f = ch.dataset.f, v = ch.dataset.v;
    shopState[f] = shopState[f] === v && v !== "all" ? "all" : v;
    $$(`.pill[data-f="${f}"]`, root).forEach(c => c.setAttribute("aria-pressed", String(c.dataset.v === shopState[f])));
    const body = $("#shopBody", root);
    const swap = () => { body.innerHTML = shopBody(); $("#shopCount", root).textContent = filtered().length; $$("[data-reveal]", body).forEach(e => e.removeAttribute("data-reveal")); ST?.refresh();
      if (!reduce) gsap.fromTo($$(".card", body), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: .5, stagger: .04, ease: "power2.out" }); };
    if (reduce) return swap();
    gsap.to(body, { opacity: 0, duration: .15, onComplete: () => { swap(); gsap.set(body, { opacity: 1 }); } });
  }));
}
function bindProduct(root, slug) {
  const p = bySlug(slug); if (!p) return;
  bindBuy(root, p, { onAdd: addedFeedback });
  $("#buybar [data-add]")?.addEventListener("click", () => $("#actions [data-add]", root).click()); // misma talla elegida
  $("#buybar [data-reserve-bar]")?.addEventListener("click", () => reserveForm(p));
  $$("[data-reserve]", root).forEach(b => b.addEventListener("click", () => reserveForm(p, $("[data-size][aria-checked=true]", root)?.dataset.size)));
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
// Apartar: nombre, talla y correo → lista de aviso (panel → Apartados). Sin cobros ni compromisos.
function reserveForm(p, pre = "") {
  const out = isSoldOut(p), sizes = out ? (p.sizes || []).map(s => s.label) : soldOutSizes(p);
  openModal(`<p class="m-kicker">Apartar</p><h3 id="modalTitle">${esc(p.name)}</h3>
    <p>${out ? "Esta pieza está agotada." : "Esta talla está agotada."} Déjanos tus datos y te escribimos en cuanto vuelva a estar disponible.</p>
    <form class="rs-form" id="rsForm" novalidate>
      <label class="rs-field"><span>Nombre</span><input name="name" autocomplete="name" required maxlength="120"></label>
      ${sizes.length ? `<label class="rs-field"><span>Talla</span><select name="size" required><option value="">Elige tu talla</option>${sizes.map(s => `<option ${s === pre ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>` : ""}
      <label class="rs-field"><span>Correo</span><input name="email" type="email" autocomplete="email" inputmode="email" required maxlength="254"></label>
      <label class="rs-hp" aria-hidden="true">No llenar<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="rs-check"><input type="checkbox" name="ok" required><span>Acepto que VOSSEL use mi correo solo para avisarme sobre esta pieza.</span></label>
      <p class="rs-err" id="rsErr" role="alert"></p>
      <button class="btn-buy" type="submit"><span data-label>Apartar y avisarme</span></button>
      <p class="m-note">Apartar no es una compra ni un pago. Cuando vuelva, te contactamos para confirmar tu pedido.</p>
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
      $("#modalBody").innerHTML = `<p class="m-kicker">Apartado</p><h3 id="modalTitle">Listo, ${esc(String(d.name).trim().split(" ")[0])}.</h3><p>Te escribiremos a <b>${esc(String(d.email).trim())}</b> cuando <b>${esc(p.name)}</b>${d.size ? ` en talla <b>${esc(d.size)}</b>` : ""} vuelva a estar disponible.</p><button class="btn-buy" type="button" data-close><span data-label>Entendido</span></button>`;
    } catch (x) { err.textContent = x.message; btn.disabled = false; $("[data-label]", btn).textContent = "Apartar y avisarme"; }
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
function teardown() {
  cleanups.forEach(f => f()); cleanups = [];
  ST?.getAll().forEach(t => t.kill());
  $("#buybar")?.remove();
}
function render() {
  const [, a, b] = (location.hash || "#/").slice(1).split("/");
  let out, after, title = "VOSSEL — ESSENTIALS";
  if (!a) { out = viewHome(); after = bindHome; }
  else if (a === "shop") { shopState.cat = "all"; out = viewShop(); after = bindShop; title = "Shop · VOSSEL"; }
  else if (a === "c") { out = viewShop(decodeURIComponent(b || "")); after = bindShop; title = `${cap(catById(b)?.name || "Shop")} · VOSSEL`; }
  else if (a === "p") { const slug = decodeURIComponent(b || ""); out = viewProduct(slug); after = r => bindProduct(r, slug); title = `${bySlug(slug)?.name || "Pieza"} · VOSSEL`; }
  else if (a === "about") { out = viewAbout(); title = "About / Contacto · VOSSEL"; }
  else out = viewNotFound();
  teardown();
  document.title = title;
  document.body.dataset.route = a || "home";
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
  return [{ h: "#/shop", l: "Shop" }, ...realCats().map(c => ({ h: `#/c/${c.id}`, l: cap(c.name) })), { h: "#/about", l: "About" }];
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
  announce();
  smooth();
  mountShell({ cartTitle: "Bolsa", emptyText: "Tu bolsa está vacía.", countFmt: n => String(n) });
  const nav = navItems();
  $("#headNav").innerHTML = nav.map(n => `<a href="${n.h}">${esc(n.l)}</a>`).join("");
  $("#menuNav").innerHTML = nav.map(n => `<a href="${n.h}">${esc(n.l)}</a>`).join("");
  $("#footNav").innerHTML = nav.map(n => `<li><a href="${n.h}">${esc(n.l)}</a></li>`).join("");
  const c = get("contact", {});
  $("#footContact").innerHTML = `<li>Instagram · ${igLink(c.instagram)}</li><li>Correo · ${mailLink(c.email)}</li><li>WhatsApp · ${waLink(c.whatsapp_label)}</li>`;
  $("#menuFoot").innerHTML = `${igLink(c.instagram)} · ${waLink(c.whatsapp_label)}`;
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
