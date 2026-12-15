// VOSSEL · tienda v2 · piezas funcionales: carrito lateral, modal, aviso y panel de compra.
// El aspecto lo define cada prototipo con su CSS; aquí solo va la estructura accesible y la lógica.
import { S, esc, fmt, currency, get, cartCount, cartTotal, setQty, removeLine, addToCart, canBuy, buildMessage, lineFrom,
  whatsappOrNotice, sizeGuideHTML, sizeQuestion, lineImage, onCart, hasSizes, bySlug, linePrice, groupQty, maxQty, shipping, deliveryChoice, buyer, saveBuyer, promo, tierProgress } from "./data.js";
import { track } from "./analytics.js";
import { gsap, reduce, $, $$, lockScroll, trap, lenis } from "./motion.js";

let releaseCart = null, releaseModal = null;

export function mountShell({ cartTitle = "TU BOLSA", emptyText = "Tu bolsa está vacía.", shopHref = "#/shop", countFmt = n => String(n).padStart(2, "0") } = {}) {
  document.body.insertAdjacentHTML("beforeend", `
  <div class="scrim" id="scrim" hidden></div>
  <aside class="cart" id="cart" role="dialog" aria-modal="true" aria-labelledby="cartTitle" aria-hidden="true" inert data-lenis-prevent>
    <div class="cart-head"><h2 id="cartTitle">${esc(cartTitle)} <span class="cart-n" id="cartN"></span></h2>
      <button class="cart-x" id="cartClose" type="button" aria-label="Cerrar bolsa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="cart-items" id="cartItems"></div>
    <div class="cart-foot" id="cartFoot"></div>
  </aside>
  <div class="modal" id="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" hidden>
    <div class="modal-backdrop" data-close></div>
    <div class="modal-card" data-lenis-prevent><button class="modal-x" type="button" data-close aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div id="modalBody"></div></div>
  </div>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`);
  $("#cartClose").addEventListener("click", closeCart);
  $("#scrim").addEventListener("click", closeCart);
  document.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) closeModal();
    if (e.target.closest("[data-close-cart]")) closeCart();
    if (e.target.closest("[data-open-cart]")) { e.preventDefault(); openCart(); }
  });
  const upd = () => { const n = cartCount(); $$("[data-cart-count]").forEach(el => el.textContent = countFmt(n)); $("#cartN").textContent = `(${n})`; };
  onCart(k => { upd(); renderCart(k); });
  upd();
  mountShell.opts = { emptyText, shopHref };
}

