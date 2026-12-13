// VOSSEL · tienda v2 · sistema de movimiento (VOSSEL_CREATIVE_DIRECTION.md §7).
// Requiere los UMD locales de assets/vendor (gsap + plugins y Lenis) cargados antes con <script>.
// Regla: solo transform, opacity y clip-path; blur breve en elementos pequeños; font-variation en titulares cortos.
const g = window.gsap;
export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

if (g) {
  const plugins = ["ScrollTrigger", "SplitText", "MorphSVGPlugin", "Flip", "CustomEase", "Observer", "ScrambleTextPlugin", "DrawSVGPlugin"].map(n => window[n]).filter(Boolean);
  g.registerPlugin(...plugins);
  window.CustomEase?.create("vossel", "M0,0 C0.16,1 0.3,1 1,1");
  g.defaults({ ease: window.CustomEase ? "vossel" : "expo.out", duration: .9 });
}
export const gsap = g;
export const ST = window.ScrollTrigger;

/* ---------- desplazamiento suave ---------- */
export let lenis = null;
export function smooth() {
  if (reduce || !window.Lenis || !g) return null;
  lenis = new window.Lenis({ lerp: .11, wheelMultiplier: 1, smoothWheel: true });
  lenis.on("scroll", () => ST?.update());
  g.ticker.add(t => lenis.raf(t * 1000));
  g.ticker.lagSmoothing(0);
  return lenis;
}
export const lockScroll = on => { document.documentElement.classList.toggle("is-locked", on); on ? lenis?.stop() : lenis?.start(); };
export function toTop() { lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : window.scrollTo(0, 0); }