/* ---------- carrito ---------- */
export function renderCart(newKey) {
  const items = $("#cartItems"), foot = $("#cartFoot");
  const { emptyText, shopHref } = mountShell.opts;
  if (!S.cart.length) {
    items.innerHTML = `<div class="cart-empty"><p>${esc(emptyText)}</p><p class="cart-empty-note">Elige tu talla en la ficha de cada pieza y agrégala a la bolsa.</p><a class="btn-line" href="${shopHref}" data-close-cart><span data-label>Ir a la tienda</span></a></div>`;
    foot.innerHTML = ""; return;
  }
  items.innerHTML = S.cart.map(l => { const m = lineImage(l); return `<div class="line ${l.key === newKey ? "is-new" : ""}" data-key="${esc(l.key)}">
    <a class="line-img ${m?.plate ? "is-plate" : ""}" href="#/p/${encodeURIComponent(l.slug)}" data-close-cart>${m ? `<img src="${esc(m.src)}" alt="">` : ""}</a>
    <div class="line-mid"><p class="line-name">${esc(l.name)}</p><p class="line-meta">${esc(l.brand)}${l.model ? " · " + esc(l.model) : ""}${l.size ? " · Talla " + esc(l.size) : ""}${l.color ? " · " + esc(l.color) : ""}</p>
      <div class="qty" role="group" aria-label="Cantidad"><button type="button" data-lq="-1" aria-label="Menos">−</button>${l.tiers?.length ? `<input type="number" inputmode="numeric" min="1" max="${maxQty(l)}" value="${l.qty}" data-lset aria-label="Cantidad">` : `<output>${l.qty}</output>`}<button type="button" data-lq="1" aria-label="Más">+</button></div></div>
    <div class="line-end"><span class="line-price">${fmt(linePrice(l) * l.qty)}</span>${l.group && linePrice(l) < l.base ? `<span class="line-tier">Mayoreo · ${fmt(linePrice(l))} c/u</span>` : l.group ? `<span class="line-tier">${fmt(linePrice(l))} c/u</span>` : ""}<button class="line-rm" type="button" data-rm>Quitar</button></div></div>`; }).join("");
  const sh = shipping(), tp = promo.tierBar() ? tierProgress() : [], dl = promo.deadline(), ex = promo.exchange(), gw = promo.giftWrap();
  const nData = [buyer.name, buyer.place].filter(Boolean).length, chosen = deliveryChoice(sh);
  foot.innerHTML = `${dl ? `<p class="cart-deadline">Para recibir antes del 24 de diciembre, pide a más tardar el ${esc(dl)}.</p>` : ""}
    ${tp.map(t => `<div class="tier-bar ${t.done ? "is-done" : ""}"><p>${esc(t.text)}</p><span class="tier-track" aria-hidden="true"><i style="transform:scaleX(${Math.min(1, t.q / t.goal).toFixed(3)})"></i></span></div>`).join("")}
    ${sh.hasLocal && sh.rates ? `<fieldset class="ship-pick"><legend>Entrega</legend>${sh.opts.filter(o => o.fee !== null).map(o => `<label class="ship-opt"><input type="radio" name="delivery" data-b="delivery" value="${o.id}" ${chosen?.id === o.id ? "checked" : ""}><span>${esc(o.id === "local" ? o.label.replace(/^Entrega local en /, "").split(",")[0] : "Envío nacional")}</span><b>${o.fee === 0 ? "Gratis" : fmt(o.fee)}</b></label>`).join("")}</fieldset>` : ""}
    <dl class="sums"><div><dt>Subtotal</dt><dd>${fmt(cartTotal())}</dd></div><div><dt>Envío</dt><dd>${esc(chosen ? (chosen.fee === 0 ? `Gratis${chosen.note ? ` (${chosen.note})` : ""}` : `${fmt(chosen.fee)}${chosen.note ? ` · ${chosen.note}` : ""}`) : sh.summary)}</dd></div><div class="total"><dt>Total${sh.rates && !chosen ? " sin envío" : ""}</dt><dd>${fmt(cartTotal() + (chosen?.fee || 0))} ${esc(currency())}</dd></div></dl>
    ${ex ? `<p class="cart-badge">Cambio de talla hasta el ${esc(ex)}</p>` : ""}
    ${gw ? `<label class="gift"><input type="checkbox" data-b="gift" ${buyer.gift ? "checked" : ""}> Envolver para regalo (gratis)</label>
      <label class="bfield gift-note" ${buyer.gift ? "" : "hidden"}><span>Dedicatoria</span><textarea data-b="note" maxlength="240" rows="2">${esc(buyer.note || "")}</textarea></label>` : ""}
    <details class="buyer" ${buyer.open ? "open" : ""}><summary>Tus datos para el pedido <span>(opcional${nData ? ` · ${nData}` : ""})</span></summary>
      <div class="buyer-in">
        <label class="bfield"><span>Nombre</span><input type="text" data-b="name" autocomplete="name" maxlength="80" value="${esc(buyer.name || "")}"></label>
        <label class="bfield"><span>Ciudad o código postal</span><input type="text" data-b="place" autocomplete="postal-code" maxlength="80" value="${esc(buyer.place || "")}"></label>
        <p class="buyer-note">Se agregan a tu mensaje de WhatsApp. Solo se guardan en este dispositivo.</p>
      </div></details>
    <button class="btn-buy" id="checkout" type="button"><span data-label>Iniciar pedido por WhatsApp</span></button>
    <p class="cart-legal">Tu pedido se confirma por WhatsApp: ahí acordamos disponibilidad, envío y forma de pago. No se realiza ningún cobro en este sitio.</p>`;
  $$(".line", items).forEach(row => {
    const key = row.dataset.key;
    $$("[data-lq]", row).forEach(b => b.addEventListener("click", () => setQty(key, +b.dataset.lq)));
    $("[data-lset]", row)?.addEventListener("change", e => setQty(key, Math.round(+e.target.value) || 1, true));
    $("[data-rm]", row).addEventListener("click", () => {
      if (reduce || !gsap) return removeLine(key);
      gsap.to(row, { xPercent: 12, opacity: 0, duration: .28, ease: "power2.in", onComplete: () => removeLine(key) });
    });
  });
  foot.oninput = foot.onchange = e => {
    const k = e.target.dataset.b; if (!k) return;
    buyer[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value.trim(); saveBuyer();
    if (k === "delivery") { renderCart(); $(`[data-b=delivery][value="${buyer.delivery}"]`, foot)?.focus({ preventScroll: true }); return; }
    if (k === "gift") { const n = $(".gift-note", foot); if (n) n.hidden = !buyer.gift; }
  };
  $(".buyer", foot)?.addEventListener("toggle", e => { buyer.open = e.target.open; saveBuyer(); });
  $("#checkout").addEventListener("click", () => { track("iniciar-pedido"); sendOrNotice(buildMessage(S.cart, true)); });
}
export function openCart() {
  const c = $("#cart"), s = $("#scrim");
  renderCart();
  s.hidden = false; requestAnimationFrame(() => s.classList.add("is-on"));
  c.inert = false; c.classList.add("is-open"); c.setAttribute("aria-hidden", "false"); lockScroll(true);
  if (gsap && !reduce) gsap.fromTo(".cart .line, .cart .cart-empty > *", { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .04, delay: .15 });
  releaseCart = trap(c, closeCart);
  setTimeout(() => $("#cartClose").focus({ preventScroll: true }), 60);
}
export function closeCart() {
  const c = $("#cart"), s = $("#scrim");
  if (!c?.classList.contains("is-open")) return;
  c.classList.remove("is-open"); c.setAttribute("aria-hidden", "true"); c.inert = true; s.classList.remove("is-on");
  setTimeout(() => { s.hidden = true; }, 500);
  if ($("#modal").hidden) lockScroll(false);
  releaseCart?.(); releaseCart = null;
}

/* ---------- modal (STONE GLASS) ---------- */
export function openModal(inner) {
  const m = $("#modal");
  $("#modalBody").innerHTML = inner; m.hidden = false; lockScroll(true);
  if (gsap && !reduce) { gsap.fromTo(".modal-card", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .5, ease: "power3.out" }); gsap.fromTo(".modal-backdrop", { opacity: 0 }, { opacity: 1, duration: .4 }); }
  releaseModal = trap(m, closeModal);
  setTimeout(() => $(".modal-x", m).focus({ preventScroll: true }), 40);
}
export function closeModal() {
  const m = $("#modal"); if (!m || m.hidden) return;
  const done = () => { m.hidden = true; if (!$("#cart").classList.contains("is-open")) lockScroll(false); releaseModal?.(); releaseModal = null; };
  if (!gsap || reduce) return done();
  gsap.to(".modal-card", { opacity: 0, y: 16, duration: .25, ease: "power2.in", onComplete: done });
}
let toastT;
export function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("is-on"), 2600); }