/* ---------- entradas por tipo de elemento (§7.3) ---------- */
// Título grande: franjas horizontales con clip-path que entran desplazadas en X (el original queda para lectores).
export function stripes(el, { n = 7, delay = 0, dist = 18, dur = .9, stagger = .04 } = {}) {
  if (!el || !g) return Promise.resolve();
  if (reduce) return g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .2 }).then();
  el.classList.add("has-stripes");
  const layer = document.createElement("span");
  layer.className = "stripes"; layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.className = "stripe"; s.innerHTML = el.innerHTML;
    const top = (i / n) * 100, bot = 100 - ((i + 1) / n) * 100;
    s.style.clipPath = `inset(${top.toFixed(3)}% -5% ${bot.toFixed(3)}% -5%)`;
    layer.appendChild(s);
  }
  el.appendChild(layer);
  const parts = [...layer.children];
  return g.timeline({ delay, onComplete: () => { layer.remove(); el.classList.remove("has-stripes"); } })
    .fromTo(parts, { xPercent: i => (i % 2 ? 1 : -1) * (dist + (i * 7) % 23), opacity: 0 }, { xPercent: 0, opacity: 1, duration: dur, stagger }).then();
}
// Párrafo: línea a línea con máscara.
export function lines(el, { delay = 0 } = {}) {
  if (!el || !g) return;
  if (reduce || !window.SplitText) return g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .2, delay });
  window.SplitText.create(el, { type: "lines", mask: "lines", autoSplit: true, onSplit: self => g.from(self.lines, { yPercent: 105, duration: .9, stagger: .07, delay }) });
}
// Producto recortado: de desenfocado a nítido con escala 1.04 → 1.
export function product(el, { delay = 0, dur = 1 } = {}) {
  if (!el || !g) return;
  if (reduce) return g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .2 });
  return g.fromTo(el, { opacity: 0, scale: 1.04, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: dur, delay, clearProps: "filter" });
}
// Foto grande: clip-path de inset a 0 con escala interna.
export function photo(el, { delay = 0 } = {}) {
  if (!el || !g) return;
  const inner = el.querySelector("img") || el;
  if (reduce) return g.fromTo(el, { opacity: 0 }, { opacity: 1, duration: .2 });
  g.fromTo(el, { clipPath: "inset(18% 12% 18% 12%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.1, delay });
  g.fromTo(inner, { scale: 1.15 }, { scale: 1, duration: 1.3, delay });
}
// Microtipografía: scramble ≤ 0.4 s.
export function scramble(el, text, { delay = 0, dur = .4 } = {}) {
  if (!el || !g) return;
  const t = text ?? el.textContent;
  if (reduce || !window.ScrambleTextPlugin) { el.textContent = t; return; }
  return g.to(el, { duration: dur, delay, scrambleText: { text: t, chars: "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789Nº—[]", speed: .9 }, ease: "none" });
}
// Números: rodillo de dígitos (solo cifras reales; si el texto no tiene dígitos, solo scramble).
export function roller(el, text) {
  if (!el) return;
  if (!/\d/.test(text) || reduce || !g) { el.textContent = text; return; }
  el.setAttribute("aria-label", text);
  el.innerHTML = [...text].map(ch => /\d/.test(ch)
    ? `<span class="roll" aria-hidden="true"><span class="roll-col">${"0123456789".split("").map(d => `<span>${d}</span>`).join("")}</span></span>`
    : `<span aria-hidden="true">${ch}</span>`).join("");
  $$(".roll-col", el).forEach((col, i) => { const d = +text.replace(/\D/g, "")[i]; g.fromTo(col, { yPercent: 0 }, { yPercent: -d * 10, duration: 1.1 + i * .08, ease: "expo.out" }); });
}
// Se usa con data-enter="stripes|lines|product|photo|scramble" dentro de una vista. Dispara al entrar en pantalla.
export function enterOnView(root, { start = "top 86%" } = {}) {
  $$("[data-enter]", root).forEach(el => {
    const kind = el.dataset.enter, delay = +(el.dataset.delay || 0);
    const run = () => ({ stripes: () => stripes(el, { delay }), lines: () => lines(el, { delay }), product: () => product(el, { delay }), photo: () => photo(el, { delay }), scramble: () => scramble(el, null, { delay }) }[kind]?.());
    if (!ST || reduce) return run();
    if (kind !== "scramble" && kind !== "lines") g.set(el, { opacity: 0 });
    ST.create({ trigger: el, start, once: true, onEnter: () => { g.set(el, { clearProps: "opacity" }); run(); } });
  });
}

/* ---------- tipografía ---------- */
// Ajusta el tamaño para que el texto ocupe el 100 % del ancho del contenedor (VOSSEL gigante).
export function fitWidth(el, { max = 1200 } = {}) {
  if (!el) return;
  const fit = () => {
    const box = el.parentElement.clientWidth;
    el.style.fontSize = "100px";
    const w = el.scrollWidth || el.getBoundingClientRect().width;
    el.style.fontSize = Math.min(max, (100 * box) / w * .995).toFixed(2) + "px";
  };
  fit(); document.fonts?.ready.then(fit);
  new ResizeObserver(fit).observe(el.parentElement);
}
// Respiración de ancho en hover (titulares cortos de una línea).
export function breathe(el, { from = 75, to = 100 } = {}) {
  if (!el || reduce || !fine || !g) return;
  const st = { w: from };
  const set = () => { el.style.fontVariationSettings = `"wdth" ${st.w.toFixed(1)}`; };
  el.addEventListener("pointerenter", () => g.to(st, { w: to, duration: .6, ease: "power3.out", onUpdate: set }));
  el.addEventListener("pointerleave", () => g.to(st, { w: from, duration: .6, ease: "power3.out", onUpdate: set }));
}

/* ---------- interacción ---------- */
// El relleno entra desde el punto por donde entra el cursor (vars --fx --fy) + magnetismo opcional.
export function fillFromCursor(btn, { magnetic = 0 } = {}) {
  if (!btn || !fine || reduce) return;
  const set = e => { const r = btn.getBoundingClientRect(); btn.style.setProperty("--fx", `${e.clientX - r.left}px`); btn.style.setProperty("--fy", `${e.clientY - r.top}px`); };
  btn.addEventListener("pointerenter", set);
  btn.addEventListener("pointerleave", e => { set(e); if (magnetic) g?.to(btn, { x: 0, y: 0, duration: .5, ease: "elastic.out(1,.55)" }); });
  btn.addEventListener("pointermove", e => {
    set(e);
    if (!magnetic || btn.disabled) return;
    const r = btn.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    g?.to(btn, { x: Math.max(-magnetic, Math.min(magnetic, dx * .22)), y: Math.max(-magnetic, Math.min(magnetic, dy * .3)), duration: .3, ease: "power3.out" });
  });
}
export function glossFollow(el) {
  if (!el || !fine || reduce) return;
  el.addEventListener("pointermove", e => { const r = el.getBoundingClientRect(); el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`); el.style.setProperty("--my", `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`); });
}
export function scrambleHover(el) {
  if (!el || !fine || reduce || !window.ScrambleTextPlugin) return;
  const label = el.querySelector("[data-label]") || el; const text = label.textContent;
  el.addEventListener("pointerenter", () => g.to(label, { duration: .35, scrambleText: { text, chars: "[]—Nº01", speed: 1 }, ease: "none" }));
}
// Cursor: punto 8 px con mix-blend difference; crece con texto según data-cursor.
export function cursor() {
  if (!fine || reduce || !g) return;
  const c = document.createElement("div"); c.className = "cursor"; c.innerHTML = `<span class="cursor-label"></span>`; c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const xTo = g.quickTo(c, "x", { duration: .25, ease: "power3" }), yTo = g.quickTo(c, "y", { duration: .25, ease: "power3" });
  addEventListener("pointermove", e => { xTo(e.clientX); yTo(e.clientY); const t = e.target.closest?.("[data-cursor],a,button"); const lab = t?.dataset?.cursor || "";
    c.classList.toggle("is-hidden", !!t && !lab && t.matches("button,.btn,[data-magnetic]")); c.classList.toggle("is-label", !!lab); c.firstChild.textContent = lab; }, { passive: true });
  document.addEventListener("pointerleave", () => c.classList.add("is-hidden"));
  document.addEventListener("pointerenter", () => c.classList.remove("is-hidden"));
}

/* ---------- transiciones ---------- */
// Cortina de color plano con corte diagonal (B) — cubre, ejecuta swap(), descubre.
export async function curtain(swap, { color = "var(--plum)", angle = 6, dur = .55 } = {}) {
  if (reduce || !g) { await swap(); return; }
  const c = document.createElement("div"); c.className = "curtain-plane"; c.style.background = color; c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const k = Math.tan(angle * Math.PI / 180) * 100; // desfase vertical en % del ancho → aprox.
  const off = Math.min(20, k);
  await g.fromTo(c, { clipPath: `polygon(0% ${100 + off}%, 100% 100%, 100% 100%, 0% ${100 + off}%)` }, { clipPath: `polygon(0% ${-off}%, 100% 0%, 100% 100%, 0% ${100 + off}%)`, duration: dur, ease: "power4.inOut" }).then();
  await swap();
  await g.to(c, { clipPath: `polygon(0% ${-off}%, 100% 0%, 100% 0%, 0% ${-off}%)`, duration: dur, ease: "power4.inOut" }).then();
  c.remove();
}
// Iris: círculo que se abre desde un punto (A y préstamo para ENTER).
export async function iris(swap, { x = innerWidth / 2, y = innerHeight / 2, color = "var(--plum)", dur = .8 } = {}) {
  if (reduce || !g) { await swap(); return; }
  const c = document.createElement("div"); c.className = "curtain-plane"; c.style.background = color; c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  await g.fromTo(c, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)`, duration: dur, ease: "power4.inOut" }).then();
  await swap();
  await g.to(c, { opacity: 0, duration: .45, ease: "power2.out" }).then();
  c.remove();
}
// Distorsión líquida SVG (feTurbulence + feDisplacementMap) de 0 → max → 0 sobre un elemento pequeño.
export function liquid(el, { max = 18, dur = .9 } = {}) {
  if (!el || reduce || !g) return Promise.resolve();
  let f = document.getElementById("vLiquid");
  if (!f) {
    document.body.insertAdjacentHTML("beforeend", `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="vLiquid" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    f = document.getElementById("vLiquid");
  }
  const map = f.querySelector("feDisplacementMap"), st = { s: 0 };
  el.style.filter = "url(#vLiquid)";
  return g.timeline({ onComplete: () => { el.style.filter = ""; } })
    .to(st, { s: max, duration: dur * .45, ease: "power2.in", onUpdate: () => map.setAttribute("scale", st.s.toFixed(2)) })
    .to(st, { s: 0, duration: dur * .55, ease: "power2.out", onUpdate: () => map.setAttribute("scale", st.s.toFixed(2)) }).then();
}

/* ---------- capa de diálogo accesible (modal y carrito) ---------- */
export function trap(container, onClose) {
  const prev = document.activeElement;
  const sel = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';
  const key = e => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    if (e.key !== "Tab") return;
    const f = $$(sel, container).filter(x => x.offsetParent !== null); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  container.addEventListener("keydown", key);
  return () => { container.removeEventListener("keydown", key); prev?.focus?.({ preventScroll: true }); };
}