export function sendOrNotice(msg) {
  const html = whatsappOrNotice(msg);
  if (!html) return;
  openModal(html + `<button class="btn-buy" id="copyMsg" type="button"><span data-label>Copiar mensaje</span></button>`);
  $("#copyMsg").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(msg); } catch { $("#waMsg").select(); document.execCommand?.("copy"); }
    toast("Mensaje copiado");
  });
}

/* ---------- panel de compra (tallas, cantidad, guía, añadir, comprar) ---------- */
// Marcado esperado dentro de root: [data-sizes] [data-qty] [data-guide] [data-add] [data-buy]. onAdd(btn) anima el botón.
export function bindBuy(root, p, { onAdd } = {}) {
  const sel = { size: null, color: (p.colors || []).length === 1 ? p.colors[0].name : null, qty: 1 };
  const status = canBuy(p);
  $$("[data-size]", root).forEach(b => b.addEventListener("click", () => {
    $$("[data-size]", root).forEach(x => x.setAttribute("aria-checked", String(x === b))); sel.size = b.dataset.size;
    $(".sizes", root)?.classList.remove("needs-size"); $(".size-msg", root)?.remove();
    root.dispatchEvent(new CustomEvent("size", { detail: b }));
  }));
  const showQty = () => $$("[data-qty]", root).forEach(o => { if (o.tagName === "INPUT") o.value = sel.qty; else o.textContent = String(sel.qty); });
  const setSel = v => { sel.qty = Math.min(maxQty(p), Math.max(1, Math.round(+v) || 1)); showQty(); };
  $$("[data-q]", root).forEach(b => b.addEventListener("click", () => setSel(sel.qty + +b.dataset.q)));
  $$("input[data-qty]", root).forEach(i => i.addEventListener("change", () => setSel(i.value)));
  $$("[data-guide]", root).forEach(b => b.addEventListener("click", () => {
    openModal(sizeGuideHTML(p));
    $("#askSize")?.addEventListener("click", () => sendOrNotice(sizeQuestion(p)));
  }));
  const check = () => {
    if (!status.ok) { toast(status.why); return false; }
    if (hasSizes(p) && !sel.size) { askSize(root); return false; }
    return true;
  };
  $$("[data-add]", root).forEach(b => b.addEventListener("click", async () => { if (!check()) return; await onAdd?.(b); addToCart(p, sel.size, sel.color, sel.qty); track("anadir-a-la-bolsa", p.name); openCart(); }));
  $$("[data-buy]", root).forEach(b => b.addEventListener("click", () => { if (!check()) return; track("comprar-por-whatsapp", p.name); sendOrNotice(buildMessage([lineFrom(p, sel.size, sel.color, sel.qty)])); }));
  return sel;
}
// Falta la talla: se marca el selector, se lleva a la vista y el aviso aparece justo debajo (no en una esquina).
function askSize(root) {
  const box = $(".sizes", root); if (!box) return toast("Elige una talla");
  box.classList.add("needs-size");
  if (!$(".size-msg", root)) box.insertAdjacentHTML("afterend", `<p class="size-msg" role="alert">Elige una talla para continuar.</p>`);
  const r = box.getBoundingClientRect();
  if (r.top < 90 || r.bottom > innerHeight - 90) {
    if (lenis) lenis.scrollTo(box, { offset: -innerHeight / 2 + r.height, immediate: reduce, duration: .8 });
    else box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }
  $("[data-size]:not([disabled])", root)?.focus({ preventScroll: true });
  if (gsap && !reduce) gsap.fromTo(box, { x: -6 }, { x: 0, duration: .5, ease: "elastic.out(1, .4)" });
}
export function sizesHTML(p, cls = "size") {
  if (!hasSizes(p)) return `<p class="sizes-pending">Tallas por confirmar</p>`;
  return `<div class="sizes" role="radiogroup" aria-label="Talla">${p.sizes.map(s => `<button type="button" class="${cls}" role="radio" aria-checked="false" data-size="${esc(s.label)}" ${s.available === false ? `disabled aria-disabled="true"` : ""}>${esc(s.label)}</button>`).join("")}</div>`;
}
export function buyButtonsHTML(p, { add = "Añadir a la bolsa", buy = "Comprar por WhatsApp" } = {}) {
  const st = canBuy(p);
  return `<button class="btn-buy" type="button" data-add data-magnetic ${st.ok ? "" : `aria-disabled="true"`}><span data-label>${st.ok ? add : st.why}</span></button>
    <button class="btn-line" type="button" data-buy ${st.ok ? "" : `aria-disabled="true"`}><span data-label>${buy}</span></button>`;
}
export { bySlug };
