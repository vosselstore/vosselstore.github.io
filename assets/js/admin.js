// VOSSEL CONTROL PANEL · Supabase (auth + RLS). Solo usa la clave publicable.
import { SUPABASE_URL, SUPABASE_KEY, SUPABASE_JS, BUCKET, SITE_ROOT, imageUrl, money, esc, isComplete, missingFields } from "./config.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { createClient } = await import(SUPABASE_JS);
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const A = { user: null, products: [], categories: [], settings: {}, media: [], live: null, dirty: false, saveFn: null, diff: null, view: "" };
const MODELS = ["SS22", "Light Oatmeal", "Stretch Limo", "SS25 Zip"];
const SIZE_HELPERS = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
const VIEWS = { dashboard: "Inicio", products: "Productos", product: "Producto", inventory: "Inventario", reservations: "Apartados", media: "Fotos", categories: "Categorías y colecciones", content: "Textos comerciales", settings: "Configuración", history: "Historial" };

/* ================================================= utilidades ================================================= */
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const stable = o => JSON.stringify(o, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => (a[x] = v[x], a), {}) : v));
const slugify = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const fmtDate = d => d ? new Date(d).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "—";
const cur = () => A.settings?.store?.currency || "MXN";
const catName = id => A.categories.find(c => c.id === id)?.data?.name || id || "—";
let toastT;
function toast(msg, err = false) { const t = $("#toast"); t.textContent = msg; t.classList.toggle("is-err", err); t.classList.add("is-on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), err ? 5200 : 2800); }
function fail(e, ctx = "") { console.error("[admin]", ctx, e); toast(`${ctx ? ctx + ": " : ""}${e?.message || e}`, true); }

function modal(html, { wide = false } = {}) {
  const m = $("#modal"); $("#modalBody").innerHTML = html; $(".amodal-card", m).classList.toggle("is-wide", wide); m.hidden = false;
  setTimeout(() => ($("[autofocus]", m) || $("button, input, select, textarea", $("#modalBody")))?.focus(), 30);
  return $("#modalBody");
}
let pendingRes = null;
function closeModal() { $("#modal").hidden = true; $("#modalBody").innerHTML = ""; const r = pendingRes; pendingRes = null; r?.("cancel"); }
function confirmBox({ title, body = "", ok = "Confirmar", danger = false, extra = "" }) {
  return new Promise(res => {
    const b = modal(`<h2 id="mTitle">${esc(title)}</h2><div>${body}</div><div class="foot">${extra}<button class="abtn" data-r="cancel" type="button">Cancelar</button><button class="abtn ${danger ? "is-bordeaux" : "is-primary"}" data-r="ok" type="button" autofocus>${esc(ok)}</button></div>`);
    pendingRes = res;
    b.addEventListener("click", e => { const r = e.target.closest("[data-r]")?.dataset.r; if (r) { pendingRes = null; closeModal(); res(r); } });
  });
}
document.addEventListener("click", e => { if (e.target.closest("[data-mclose]")) closeModal(); });
addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

async function log(entity, entity_id, action, detail = null) {
  const { error } = await sb.from("change_log").insert({ actor: A.user?.email, entity, entity_id: entity_id ? String(entity_id) : null, action, detail });
  if (error) console.warn("[admin] historial:", error.message);
}

/* ================================================= acceso ================================================= */
function showAuth(mode = "login", msg = "") {
  $("#boot").hidden = true; $("#app").hidden = true; $("#auth").hidden = false;
  const b = $("#authBody");
  const m = msg ? `<p class="msg ${msg.startsWith("!") ? "err" : "ok"}">${esc(msg.replace(/^!/, ""))}</p>` : "";
  if (mode === "login") b.innerHTML = `<form id="f" novalidate>${m}
      <label class="field"><span>Correo</span><input type="email" name="email" autocomplete="username" required autofocus></label>
      <label class="field"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required></label>
      <button class="abtn is-primary" type="submit">Entrar</button>
      <div class="links"><button class="linkbtn" type="button" data-m="signup">Crear acceso</button><button class="linkbtn" type="button" data-m="reset">Olvidé mi contraseña</button></div></form>`;
  if (mode === "signup") b.innerHTML = `<form id="f" novalidate><h2>Crear acceso</h2><p class="note">Solo funciona con un correo autorizado como administrador. Recibirás un correo para confirmar.</p>${m}
      <label class="field"><span>Correo</span><input type="email" name="email" autocomplete="username" required autofocus></label>
      <label class="field"><span>Contraseña (mínimo 8 caracteres)</span><input type="password" name="password" autocomplete="new-password" minlength="8" required></label>
      <button class="abtn is-primary" type="submit">Crear acceso</button>
      <div class="links"><button class="linkbtn" type="button" data-m="login">Ya tengo acceso</button></div></form>`;
  if (mode === "reset") b.innerHTML = `<form id="f" novalidate><h2>Recuperar contraseña</h2><p class="note">Te enviaremos un enlace para crear una nueva.</p>${m}
      <label class="field"><span>Correo</span><input type="email" name="email" autocomplete="username" required autofocus></label>
      <button class="abtn is-primary" type="submit">Enviar enlace</button>
      <div class="links"><button class="linkbtn" type="button" data-m="login">Volver</button></div></form>`;
  if (mode === "newpass") b.innerHTML = `<form id="f" novalidate><h2>Nueva contraseña</h2>${m}
      <label class="field"><span>Nueva contraseña (mínimo 8)</span><input type="password" name="password" autocomplete="new-password" minlength="8" required autofocus></label>
      <button class="abtn is-primary" type="submit">Guardar contraseña</button></form>`;
  if (mode === "denied") b.innerHTML = `<h2>Cuenta sin autorización</h2><p class="note">${esc(A.user?.email || "")} no está en la lista de administradores de VOSSEL. Pide que agreguen tu correo.</p><button class="abtn is-primary" id="out" type="button">Cerrar sesión</button>`;
  $$("[data-m]", b).forEach(x => x.addEventListener("click", () => showAuth(x.dataset.m)));
  $("#out", b)?.addEventListener("click", async () => { await sb.auth.signOut(); showAuth("login"); });
  $("#f", b)?.addEventListener("submit", async e => {
    e.preventDefault(); const fd = new FormData(e.target); const email = String(fd.get("email") || "").trim(); const password = String(fd.get("password") || "");
    const btn = $("button[type=submit]", e.target); btn.disabled = true;
    try {
      const redirect = location.origin + location.pathname;
      if (mode === "login") { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; await start(); }
      if (mode === "signup") { if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres."); const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect } }); if (error) throw error; showAuth("login", "Listo. Revisa tu correo para confirmar el acceso y después entra aquí."); }
      if (mode === "reset") { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect }); if (error) throw error; showAuth("login", "Si el correo existe, te llegará un enlace para crear una nueva contraseña."); }
      if (mode === "newpass") { if (password.length < 8) throw new Error("Mínimo 8 caracteres."); const { error } = await sb.auth.updateUser({ password }); if (error) throw error; history.replaceState(null, "", location.pathname); await start(); toast("Contraseña actualizada"); }
    } catch (err) {
      const t = /Invalid login/i.test(err.message) ? "Correo o contraseña incorrectos." : /not confirmed/i.test(err.message) ? "Confirma tu correo antes de entrar." : err.message;
      showAuth(mode, "!" + t);
    }
  });
}

let started = false;
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return showAuth("login");
  A.user = session.user;
  const { data: ok, error } = await sb.rpc("is_admin");
  if (error) { showAuth("login", "!" + error.message); return; }
  if (!ok) return showAuth("denied");
  $("#auth").hidden = true; $("#boot").hidden = true; $("#app").hidden = false;
  $("#userEmail").textContent = A.user.email;
  await loadAll();
  if (!started) { started = true; addEventListener("hashchange", onHash); }
  if (!location.hash.startsWith("#/")) history.replaceState(null, "", "#/dashboard");
  await route();
}
sb.auth.onAuthStateChange((ev) => {
  if (ev === "PASSWORD_RECOVERY") setTimeout(() => showAuth("newpass"), 0);
  if (ev === "SIGNED_OUT") { A.user = null; }
});

/* ================================================= datos ================================================= */
async function loadAll() {
  const [p, c, s, m, r] = await Promise.all([
    sb.from("draft_products").select("*").eq("deleted", false).order("position").order("created_at"),
    sb.from("draft_categories").select("*").order("position"),
    sb.from("draft_settings").select("*").eq("id", 1).maybeSingle(),
    sb.from("media").select("*").eq("archived", false).order("created_at", { ascending: false }),
    sb.from("releases").select("id,published_at,published_by,summary,snapshot").order("id", { ascending: false }).limit(1)
  ]);
  for (const x of [p, c, s, m, r]) if (x.error) throw x.error;
  A.products = p.data; A.categories = c.data; A.settings = s.data?.data || {}; A.media = m.data; A.live = r.data[0] || null;
  await refreshStatus();
}
async function refreshStatus() {
  try { A.diff = await computeDiff(); } catch (e) { A.diff = null; console.warn(e); }
  const pill = $("#statusPill");
  if (!A.diff) { pill.textContent = "Estado desconocido"; pill.className = "pill"; return; }
  const n = A.diff.count;
  pill.textContent = n ? `${n} ${n === 1 ? "cambio" : "cambios"} sin publicar` : "Todo publicado";
  pill.className = `pill ${n ? "is-pending" : "is-ok"}`;
}
function diffObj(a, b, prefix = "", depth = 0) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]); const out = [];
  for (const k of keys) {
    const x = a?.[k], y = b?.[k];
    if (stable(x) === stable(y)) continue;
    if (depth < 1 && x && y && typeof x === "object" && typeof y === "object" && !Array.isArray(x)) out.push(...diffObj(x, y, `${prefix}${k}.`, depth + 1));
    else out.push(prefix + k);
  }
  return out;
}
async function computeDiff() {
  const { data: next, error } = await sb.rpc("get_preview", { include_drafts: false });
  if (error) throw error;
  const live = A.live?.snapshot || { products: [], categories: [], settings: {} };
  const strip = p => { const { complete, ...r } = p; return r; };
  const L = new Map((live.products || []).map(p => [p.id, strip(p)])), N = new Map((next.products || []).map(p => [p.id, strip(p)]));
  const added = [...N.values()].filter(p => !L.has(p.id));
  const removed = [...L.values()].filter(p => !N.has(p.id));
  const changed = [...N.values()].filter(p => L.has(p.id) && stable(p) !== stable(L.get(p.id))).map(p => ({ p, fields: diffObj(L.get(p.id), p) }));
  const settings = diffObj(live.settings || {}, next.settings || {});
  const LC = new Map((live.categories || []).map(c => [c.id, c])), NC = new Map((next.categories || []).map(c => [c.id, c]));
  const cats = [...new Set([...LC.keys(), ...NC.keys()])].filter(id => stable(LC.get(id)) !== stable(NC.get(id))).map(id => ({ id, name: (NC.get(id) || LC.get(id)).name, kind: !LC.has(id) ? "nueva" : !NC.has(id) ? "eliminada" : "modificada" }));
  const blocked = A.products.filter(r => r.data.status === "published" && !isComplete(r.data));
  return { added, removed, changed, settings, cats, blocked, next, count: added.length + removed.length + changed.length + (settings.length ? 1 : 0) + cats.length };
}

/* ================================================= router ================================================= */
async function onHash() {
  if (A.dirty) {
    const r = await confirmBox({ title: "Tienes cambios sin guardar", body: `<p>Si sales ahora se perderán. ¿Quieres guardarlos como borrador?</p>`, ok: "Guardar y salir", extra: `<button class="abtn is-danger-ghost" data-r="leave" type="button">Salir sin guardar</button>` });
    if (r === "ok") { const ok = await A.saveFn?.(); if (!ok) { history.replaceState(null, "", A.lastHash); return; } }
    else if (r === "cancel") { history.replaceState(null, "", A.lastHash); return; }
    A.dirty = false;
  }
  route();
}
async function route() {
  const [, v = "dashboard", id] = location.hash.split("/");
  A.view = v; A.lastHash = location.hash; A.dirty = false; A.saveFn = null;
  $$("#sideNav a").forEach(a => a.toggleAttribute("aria-current", a.dataset.v === v || (v === "product" && a.dataset.v === "products")));
  $$("#sideNav a[aria-current]").forEach(a => a.setAttribute("aria-current", "page"));
  $("#side").classList.remove("is-open");
  $("#viewTitle").textContent = VIEWS[v] || "VOSSEL";
  const c = $("#content");
  try {
    if (v === "dashboard") viewDashboard(c);
    else if (v === "products") viewProducts(c);
    else if (v === "inventory") viewInventory(c);
    else if (v === "reservations") await viewReservations(c);
    else if (v === "product") viewProduct(c, decodeURIComponent(id || "new"));
    else if (v === "media") viewMedia(c);
    else if (v === "categories") viewCategories(c);
    else if (v === "content") viewContent(c);
    else if (v === "settings") viewSettings(c);
    else if (v === "history") await viewHistory(c);
    else c.innerHTML = `<div class="panel">Vista no encontrada.</div>`;
  } catch (e) { fail(e, "Error al mostrar la vista"); }
  $("#btnSave").disabled = !A.saveFn;
  scrollTo(0, 0);
}
function markDirty() { if (!A.dirty) { A.dirty = true; $("#btnSave").classList.add("is-primary"); } }
function clearDirty() { A.dirty = false; $("#btnSave").classList.remove("is-primary"); }
addEventListener("beforeunload", e => { if (A.dirty) { e.preventDefault(); e.returnValue = ""; } });

/* ================================================= Inicio ================================================= */
function viewDashboard(c) {
  const ps = A.products.map(r => r.data);
  const pub = A.products.filter(r => r.data.status === "published" && isComplete(r.data));
  const pending = A.products.filter(r => !isComplete(r.data));
  const noPhotos = ps.filter(p => !(p.images || []).length);
  const cats = A.categories.filter(x => (x.data.type || "category") === "category").length;
  const cols = A.categories.length - cats;
  const wa = String(A.settings?.whatsapp?.number || "");
  c.innerHTML = `
  <div class="stats">
    <div class="stat"><b>${ps.length}</b><span>Productos</span></div>
    <div class="stat"><b>${pub.length}</b><span>Publicados</span></div>
    <div class="stat"><b>${ps.length - pub.length}</b><span>En borrador</span></div>
    <div class="stat ${pending.length ? "is-alert" : ""}"><b>${pending.length}</b><span>Por completar</span></div>
    <div class="stat ${noPhotos.length ? "is-alert" : ""}"><b>${noPhotos.length}</b><span>Sin fotos</span></div>
    <div class="stat"><b>${cats}</b><span>Categorías</span></div>
    <div class="stat"><b>${cols}</b><span>Colecciones</span></div>
  </div>
  <div class="grid2">
    <div class="panel"><h2>Publicación</h2>
      <ul class="list">
        <li><span>Última publicación</span><b>${A.live ? `#${A.live.id} · ${fmtDate(A.live.published_at)}` : "—"}</b></li>
        <li><span>Publicada por</span><span>${esc(A.live?.published_by || "—")}</span></li>
        <li><span>Productos visibles en la tienda</span><b>${A.live?.snapshot?.products?.length ?? 0}</b></li>
        <li><span>Cambios sin publicar</span><b>${A.diff?.count ?? "—"}</b></li>
        <li><span>WhatsApp</span>${/^\d{10,15}$/.test(wa.replace(/\D/g, "")) ? `<span>${esc(wa)}</span>` : `<a href="#/settings" class="miss">Pendiente de configurar</a>`}</li>
        <li><span>Temporada navideña</span><span>${A.settings?.season?.christmas ? "Activa" : "Desactivada"}</span></li>
      </ul>
    </div>
    <div class="panel"><div class="panel-head"><h2>Para completar</h2><a class="abtn is-sm" href="#/products">Ver productos</a></div>
      ${pending.length ? `<ul class="list">${pending.map(r => `<li><a href="#/product/${r.id}">${esc(r.data.name)}</a><span class="miss">Falta: ${missingFields(r.data).join(", ")}</span></li>`).join("")}</ul>` : `<p class="muted">Todos los productos tienen los datos mínimos para publicarse.</p>`}
    </div>
  </div>
  <div class="panel"><h2>Cómo publicar</h2>
    <ol style="margin:0;padding-left:18px;line-height:1.8">
      <li>Edita un producto: captura <b>precio</b> y <b>tallas</b>, revisa fotos y marca el estado <b>Publicado</b>.</li>
      <li>Pulsa <b>Guardar borrador</b>. Nada cambia todavía en la tienda.</li>
      <li>Pulsa <b>Vista previa</b> para ver cómo quedará.</li>
      <li>Pulsa <b>Publicar cambios</b>, revisa el resumen y confirma.</li>
    </ol>
  </div>`;
}

/* ================================================= Productos ================================================= */
let pf = { q: "", cat: "", status: "" };
function viewProducts(c) {
  c.innerHTML = `<div class="panel">
    <div class="panel-head"><div class="row">
      <input class="inp" id="pq" type="search" placeholder="Buscar…" value="${esc(pf.q)}" style="width:220px">
      <select class="inp" id="pcat" style="width:auto"><option value="">Todas las categorías</option>${A.categories.filter(x => (x.data.type || "category") === "category").map(x => `<option value="${x.id}" ${pf.cat === x.id ? "selected" : ""}>${esc(x.data.name)}</option>`).join("")}</select>
      <select class="inp" id="pst" style="width:auto"><option value="">Todos los estados</option><option value="published" ${pf.status === "published" ? "selected" : ""}>Publicado</option><option value="draft" ${pf.status === "draft" ? "selected" : ""}>Borrador</option><option value="incomplete" ${pf.status === "incomplete" ? "selected" : ""}>Por completar</option></select>
    </div><a class="abtn is-primary" href="#/product/new">+ Nuevo producto</a></div>
    <div class="table-wrap"><table class="t"><thead><tr><th></th><th>Producto</th><th>Modelo</th><th>Categoría</th><th>Precio</th><th>Estado</th><th></th></tr></thead><tbody id="ptb"></tbody></table></div>
  </div>`;
  const draw = () => {
    const q = pf.q.toLowerCase();
    const rows = A.products.filter(r => {
      const p = r.data;
      if (q && !`${p.name} ${p.model} ${p.slug} ${(p.tags || []).join(" ")}`.toLowerCase().includes(q)) return false;
      if (pf.cat && p.category !== pf.cat) return false;
      if (pf.status === "incomplete") return !isComplete(p);
      if (pf.status && p.status !== pf.status) return false;
      return true;
    });
    $("#ptb").innerHTML = rows.length ? rows.map(r => {
      const p = r.data, miss = missingFields(p), i = A.products.indexOf(r);
      const st = p.status === "published" ? (miss.length ? `<span class="pill is-warn">Publicado · bloqueado</span>` : `<span class="pill is-pub">Publicado</span>`) : `<span class="pill is-draft">Borrador</span>`;
      return `<tr data-id="${r.id}">
        <td>${p.images?.[0] ? `<img class="thumbsm" src="${esc(imageUrl(p.images[0]))}" alt="" loading="lazy">` : `<div class="thumbsm"></div>`}</td>
        <td class="tname"><a href="#/product/${r.id}">${esc(p.name)}</a><small>${esc(p.brand || "")} · ${esc(p.slug)}</small>${miss.length ? `<div class="miss">Falta: ${miss.join(", ")}</div>` : ""}</td>
        <td>${esc(p.model || "—")}</td><td>${esc(catName(p.category))}</td>
        <td>${Number(p.price) > 0 ? money(p.price, cur()) : `<span class="miss">—</span>`}</td><td>${st}</td>
        <td><div class="actions">
          <button class="abtn is-sm is-icon" data-a="up" title="Subir" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="abtn is-sm is-icon" data-a="down" title="Bajar" ${i === A.products.length - 1 ? "disabled" : ""}>↓</button>
          <a class="abtn is-sm" href="#/product/${r.id}">Editar</a>
          <button class="abtn is-sm" data-a="dup">Duplicar</button>
          <button class="abtn is-sm is-danger-ghost" data-a="del">Eliminar</button>
        </div></td></tr>`;
    }).join("") : `<tr><td colspan="7" class="muted" style="padding:28px;text-align:center">Sin resultados.</td></tr>`;
  };
  draw();
  $("#pq").addEventListener("input", e => { pf.q = e.target.value; draw(); });
  $("#pcat").addEventListener("change", e => { pf.cat = e.target.value; draw(); });
  $("#pst").addEventListener("change", e => { pf.status = e.target.value; draw(); });
  $("#ptb").addEventListener("click", async e => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const id = b.closest("tr").dataset.id, r = A.products.find(x => x.id === id);
    try {
      if (b.dataset.a === "dup") await duplicateProduct(r);
      if (b.dataset.a === "del") await deleteProduct(r);
      if (b.dataset.a === "up" || b.dataset.a === "down") await moveProduct(r, b.dataset.a === "up" ? -1 : 1);
      draw();
    } catch (err) { fail(err, "No se pudo completar"); }
  });
}
/* ================================================= Inventario ================================================= */
// Marcar prendas o tallas agotadas en un clic. Guarda en el borrador; la tienda lo muestra al publicar.
function viewInventory(c) {
  const draft = new Map(A.products.map(r => [r.id, clone({ availability: r.data.availability || "available", sizes: r.data.sizes || [] })]));
  const changed = () => A.products.filter(r => stable({ availability: r.data.availability || "available", sizes: r.data.sizes || [] }) !== stable(draft.get(r.id)));
  const cats = A.categories.filter(x => (x.data.type || "category") === "category");
  const groups = [...cats.map(k => [k.data.name, A.products.filter(r => r.data.category === k.id)]), ["Sin categoría", A.products.filter(r => !cats.some(k => k.id === r.data.category))]].filter(([, l]) => l.length);
  const AV = [["available", "Disponible"], ["preorder", "Sobre pedido"], ["soldout", "Agotado"]];
  c.innerHTML = `<div id="inv"><div class="panel inv-intro"><p>Toca <b>Agotado</b> para una prenda completa, o toca una talla para marcar solo esa talla como agotada (se tacha). Luego pulsa <b>Guardar y publicar</b> para que la tienda lo muestre.</p>
    <div class="row"><span class="hint" id="invN">Sin cambios</span><button class="abtn" id="invSave" type="button" disabled>Guardar borrador</button><button class="abtn is-primary" id="invPub" type="button" disabled>Guardar y publicar</button></div></div>
    ${groups.map(([name, list]) => `<div class="panel inv-group"><h2>${esc(name)}</h2><ul class="inv-list">${list.map(rw => { const p = rw.data, d = draft.get(rw.id);
      return `<li class="inv-item ${d.availability === "soldout" ? "is-out" : ""}" data-id="${rw.id}">
        ${p.images?.[0] ? `<img class="thumbsm" src="${esc(imageUrl(p.images[0]))}" alt="" loading="lazy">` : `<div class="thumbsm"></div>`}
        <div class="inv-name"><b>${esc(p.name)}</b><small>${esc(p.model || "")} · ${p.status === "published" ? "Publicado" : "Borrador"}${Number(p.price) > 0 ? " · " + money(p.price, cur()) : ""}</small></div>
        <div class="seg" role="radiogroup" aria-label="Disponibilidad de ${esc(p.name)}">${AV.map(([v, l]) => `<label><input type="radio" name="av-${rw.id}" value="${v}" ${d.availability === v ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <div class="inv-sizes">${(d.sizes || []).map((z, i) => `<button type="button" class="inv-size ${z.available === false ? "is-off" : ""}" data-s="${i}" aria-pressed="${z.available === false}" title="${z.available === false ? "Agotada: toca para reactivar" : "Toca para marcar agotada"}">${esc(z.label)}</button>`).join("") || `<span class="hint">Sin tallas</span>`}</div>
      </li>`; }).join("")}</ul></div>`).join("")}</div>`;
  const box = $("#inv");
  pendingBySlug().then(n => $$(".inv-item", box).forEach(li => { const p = A.products.find(r => r.id === li.dataset.id)?.data; const k = n[p?.slug] || 0;
    if (k) $(".inv-name small", li).insertAdjacentHTML("afterend", `<a class="pill is-warn" href="#/reservations">${k} ${k === 1 ? "apartado" : "apartados"}</a>`); })).catch(() => {});
  const refresh = () => {
    const n = changed().length;
    $("#invN").textContent = n ? `${n} ${n === 1 ? "prenda cambiada" : "prendas cambiadas"} sin guardar` : "Sin cambios";
    $("#invSave").disabled = $("#invPub").disabled = !n;
    n ? markDirty() : clearDirty();
  };
  box.addEventListener("change", e => {
    const li = e.target.closest(".inv-item"); if (!li || e.target.type !== "radio") return;
    const d = draft.get(li.dataset.id); d.availability = e.target.value; li.classList.toggle("is-out", d.availability === "soldout"); refresh();
  });
  box.addEventListener("click", e => {
    const b = e.target.closest(".inv-size"); if (!b) return;
    const d = draft.get(b.closest(".inv-item").dataset.id), z = d.sizes[+b.dataset.s];
    z.available = z.available === false; b.classList.toggle("is-off", z.available === false); b.setAttribute("aria-pressed", String(z.available === false)); refresh();
  });
  const save = async () => {
    const list = changed(); if (!list.length) return true;
    try {
      for (const rw of list) {
        const P = { ...clone(rw.data), ...clone(draft.get(rw.id)) };
        const { data, error } = await sb.from("draft_products").update({ data: P, updated_at: new Date().toISOString() }).eq("id", rw.id).select().single();
        if (error) throw error;
        await log("product", rw.id, "update", { name: P.name, fields: ["availability", "sizes"] });
        Object.assign(rw, data);
      }
      clearDirty(); await refreshStatus(); refresh();
      const back = list.filter(rw => rw.data.availability !== "soldout"), n = await pendingBySlug().catch(() => ({}));
      const waiting = back.reduce((s, rw) => s + (n[rw.data.slug] || 0), 0);
      toast(waiting ? `Inventario guardado. ${waiting} ${waiting === 1 ? "persona apartó" : "personas apartaron"} prendas que ya están disponibles: avísales en Apartados.` : `Inventario guardado (${list.length})`);
      return true;
    } catch (err) { fail(err, "No se pudo guardar el inventario"); return false; }
  };
  A.saveFn = save;
  $("#invSave").addEventListener("click", save);
  $("#invPub").addEventListener("click", async () => { if (await save()) $("#btnPublish").click(); });
}

/* ================================================= Apartados ================================================= */
// Clientes que pidieron aviso de una prenda agotada (tabla restock_requests, solo lectura para administradores).
async function pendingBySlug() {
  const { data, error } = await sb.from("restock_requests").select("product_slug").eq("status", "pending");
  if (error) throw error;
  return data.reduce((a, r) => (a[r.product_slug] = (a[r.product_slug] || 0) + 1, a), {});
}
let rf = "pending";
async function viewReservations(c) {
  c.innerHTML = `<div class="panel"><p class="hint">Cargando…</p></div>`;
  const { data, error } = await sb.from("restock_requests").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  const bySlug = slug => A.products.find(r => r.data.slug === slug)?.data;
  const isBack = (q) => { const p = bySlug(q.product_slug); if (!p || p.availability === "soldout") return false; const z = (p.sizes || []).find(s => s.label === q.size); return !z || z.available !== false; };
  const link = slug => new URL(`#/p/${encodeURIComponent(slug)}`, SITE_ROOT).href;
  const mail = (list) => { const q = list[0], p = bySlug(q.product_slug), name = p?.name || q.product_name || q.product_slug;
    const subject = `Ya está disponible: ${name}`;
    const body = `Hola${list.length === 1 ? " " + q.name.split(" ")[0] : ""}:\n\nLa pieza que apartaste en VOSSEL ya está disponible: ${name}${list.length === 1 && q.size ? " (talla " + q.size + ")" : ""}.\n\nPuedes verla y pedirla aquí: ${link(q.product_slug)}\n\nGracias por esperar.\nVOSSEL`;
    const to = list.length === 1 ? q.email : "";
    const bcc = list.length > 1 ? `&bcc=${encodeURIComponent(list.map(x => x.email).join(","))}` : "";
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}${bcc}&body=${encodeURIComponent(body)}`; };
  const rows = data.filter(q => rf === "all" || q.status === rf);
  const groups = [...new Set(rows.map(q => q.product_slug))].map(slug => [slug, rows.filter(q => q.product_slug === slug)]);
  c.innerHTML = `<div class="panel"><div class="panel-head"><h2>Apartados</h2>
      <div class="seg" role="radiogroup" aria-label="Filtro">${[["pending", "Pendientes"], ["notified", "Avisados"], ["all", "Todos"]].map(([v, l]) => `<label><input type="radio" name="rf" value="${v}" ${rf === v ? "checked" : ""}><span>${l} (${v === "all" ? data.length : data.filter(q => q.status === v).length})</span></label>`).join("")}</div></div>
      <p class="hint">Cuando una prenda vuelva (panel → Inventario → Disponible), pulsa <b>Avisar</b>: se abre tu correo con el mensaje listo. Después márcalo como avisado. Usa estos correos solo para este aviso.</p></div>
    ${groups.length ? groups.map(([slug, list]) => { const p = bySlug(slug), back = list.filter(q => q.status === "pending" && isBack(q));
      return `<div class="panel inv-group"><div class="panel-head"><h2>${esc(p?.name || list[0].product_name || slug)}</h2>
        <div class="row">${p?.availability === "soldout" ? `<span class="pill is-warn">Sigue agotado</span>` : `<span class="pill is-ok">Disponible</span>`}
        ${back.length > 1 ? `<a class="abtn is-sm is-primary" data-mailall="${esc(slug)}" href="${esc(mail(back))}">Avisar a los ${back.length} disponibles</a>` : ""}</div></div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Nombre</th><th>Talla</th><th>Correo</th><th>Fecha</th><th>Estado</th><th></th></tr></thead><tbody>
        ${list.map(q => `<tr data-id="${q.id}"><td>${esc(q.name)}</td><td>${esc(q.size || "—")}</td><td><a href="mailto:${esc(q.email)}">${esc(q.email)}</a></td><td>${fmtDate(q.created_at)}</td>
          <td>${q.status === "notified" ? `<span class="pill is-ok">Avisado</span>` : isBack(q) ? `<span class="pill is-pending">Listo para avisar</span>` : `<span class="pill is-draft">Esperando</span>`}</td>
          <td><div class="actions">${q.status === "pending" ? `<a class="abtn is-sm ${isBack(q) ? "is-primary" : ""}" data-a="mail" href="${esc(mail([q]))}">Avisar</a><button class="abtn is-sm" data-a="done">Marcar avisado</button>` : `<button class="abtn is-sm" data-a="undo">Volver a pendiente</button>`}
          <button class="abtn is-sm is-danger-ghost" data-a="del">Eliminar</button></div></td></tr>`).join("")}</tbody></table></div></div>`; }).join("") : `<div class="panel"><p class="muted">No hay apartados ${rf === "pending" ? "pendientes" : rf === "notified" ? "avisados" : ""}.</p></div>`}`;
  const setStatus = async (ids, status) => {
    const { error } = await sb.from("restock_requests").update({ status, notified_at: status === "notified" ? new Date().toISOString() : null }).in("id", ids);
    if (error) throw error;
    await log("restock", ids.join(","), "update", { status, n: ids.length });
  };
  $$("input[name=rf]", c).forEach(i => i.addEventListener("change", () => { rf = i.value; viewReservations(c).catch(e => fail(e)); }));
  c.querySelectorAll("[data-a], [data-mailall]").forEach(el => el.addEventListener("click", async () => {
    try {
      if (el.dataset.mailall) {
        const ids = [...el.closest(".inv-group").querySelectorAll("tr[data-id]")].map(tr => data.find(q => q.id === tr.dataset.id)).filter(q => q.status === "pending" && isBack(q)).map(q => q.id);
        setTimeout(async () => { if (await confirmBox({ title: "¿Enviaste el aviso?", body: `<p>Si ya enviaste el correo, marca a estas ${ids.length} personas como avisadas.</p>`, ok: "Sí, marcar avisadas" }) === "ok") { await setStatus(ids, "notified"); viewReservations(c); } }, 600);
        return;
      }
      const id = el.closest("tr").dataset.id, a = el.dataset.a;
      if (a === "mail") { setTimeout(async () => { if (await confirmBox({ title: "¿Enviaste el aviso?", body: "<p>Si ya enviaste el correo, márcalo como avisado.</p>", ok: "Sí, marcar avisado" }) === "ok") { await setStatus([id], "notified"); viewReservations(c); } }, 600); return; }
      if (a === "done") await setStatus([id], "notified");
      if (a === "undo") await setStatus([id], "pending");
      if (a === "del") {
        if (await confirmBox({ title: "Eliminar apartado", danger: true, ok: "Eliminar", body: "<p>Se borrará este apartado y sus datos. No se puede deshacer.</p>" }) !== "ok") return;
        const { error } = await sb.from("restock_requests").delete().eq("id", id); if (error) throw error;
        await log("restock", id, "delete", null);
      }
      viewReservations(c);
    } catch (e) { fail(e, "No se pudo actualizar"); }
  }));
}

async function normalizePositions() {
  const ups = A.products.map((r, i) => r.position !== i ? sb.from("draft_products").update({ position: i }).eq("id", r.id).then(x => { if (x.error) throw x.error; r.position = i; }) : null).filter(Boolean);
  await Promise.all(ups);
}
async function moveProduct(r, dir) {
  const i = A.products.indexOf(r), j = i + dir; if (j < 0 || j >= A.products.length) return;
  [A.products[i], A.products[j]] = [A.products[j], A.products[i]];
  await normalizePositions(); await log("product", r.id, "reorder", { name: r.data.name, to: j + 1 }); await refreshStatus();
}
function uniqueSlug(base, exceptId) {
  let s = slugify(base) || "producto", n = 2; const taken = new Set(A.products.filter(r => r.id !== exceptId).map(r => r.data.slug));
  const b = s; while (taken.has(s)) s = `${b}-${n++}`; return s;
}
async function duplicateProduct(r) {
  const d = clone(r.data); d.name = `${d.name} (copia)`; d.slug = uniqueSlug(d.slug + "-copia"); d.status = "draft";
  const { data, error } = await sb.from("draft_products").insert({ data: d, position: A.products.length }).select().single();
  if (error) throw error;
  A.products.push(data); await log("product", data.id, "duplicate", { from: r.data.name, name: d.name });
  toast("Producto duplicado como borrador"); await refreshStatus();
}
async function deleteProduct(r) {
  const live = (A.live?.snapshot?.products || []).some(p => p.id === r.id);
  const ans = await confirmBox({ title: `Eliminar «${r.data.name}»`, danger: true, ok: "Eliminar",
    body: `<p>El producto se quitará del panel${live ? " y, al publicar, también de la tienda" : ""}. Sus fotos <b>no</b> se borran: siguen en la biblioteca.</p><p class="muted">Puedes recuperarlo con «Descartar cambios» mientras no publiques.</p>` });
  if (ans !== "ok") return;
  const { error } = await sb.from("draft_products").update({ deleted: true, updated_at: new Date().toISOString() }).eq("id", r.id);
  if (error) throw error;
  A.products = A.products.filter(x => x !== r);
  await log("product", r.id, "delete", { name: r.data.name }); toast("Producto eliminado del borrador"); await refreshStatus();
}

/* ---------- editor ---------- */
function blankProduct() {
  return { slug: "", name: "", brand: "ESSENTIALS", model: "", category: A.categories.find(c => (c.data.type || "category") === "category")?.id || "", price: null, compare_at: null, description: "", sizes: [], colors: [], availability: "available", images: [], tags: [], collections: [], status: "draft", notes: "" };
}
function viewProduct(c, id) {
  const row = id === "new" ? null : A.products.find(r => r.id === id);
  if (id !== "new" && !row) { c.innerHTML = `<div class="panel">Producto no encontrado. <a href="#/products">Volver</a></div>`; return; }
  const P = clone(row ? row.data : blankProduct());
  const original = stable(P);
  $("#viewTitle").textContent = row ? P.name : "Nuevo producto";
  const catsOpt = A.categories.filter(x => (x.data.type || "category") === "category");
  const cols = A.categories.filter(x => x.data.type === "collection");
  c.innerHTML = `<div class="editor">
    <form class="stack" id="pform" novalidate>
      <div class="panel"><h2>Datos</h2><div class="stack">
        <div class="grid2">
          <label class="field" data-f="name"><span>Nombre *</span><input type="text" name="name" value="${esc(P.name)}" required maxlength="120"></label>
          <label class="field" data-f="slug"><span>URL (slug)</span><input type="text" name="slug" value="${esc(P.slug)}" maxlength="80" placeholder="se genera del nombre"><small>Aparece en la dirección: #/p/<b id="slugv">${esc(P.slug || "…")}</b></small></label>
        </div>
        <div class="grid3">
          <label class="field"><span>Marca</span><input type="text" name="brand" value="${esc(P.brand)}" maxlength="60"></label>
          <label class="field"><span>Modelo</span><input type="text" name="model" value="${esc(P.model)}" list="models" maxlength="60"><datalist id="models">${MODELS.map(m => `<option value="${m}">`).join("")}</datalist></label>
          <label class="field" data-f="category"><span>Categoría *</span><select name="category"><option value="">—</option>${catsOpt.map(x => `<option value="${x.id}" ${P.category === x.id ? "selected" : ""}>${esc(x.data.name)}</option>`).join("")}</select></label>
        </div>
        <div class="grid3">
          <label class="field" data-f="price"><span>Precio (${esc(cur())}) *</span><input type="number" name="price" min="0" step="0.01" inputmode="decimal" value="${P.price ?? ""}"></label>
          <label class="field" data-f="compare_at"><span>Precio anterior (opcional)</span><input type="number" name="compare_at" min="0" step="0.01" inputmode="decimal" value="${P.compare_at ?? ""}"><small>Solo si hay descuento real. Debe ser mayor al precio.</small></label>
          <label class="field"><span>Disponibilidad</span><select name="availability">
            <option value="available" ${P.availability === "available" ? "selected" : ""}>Disponible</option>
            <option value="preorder" ${P.availability === "preorder" ? "selected" : ""}>Sobre pedido</option>
            <option value="soldout" ${P.availability === "soldout" ? "selected" : ""}>Agotado</option></select></label>
        </div>
        <label class="field"><span>Descripción</span><textarea name="description" maxlength="2000">${esc(P.description)}</textarea></label>
      </div></div>

      <div class="panel"><h2>Tallas *</h2>
        <p class="hint" style="margin:0 0 12px">Agrega solo las tallas que realmente tienes. Toca una talla para marcarla agotada (tachada) o volver a activarla.</p>
        <div class="chips" id="sizes"></div>
        <div class="row" style="margin-top:12px"><input class="inp" id="sizeIn" placeholder="Talla (ej. M, 30, Única)" style="width:200px" maxlength="20"><button class="abtn is-sm" type="button" id="sizeAdd">Agregar</button>
          <span class="hint">Rápido:</span>${SIZE_HELPERS.map(s => `<button class="abtn is-sm" type="button" data-qs="${s}">${s}</button>`).join("")}</div>
      </div>

      <div class="panel"><h2>Colores</h2><div class="stack" id="colors"></div><button class="abtn is-sm" type="button" id="colorAdd" style="margin-top:12px">+ Agregar color</button></div>

      <div class="panel"><div class="panel-head"><h2>Fotos *</h2><div class="row">
        <button class="abtn is-sm" type="button" id="fromLib">Elegir de la biblioteca</button>
        <label class="abtn is-sm is-primary">Subir fotos<input type="file" id="upl" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div></div>
        <p class="hint" style="margin:0 0 12px">La primera foto es la principal. Quitar una foto del producto no borra el archivo.</p>
        <div class="photos" id="photos"></div>
        <div class="drop" id="drop" style="margin-top:12px">Arrastra fotos aquí para subirlas (JPG, PNG o WebP). Se optimizan a WebP de hasta 1600 px.</div>
      </div>

      <div class="panel"><h2>Organización</h2><div class="stack">
        <div class="field"><span class="flabel">Colecciones</span><div class="row">${cols.length ? cols.map(x => `<label class="check"><input type="checkbox" name="collections" value="${x.id}" ${(P.collections || []).includes(x.id) ? "checked" : ""}> ${esc(x.data.name)}</label>`).join("") : `<span class="hint">No hay colecciones.</span>`}</div></div>
        <label class="field"><span>Etiquetas (separadas por coma)</span><input type="text" name="tags" value="${esc((P.tags || []).join(", "))}"><small>«nuevo» muestra la etiqueta Nuevo en la tienda.</small></label>
        <label class="field"><span>Notas internas (no se muestran)</span><textarea name="notes" style="min-height:70px">${esc(P.notes || "")}</textarea></label>
      </div></div>
    </form>

    <aside class="editor-side">
      <div class="panel"><div class="preview-card" id="pv"></div></div>
      <div class="panel"><h2>Estado</h2>
        <div class="seg" role="radiogroup" aria-label="Estado"><label><input type="radio" name="status" value="draft" form="pform" ${P.status !== "published" ? "checked" : ""}><span>Borrador</span></label><label><input type="radio" name="status" value="published" form="pform" ${P.status === "published" ? "checked" : ""}><span>Publicado</span></label></div>
        <p class="hint" id="stHint" style="margin:12px 0"></p>
        <ul class="checklist" id="chk"></ul>
        <div class="row" style="margin-top:16px"><button class="abtn is-primary" type="button" id="saveP">Guardar borrador</button>${row ? `<button class="abtn is-sm" type="button" id="dupP">Duplicar</button><button class="abtn is-sm is-danger-ghost" type="button" id="delP">Eliminar</button>` : ""}</div>
        ${row ? `<p class="hint" style="margin-top:12px">Última edición: ${fmtDate(row.updated_at)}</p>` : ""}
      </div>
    </aside></div>`;

  const f = $("#pform");
  const sync = () => {
    const fd = new FormData(f);
    P.name = String(fd.get("name") || "").trim(); P.brand = String(fd.get("brand") || "").trim(); P.model = String(fd.get("model") || "").trim();
    P.category = String(fd.get("category") || ""); P.availability = String(fd.get("availability") || "available");
    P.description = String(fd.get("description") || "").trim(); P.notes = String(fd.get("notes") || "").trim();
    const num = v => (v === "" || v === null ? null : Math.round(Number(v) * 100) / 100);
    P.price = num(fd.get("price")); P.compare_at = num(fd.get("compare_at"));
    P.tags = String(fd.get("tags") || "").split(",").map(t => t.trim()).filter(Boolean);
    P.collections = fd.getAll("collections").map(String);
    const typed = String(fd.get("slug") || "").trim();
    P.slug = typed ? slugify(typed) : uniqueSlug(P.name || "producto", row?.id);
    P.status = $("input[name=status]:checked")?.value || "draft";
    $("#slugv").textContent = P.slug || "…";
  };
  const drawSide = () => {
    const miss = missingFields(P), ok = !miss.length;
    const pubR = $("input[name=status][value=published]");
    pubR.disabled = !ok;
    if (!ok && pubR.checked) { $("input[name=status][value=draft]").checked = true; P.status = "draft"; }
    $("#stHint").innerHTML = ok ? (P.status === "published" ? "Se mostrará en la tienda al <b>publicar cambios</b>." : "Listo para marcar como Publicado.") : `Para publicarlo falta: <b>${miss.join(", ")}</b>.`;
    $("#chk").innerHTML = [["nombre", "Nombre"], ["categoría", "Categoría"], ["precio", "Precio"], ["tallas", "Al menos una talla"], ["fotos", "Al menos una foto"]].map(([k, l]) => `<li class="${miss.includes(k) ? "no" : ""}">${l}</li>`).join("");
    const im = P.images?.[0];
    $("#pv").innerHTML = im ? `<img src="${esc(imageUrl(im))}" alt="">` : `<span class="hint">Sin foto</span>`;
  };
  const drawSizes = () => {
    $("#sizes").innerHTML = (P.sizes || []).map((s, i) => `<span class="schip ${s.available === false ? "is-off" : ""}"><button type="button" class="schip-label" data-t="${i}" title="Disponible / agotada">${esc(s.label)}</button><button type="button" class="x" data-x="${i}" aria-label="Quitar ${esc(s.label)}">✕</button></span>`).join("") || `<span class="hint">Sin tallas.</span>`;
  };
  const addSize = label => { label = String(label || "").trim().toUpperCase(); if (!label) return; if ((P.sizes || []).some(s => s.label.toUpperCase() === label)) return toast("Esa talla ya está"); P.sizes.push({ label, available: true }); drawSizes(); drawSide(); markDirty(); };
  const drawColors = () => {
    $("#colors").innerHTML = (P.colors || []).map((col, i) => `<div class="colorrow" data-i="${i}"><input class="inp" type="text" value="${esc(col.name)}" data-cn placeholder="Nombre del color" maxlength="40"><input type="color" value="${esc(/^#[0-9a-f]{6}$/i.test(col.hex || "") ? col.hex : "#BDB6AB")}" data-ch aria-label="Tono"><span class="hint">${esc(col.hex || "")}</span><button class="abtn is-sm is-danger-ghost" type="button" data-cx>Quitar</button></div>`).join("") || `<span class="hint">Sin colores.</span>`;
  };
  const drawPhotos = () => {
    $("#photos").innerHTML = (P.images || []).map((im, i) => `<div class="photo ${i === 0 ? "is-main" : ""}" data-i="${i}">
      ${i === 0 ? `<span class="pill is-pub badge">Principal</span>` : ""}
      <img src="${esc(imageUrl(im))}" alt="${esc(im.alt || "")}" data-zoom loading="lazy">
      <input class="inp" type="text" value="${esc(im.alt || "")}" data-alt placeholder="Texto alternativo" aria-label="Texto alternativo">
      <div class="photo-tools">
        <button class="abtn is-sm is-icon" type="button" data-pm="-1" title="Mover a la izquierda" ${i === 0 ? "disabled" : ""}>←</button>
        <button class="abtn is-sm is-icon" type="button" data-pm="1" title="Mover a la derecha" ${i === P.images.length - 1 ? "disabled" : ""}>→</button>
        ${i ? `<button class="abtn is-sm" type="button" data-main>Principal</button>` : ""}
        <button class="abtn is-sm is-danger-ghost" type="button" data-prm>Quitar</button>
      </div>${im.origin ? `<small>${esc(im.origin)}</small>` : ""}</div>`).join("") || `<span class="hint">Sin fotos.</span>`;
  };
  drawSizes(); drawColors(); drawPhotos(); sync(); drawSide();

  f.addEventListener("input", e => { if (e.target.closest("#colors, #photos")) return; sync(); drawSide(); markDirty(); });
  $$("input[name=status]").forEach(r => r.addEventListener("change", () => { sync(); drawSide(); markDirty(); }));
  $("#sizes").addEventListener("click", e => {
    const t = e.target.closest("[data-t]"), x = e.target.closest("[data-x]");
    if (t) { const s = P.sizes[+t.dataset.t]; s.available = s.available === false; }
    if (x) P.sizes.splice(+x.dataset.x, 1);
    if (t || x) { drawSizes(); drawSide(); markDirty(); }
  });
  $("#sizeAdd").addEventListener("click", () => { addSize($("#sizeIn").value); $("#sizeIn").value = ""; $("#sizeIn").focus(); });
  $("#sizeIn").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#sizeAdd").click(); } });
  $$("[data-qs]").forEach(b => b.addEventListener("click", () => addSize(b.dataset.qs)));
  $("#colorAdd").addEventListener("click", () => { P.colors.push({ name: "", hex: "#BDB6AB" }); drawColors(); markDirty(); $("#colors .colorrow:last-child input").focus(); });
  $("#colors").addEventListener("input", e => {
    const r = e.target.closest(".colorrow"); if (!r) return; const col = P.colors[+r.dataset.i];
    if (e.target.matches("[data-cn]")) col.name = e.target.value; if (e.target.matches("[data-ch]")) { col.hex = e.target.value.toUpperCase(); $(".hint", r).textContent = col.hex; }
    markDirty();
  });
  $("#colors").addEventListener("click", e => { const b = e.target.closest("[data-cx]"); if (!b) return; P.colors.splice(+b.closest(".colorrow").dataset.i, 1); drawColors(); markDirty(); });
  $("#photos").addEventListener("input", e => { if (e.target.matches("[data-alt]")) { P.images[+e.target.closest(".photo").dataset.i].alt = e.target.value; markDirty(); } });
  $("#photos").addEventListener("click", e => {
    const ph = e.target.closest(".photo"); if (!ph) return; const i = +ph.dataset.i;
    if (e.target.matches("[data-zoom]")) return lightbox(P.images[i]);
    const mv = e.target.closest("[data-pm]");
    if (mv) { const j = i + +mv.dataset.pm; [P.images[i], P.images[j]] = [P.images[j], P.images[i]]; }
    else if (e.target.closest("[data-main]")) P.images.unshift(P.images.splice(i, 1)[0]);
    else if (e.target.closest("[data-prm]")) P.images.splice(i, 1);
    else return;
    drawPhotos(); drawSide(); markDirty();
  });
  const onFiles = async files => {
    const list = [...files].filter(fl => /^image\/(jpeg|png|webp)$/.test(fl.type));
    if (!list.length) return toast("Formato no admitido. Usa JPG, PNG o WebP.", true);
    for (const fl of list) {
      try { toast(`Subiendo ${fl.name}…`); const im = await uploadImage(fl, P.model || P.slug || "producto"); P.images.push(im); drawPhotos(); drawSide(); markDirty(); }
      catch (err) { fail(err, `No se pudo subir ${fl.name}`); }
    }
    toast("Fotos agregadas. Guarda el borrador para conservar el cambio.");
  };
  $("#upl").addEventListener("change", e => { onFiles(e.target.files); e.target.value = ""; });
  const drop = $("#drop");
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("is-over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
  drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("is-over"); onFiles(e.dataTransfer.files); });
  $("#fromLib").addEventListener("click", () => pickFromLibrary(P.images.map(i => i.path)).then(sel => { if (!sel.length) return; sel.forEach(m => P.images.push({ path: m.path, source: m.source, alt: P.name || "", origin: m.note || "" })); drawPhotos(); drawSide(); markDirty(); }));

  const save = async () => {
    sync();
    $$(".field.is-bad").forEach(x => x.classList.remove("is-bad"));
    const bad = k => { $(`[data-f=${k}]`)?.classList.add("is-bad"); };
    if (!P.name) { bad("name"); toast("El nombre es obligatorio", true); return false; }
    if (P.price !== null && !(P.price >= 0)) { bad("price"); toast("Precio no válido", true); return false; }
    if (P.compare_at !== null && !(P.price > 0 && P.compare_at > P.price)) { bad("compare_at"); toast("El precio anterior debe ser mayor al precio", true); return false; }
    if (A.products.some(r => r.id !== row?.id && r.data.slug === P.slug)) { bad("slug"); toast("Esa URL ya la usa otro producto", true); return false; }
    P.colors = (P.colors || []).filter(c => c.name.trim()).map(c => ({ name: c.name.trim(), hex: c.hex }));
    if (P.status === "published" && !isComplete(P)) P.status = "draft";
    try {
      if (row) {
        const { data, error } = await sb.from("draft_products").update({ data: P, updated_at: new Date().toISOString() }).eq("id", row.id).select().single();
        if (error) throw error;
        const before = JSON.parse(original);
        await log("product", row.id, "update", { name: P.name, fields: diffObj(before, P) });
        Object.assign(row, data);
      } else {
        const { data, error } = await sb.from("draft_products").insert({ data: P, position: A.products.length }).select().single();
        if (error) throw error;
        A.products.push(data); await log("product", data.id, "create", { name: P.name });
        clearDirty(); history.replaceState(null, "", `#/product/${data.id}`); A.lastHash = location.hash;
        toast("Producto creado como borrador"); await refreshStatus(); route(); return true;
      }
      clearDirty(); toast("Borrador guardado"); await refreshStatus(); return true;
    } catch (err) { fail(err, "No se pudo guardar"); return false; }
  };
  A.saveFn = save;
  $("#saveP").addEventListener("click", save);
  $("#dupP")?.addEventListener("click", async () => { try { await duplicateProduct(row); location.hash = "#/products"; } catch (e) { fail(e); } });
  $("#delP")?.addEventListener("click", async () => { try { const n = A.products.length; await deleteProduct(row); if (A.products.length < n) { clearDirty(); location.hash = "#/products"; } } catch (e) { fail(e); } });
}

/* ================================================= Fotos ================================================= */
async function toWebp(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d"); ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.();
  const blob = await new Promise(r => cv.toBlob(r, "image/webp", .88));
  if (!blob) throw new Error("El navegador no pudo convertir la imagen");
  return blob;
}
async function uploadImage(file, folder) {
  const blob = await toWebp(file);
  const base = slugify(file.name.replace(/\.[^.]+$/, "")) || "foto";
  const path = `uploads/${slugify(folder) || "general"}/${Date.now().toString(36)}-${base}.webp`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/webp", upsert: false, cacheControl: "31536000" });
  if (error) throw error;
  const { data, error: e2 } = await sb.from("media").insert({ path, source: "storage", original_name: file.name, model: folder, note: "Subida desde el panel" }).select().single();
  if (e2) throw e2;
  A.media.unshift(data); await log("media", data.id, "upload", { path, original: file.name });
  return { path, source: "storage", alt: "", origin: "Subida desde el panel" };
}
function usage(path) { return A.products.filter(r => (r.data.images || []).some(i => i.path === path)); }
function lightbox(im) { modal(`<div class="lightbox"><h2 id="mTitle">${esc(im.alt || im.path)}</h2><img src="${esc(imageUrl(im))}" alt="${esc(im.alt || "")}"><p class="hint">${esc(im.path)}</p><div class="foot"><button class="abtn" data-mclose type="button">Cerrar</button></div></div>`, { wide: true }); }
function pickFromLibrary(already = []) {
  return new Promise(res => {
    const sel = new Set();
    const b = modal(`<h2 id="mTitle">Biblioteca de fotos</h2><p class="hint">Toca para seleccionar. Las que ya están en el producto aparecen atenuadas.</p>
      <div class="photos" style="margin-top:12px">${A.media.map(m => `<div class="photo" data-p="${esc(m.path)}" style="${already.includes(m.path) ? "opacity:.4" : ""}"><img src="${esc(imageUrl(m))}" alt="" loading="lazy"><small>${esc(m.model || "")} · ${esc(m.path.split("/").pop())}</small></div>`).join("")}</div>
      <div class="foot"><button class="abtn" type="button" data-x>Cancelar</button><button class="abtn is-primary" type="button" data-ok>Agregar seleccionadas</button></div>`, { wide: true });
    b.addEventListener("click", e => {
      const ph = e.target.closest(".photo");
      if (ph) { const p = ph.dataset.p; sel.has(p) ? sel.delete(p) : sel.add(p); ph.classList.toggle("is-selected", sel.has(p)); }
      if (e.target.closest("[data-x]")) { closeModal(); res([]); }
      if (e.target.closest("[data-ok]")) { closeModal(); res(A.media.filter(m => sel.has(m.path))); }
    });
  });
}
let mf = "";
function viewMedia(c) {
  const models = [...new Set(A.media.map(m => m.model).filter(Boolean))];
  c.innerHTML = `<div class="panel"><div class="panel-head"><div class="row"><select class="inp" id="mf" style="width:auto"><option value="">Todas</option>${models.map(m => `<option ${mf === m ? "selected" : ""}>${esc(m)}</option>`).join("")}</select><span class="hint">${A.media.length} fotos</span></div>
    <label class="abtn is-primary">Subir a la biblioteca<input type="file" id="mupl" accept="image/jpeg,image/png,image/webp" multiple hidden></label></div>
    <p class="hint" style="margin:0 0 14px">Las fotos marcadas «Sitio» vienen con la web (optimizadas de las originales) y no se pueden borrar desde aquí. Las originales en <code>fotos-productos/</code> nunca se modifican.</p>
    <div class="photos" id="mgrid"></div></div>`;
  const draw = () => {
    $("#mgrid").innerHTML = A.media.filter(m => !mf || m.model === mf).map(m => {
      const u = usage(m.path);
      return `<div class="photo" data-id="${m.id}"><span class="pill badge ${m.source === "static" ? "" : "is-draft"}">${m.source === "static" ? "Sitio" : "Subida"}</span>
        <img src="${esc(imageUrl(m))}" alt="" data-zoom loading="lazy">
        <small>${esc(m.path.split("/").pop())}<br>${esc(m.note || "")}<br>${u.length ? `En uso: ${u.map(r => esc(r.data.name)).join(", ")}` : "Sin usar"}</small>
        <div class="photo-tools">${m.source === "storage" ? `<button class="abtn is-sm is-danger-ghost" type="button" data-del>Borrar archivo</button>` : ""}</div></div>`;
    }).join("") || `<p class="hint">Sin fotos.</p>`;
  };
  draw();
  $("#mf").addEventListener("change", e => { mf = e.target.value; draw(); });
  $("#mupl").addEventListener("change", async e => {
    for (const fl of e.target.files) { try { await uploadImage(fl, mf || "general"); } catch (err) { fail(err, fl.name); } }
    e.target.value = ""; draw(); toast("Fotos subidas a la biblioteca");
  });
  $("#mgrid").addEventListener("click", async e => {
    const ph = e.target.closest(".photo"); if (!ph) return; const m = A.media.find(x => x.id === ph.dataset.id);
    if (e.target.matches("[data-zoom]")) return lightbox(m);
    if (!e.target.closest("[data-del]")) return;
    const u = usage(m.path);
    if (u.length) return confirmBox({ title: "La foto está en uso", body: `<p>Primero quítala de: <b>${u.map(r => esc(r.data.name)).join(", ")}</b>.</p>`, ok: "Entendido" });
    const live = JSON.stringify(A.live?.snapshot || {}).includes(m.path);
    const ans = await confirmBox({ title: "Borrar archivo definitivamente", danger: true, ok: "Borrar archivo", body: `<p>Se eliminará <b>${esc(m.path.split("/").pop())}</b> del almacenamiento. Esta acción <b>no se puede deshacer</b>.</p>${live ? `<p class="miss">Atención: la versión publicada aún usa esta foto. Publica los cambios antes de borrarla.</p>` : ""}` });
    if (ans !== "ok") return;
    try {
      const { error } = await sb.storage.from(BUCKET).remove([m.path]); if (error) throw error;
      const { error: e2 } = await sb.from("media").delete().eq("id", m.id); if (e2) throw e2;
      A.media = A.media.filter(x => x !== m); await log("media", m.id, "delete", { path: m.path }); draw(); toast("Archivo borrado");
    } catch (err) { fail(err, "No se pudo borrar"); }
  });
}

/* ================================================= Categorías ================================================= */
function viewCategories(c) {
  const C = clone(A.categories);
  const draw = () => {
    c.innerHTML = `<div class="panel"><div class="panel-head"><h2>Categorías y colecciones</h2><button class="abtn" type="button" id="cadd">+ Agregar</button></div>
    <p class="hint" style="margin:0 0 14px">Las <b>categorías</b> aparecen en el menú solo cuando tienen productos publicados. Las <b>colecciones</b> agrupan productos (por ejemplo «Regalos», que se muestra solo con la temporada navideña activa).</p>
    <div class="table-wrap"><table class="t"><thead><tr><th>Orden</th><th>Nombre</th><th>Tipo</th><th>Descripción</th><th>Temporada</th><th>Productos</th><th></th></tr></thead><tbody>
    ${C.map((x, i) => { const n = A.products.filter(r => r.data.category === x.id || (r.data.collections || []).includes(x.id)).length;
      return `<tr data-i="${i}"><td><div class="row"><button class="abtn is-sm is-icon" data-a="up" ${i ? "" : "disabled"}>↑</button><button class="abtn is-sm is-icon" data-a="down" ${i < C.length - 1 ? "" : "disabled"}>↓</button></div></td>
      <td><input class="inp" data-k="name" value="${esc(x.data.name)}" maxlength="40" style="min-width:140px"><small class="hint">id: ${esc(x.id)}</small></td>
      <td><select class="inp" data-k="type"><option value="category" ${(x.data.type || "category") === "category" ? "selected" : ""}>Categoría</option><option value="collection" ${x.data.type === "collection" ? "selected" : ""}>Colección</option></select></td>
      <td><input class="inp" data-k="description" value="${esc(x.data.description || "")}" maxlength="200" style="min-width:200px"></td>
      <td><label class="check"><input type="checkbox" data-k="seasonal" ${x.data.seasonal ? "checked" : ""}> Solo en temporada</label></td>
      <td>${n}</td><td><button class="abtn is-sm is-danger-ghost" data-a="del">Eliminar</button></td></tr>`; }).join("")}
    </tbody></table></div>
    <div class="row" style="margin-top:16px;justify-content:flex-end"><button class="abtn is-primary" type="button" id="csave">Guardar borrador</button></div></div>`;
    $("#cadd").addEventListener("click", async () => {
      const b = modal(`<h2 id="mTitle">Nueva categoría o colección</h2><div class="stack"><label class="field"><span>Nombre</span><input type="text" id="nn" autofocus maxlength="40"></label>
        <label class="field"><span>Tipo</span><select id="nt"><option value="category">Categoría</option><option value="collection">Colección</option></select></label></div>
        <div class="foot"><button class="abtn" data-mclose type="button">Cancelar</button><button class="abtn is-primary" id="nok" type="button">Agregar</button></div>`);
      $("#nok", b).addEventListener("click", () => {
        const name = $("#nn", b).value.trim(); if (!name) return toast("Escribe un nombre", true);
        let id = slugify(name) || "categoria", k = 2; const base = id; while (C.some(x => x.id === id)) id = `${base}-${k++}`;
        C.push({ id, data: { type: $("#nt", b).value, name: name.toUpperCase() === name ? name : name, description: "" }, position: C.length, _new: true });
        closeModal(); markDirty(); draw();
      });
    });
    c.querySelector("tbody").addEventListener("input", e => { const tr = e.target.closest("tr"); const x = C[+tr.dataset.i]; const k = e.target.dataset.k; if (!k) return; x.data[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value; markDirty(); });
    c.querySelector("tbody").addEventListener("click", async e => {
      const b = e.target.closest("[data-a]"); if (!b) return; const i = +b.closest("tr").dataset.i;
      if (b.dataset.a === "up" || b.dataset.a === "down") { const j = i + (b.dataset.a === "up" ? -1 : 1); [C[i], C[j]] = [C[j], C[i]]; markDirty(); draw(); }
      if (b.dataset.a === "del") {
        const x = C[i]; const used = A.products.filter(r => r.data.category === x.id || (r.data.collections || []).includes(x.id));
        if (used.length) return confirmBox({ title: "No se puede eliminar", body: `<p>«${esc(x.data.name)}» tiene ${used.length} producto(s): ${used.map(r => esc(r.data.name)).join(", ")}. Muévelos primero.</p>`, ok: "Entendido" });
        if (await confirmBox({ title: `Eliminar «${x.data.name}»`, danger: true, ok: "Eliminar", body: "<p>Se quitará al guardar el borrador. Puedes recuperarla con «Descartar cambios» antes de publicar.</p>" }) !== "ok") return;
        C.splice(i, 1); C._deleted = [...(C._deleted || []), x.id]; markDirty(); draw();
      }
    });
    $("#csave").addEventListener("click", save);
  };
  const save = async () => {
    if (C.some(x => !String(x.data.name || "").trim())) { toast("Todas necesitan nombre", true); return false; }
    try {
      const del = C._deleted || [];
      if (del.length) { const { error } = await sb.from("draft_categories").delete().in("id", del); if (error) throw error; }
      const rows = C.map((x, i) => ({ id: x.id, data: x.data, position: i, updated_at: new Date().toISOString() }));
      const { data, error } = await sb.from("draft_categories").upsert(rows).select(); if (error) throw error;
      A.categories = data.sort((a, b) => a.position - b.position);
      await log("categories", null, "update", { deleted: del, count: rows.length });
      C._deleted = []; clearDirty(); toast("Borrador guardado"); await refreshStatus(); return true;
    } catch (err) { fail(err, "No se pudo guardar"); return false; }
  };
  A.saveFn = save; draw();
}

/* ================================================= Textos y configuración ================================================= */
function settingsForm(c, title, groups, intro = "") {
  const S = clone(A.settings);
  const getv = p => p.split(".").reduce((o, k) => o?.[k], S);
  const setv = (p, v) => { const ks = p.split("."); let o = S; ks.slice(0, -1).forEach(k => { o[k] ||= {}; o = o[k]; }); o[ks.at(-1)] = v; };
  c.innerHTML = `${intro}<form class="stack" id="sform" novalidate>${groups.map(g => `<div class="panel"><h2>${esc(g.title)}</h2>${g.note ? `<p class="hint" style="margin:-6px 0 14px">${g.note}</p>` : ""}<div class="stack">
    ${g.fields.map(fl => {
      const v = getv(fl.k);
      if (fl.type === "bool") return `<label class="check"><input type="checkbox" data-k="${fl.k}" ${v ? "checked" : ""}> ${esc(fl.label)}</label>${fl.help ? `<small class="hint">${fl.help}</small>` : ""}`;
      if (fl.type === "lines") return `<label class="field"><span>${esc(fl.label)}</span><textarea data-k="${fl.k}" data-lines ${fl.ph ? `placeholder="${esc(fl.ph)}"` : ""}>${esc((v || []).join("\n"))}</textarea><small>${fl.help || "Una línea por anuncio."}</small></label>`;
      if (fl.type === "area") return `<label class="field"><span>${esc(fl.label)}</span><textarea data-k="${fl.k}" maxlength="${fl.max || 2000}" ${fl.ph ? `placeholder="${esc(fl.ph)}"` : ""}>${esc(v ?? "")}</textarea>${fl.help ? `<small>${fl.help}</small>` : ""}</label>`;
      if (fl.type === "color") return `<label class="field"><span>${esc(fl.label)}</span><div class="row"><input type="color" data-k="${fl.k}" value="${esc(v || fl.def)}" style="width:60px;height:42px"><span class="hint">Oficial: ${fl.def}</span></div></label>`;
      if (fl.type === "select") return `<label class="field"><span>${esc(fl.label)}</span><select data-k="${fl.k}">${fl.options.map(o => `<option value="${esc(o[0])}" ${String(v) === o[0] ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>${fl.help ? `<small>${fl.help}</small>` : ""}</label>`;
      return `<label class="field" data-f="${fl.k}"><span>${esc(fl.label)}</span><input type="text" data-k="${fl.k}" value="${esc(v ?? "")}" maxlength="${fl.max || 300}" ${fl.ph ? `placeholder="${esc(fl.ph)}"` : ""}>${fl.help ? `<small>${fl.help}</small>` : ""}</label>`;
    }).join("")}</div></div>`).join("")}
    <div class="row" style="justify-content:flex-end"><button class="abtn is-primary" type="button" id="ssave">Guardar borrador</button></div></form>`;
  const f = $("#sform");
  f.addEventListener("input", e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    setv(k, el.type === "checkbox" ? el.checked : el.hasAttribute("data-lines") ? el.value.split("\n").map(s => s.trim()).filter(Boolean) : el.type === "color" ? el.value.toUpperCase() : el.value);
    markDirty();
  });
  const save = async () => {
    const wa = String(S.whatsapp?.number ?? "").trim();
    if (wa && wa !== "PENDIENTE_DE_CONFIGURAR" && !/^\+?\d{10,15}$/.test(wa.replace(/[\s-]/g, ""))) { $(`[data-f="whatsapp.number"]`)?.classList.add("is-bad"); toast("WhatsApp: escribe solo números con código de país (ej. 52 y 10 dígitos)", true); return false; }
    try {
      const changed = diffObj(A.settings, S);
      const { error } = await sb.from("draft_settings").upsert({ id: 1, data: S, updated_at: new Date().toISOString() }); if (error) throw error;
      A.settings = S; await log("settings", "1", "update", { fields: changed }); clearDirty(); toast("Borrador guardado"); await refreshStatus(); return true;
    } catch (err) { fail(err, "No se pudo guardar"); return false; }
  };
  $("#ssave").addEventListener("click", save);
  A.saveFn = save;
}
const prodOptions = () => [["", "Automática"], ...A.products.filter(r => !r.deleted && r.data?.slug).map(r => [r.data.slug, r.data.name || r.data.slug])];
function viewContent(c) {
  settingsForm(c, "Textos", [
    { title: "Página de inicio", fields: [{ k: "home.kicker", label: "Antetítulo" }, { k: "home.title", label: "Titular", help: "Lo que va después de la coma se muestra en cursiva." }, { k: "home.text", label: "Texto", type: "area", max: 400 }, { k: "home.cta", label: "Botón" }, { k: "home.heroSlug", label: "Prenda del hero (cuando no hay foto con modelo)", type: "select", options: prodOptions() }, { k: "home.featureSlug", label: "«La pieza» (prenda destacada)", type: "select", options: prodOptions() }] },
    { title: "Barra de anuncios y promociones", fields: [{ k: "promo.bar", label: "Anuncios", type: "lines" }] },
    { title: "Pantalla de entrada", fields: [{ k: "intro.enter", label: "Texto del botón", ph: "ENTER" }, { k: "brand.tagline", label: "Frase bajo el logo" }] },
    { title: "Próximamente", fields: [{ k: "comingSoon.title", label: "Título" }, { k: "comingSoon.text", label: "Texto" }] },
    { title: "Temporada navideña", note: "Se muestran solo si la temporada está activa en Configuración.", fields: [{ k: "season.label", label: "Etiqueta de temporada" }, { k: "season.gifts_title", label: "Título de regalos" }, { k: "season.gifts_text", label: "Texto de regalos", type: "area", max: 300 }, { k: "season.waHeader", label: "Encabezado navideño del pedido por WhatsApp", ph: "Ej.: 🎄 ¡Promos navideñas! 🎄", help: "Opcional, va arriba del mensaje. Vacío: no se agrega. Úsalo solo cuando haya promociones." }, { k: "season.waFooter", label: "Cierre navideño del pedido por WhatsApp", ph: "🎁✨ ¡Felices fiestas! ✨🎁", help: "Va al final del mensaje. Vacío: se usa el texto de ejemplo." }] },
    { title: "Sobre VOSSEL", note: "Cada bloque aparece en la página About solo si tiene texto.", fields: [{ k: "about.title", label: "Título" }, { k: "about.text", label: "Texto", type: "area" },
      { k: "about.promise", label: "Nuestra promesa (originalidad)", type: "area", ph: "Qué garantiza VOSSEL sobre cada pieza y cómo lo comprueba. También se usa en la ficha si «Originalidad» está vacía." },
      { k: "about.steps", label: "Proceso de revisión (3 pasos)", type: "lines", help: "Una línea por paso, con el formato «Título: descripción». Ejemplo de formato: «Recibimos: …». Escribe solo lo que VOSSEL hace de verdad." },
      { k: "about.location", label: "Ubicación", ph: "Solo si autorizas mostrarla (por ejemplo, la ciudad)" },
      { k: "about.photos", label: "Fotos reales del empaque o del proceso", type: "lines", help: "Una ruta o enlace por línea (por ejemplo assets/brand/empaque-1.webp). Solo fotos reales." }] },
    { title: "Ficha de producto: secciones plegables", note: "Se muestran en todas las fichas. Una sección vacía no aparece. Si una sección está vacía pero su página (Envíos, Cambios, Pagos) tiene texto, se usa ese texto.", fields: [
      { k: "pdp.composition", label: "Descripción y composición", type: "area", ph: "Tela, corte y cuidados (por ejemplo, porcentaje de algodón y cómo lavar). Solo datos confirmados." },
      { k: "pdp.shipping", label: "Envío (resumen)", type: "area", ph: "Tiempos y zonas de envío." },
      { k: "pdp.returns", label: "Cambios y devoluciones (resumen)", type: "area", ph: "Plazo, condiciones y cómo pedir un cambio." },
      { k: "pdp.authenticity", label: "Originalidad", type: "area", ph: "Qué revisa VOSSEL en cada pieza." },
      { k: "pdp.video", label: "Video de verificación (enlace)", ph: "https://…" },
      { k: "pdp.guarantee", label: "Garantía (aparece en «Cambios y garantía»)", type: "area", ph: "Solo si ofreces una garantía; si no, déjalo vacío." },
      { k: "pdp.payments", label: "Formas de pago (resumen)", type: "area", ph: "Transferencia, depósito, efectivo… las que aceptes." }] },
    { title: "Envío", note: "Sin tarifas, la bolsa dice «Se confirma por WhatsApp» o, si llenas el tiempo de respuesta, «Te confirmamos el costo exacto en menos de …».", fields: [
      { k: "shipping.localZone", label: "Entrega local en…", ph: "Ciudad (solo si autorizas mostrarla)", help: "Si la llenas, la bolsa ofrece elegir entre entrega local y envío." },
      { k: "shipping.localFee", label: "Tarifa de entrega local (MXN)", ph: "Ejemplo: 0 si es gratis" },
      { k: "shipping.nationalFee", label: "Tarifa de envío nacional (MXN)", ph: "Solo número" },
      { k: "shipping.nationalFreeFrom", label: "Envío nacional gratis desde (piezas)", ph: "Ejemplo: 5" },
      { k: "shipping.quoteTime", label: "Tiempo para confirmar el costo", ph: "Ejemplo: 2 horas" }] },
    { title: "Páginas de ayuda y políticas", note: "Se enlazan en el pie de página (columna Ayuda). Una página vacía no aparece en la tienda. «Cómo comprar» muestra los pasos del sitio mientras esté vacía.", fields: [
      { k: "pages.howto.text", label: "Cómo comprar", type: "area", ph: "Opcional: tu propio texto. Vacío = los 4 pasos del sitio." },
      { k: "pages.envios.text", label: "Envíos", type: "area", ph: "Zonas, paqueterías, tiempos y costos. Deja una línea en blanco entre párrafos." },
      { k: "pages.cambios.text", label: "Cambios y devoluciones", type: "area", ph: "Plazos, estado de la prenda, quién paga el envío del cambio." },
      { k: "pages.pagos.text", label: "Pagos", type: "area", ph: "Formas de pago aceptadas y cuándo se paga." },
      { k: "pages.privacidad.text", label: "Aviso de privacidad", type: "area", ph: "Qué datos recibes (nombre, correo, WhatsApp), para qué los usas y cómo pedir que se borren." }] },
    { title: "Contacto", note: "Mientras no tengas el dato, deja el marcador entre corchetes.", fields: [{ k: "contact.instagram", label: "Instagram", ph: "[@usuario]" }, { k: "contact.email", label: "Correo", ph: "[correo]" }, { k: "contact.whatsapp_label", label: "WhatsApp (texto visible)", ph: "[WhatsApp]" }] },
    { title: "Mensaje de compra por WhatsApp", note: "El detalle de productos, tallas, cantidades y total se agrega automáticamente entre el saludo y el cierre.", fields: [{ k: "whatsapp.greeting", label: "Saludo" }, { k: "whatsapp.closing", label: "Cierre" }] },
    { title: "Guía de tallas", note: "Mientras no haya tabla, la tienda ofrece «Pregúntanos tu talla por WhatsApp» con un mensaje ya escrito (producto, estatura y peso). Nunca muestra avisos internos.", fields: [{ k: "sizeGuide.text", label: "Tabla de medidas (texto)", type: "area", help: "Ejemplo: «S · pecho 112 cm · largo 70 cm». Una línea por talla; deja una línea en blanco para separar párrafos." }, { k: "sizeGuide.image", label: "Tabla de medidas (imagen)", ph: "assets/brand/tabla-tallas.webp o https://…", help: "Ruta o enlace de una imagen con la tabla. Si llenas texto e imagen, se muestran los dos." }, { k: "sizeGuide.oversize", label: "Confirmo que ESSENTIALS tiene corte oversize (muestra «¿Dudas con tu talla? ESSENTIALS tiene corte oversize.»)", type: "bool" }] },
    { title: "Menú", fields: [{ k: "menu.home", label: "Inicio" }, { k: "menu.shop", label: "Tienda" }, { k: "menu.about", label: "About / Contact" }] }
  ]);
}
function viewSettings(c) {
  settingsForm(c, "Configuración", [
    { title: "WhatsApp de pedidos", fields: [{ k: "whatsapp.number", label: "Número", ph: "PENDIENTE_DE_CONFIGURAR", help: "Solo números con código de país, sin espacios ni «+» (México: 52 + 10 dígitos). Mientras diga PENDIENTE_DE_CONFIGURAR, la tienda ofrece copiar el mensaje en lugar de abrir WhatsApp." }] },
    { title: "Temporada", fields: [{ k: "season.christmas", label: "Activar decoración navideña (destellos, reflejos cálidos y sección de regalos)", type: "bool" }] },
    { title: "Medición (GoatCounter)", note: "Apagada hasta que el cliente la apruebe. Cuenta visitas y clics en «Añadir a la bolsa», «Comprar por WhatsApp», «Iniciar pedido» e Instagram, sin cookies ni datos personales. Crea una cuenta gratis en goatcounter.com y escribe aquí tu código.", fields: [
      { k: "analytics.enabled", label: "Activar medición (solo con la aprobación del cliente)", type: "bool" },
      { k: "analytics.goatcounter", label: "Código de GoatCounter", ph: "tu-codigo (de tu-codigo.goatcounter.com)" }] },
    { title: "Promociones", note: "Cada una se activa por separado. Las de temporada necesitan la temporada activa. Una fecha vacía no se muestra.", fields: [
      { k: "season.tierBar", label: "Barra de precio por volumen en la bolsa («Agrega 2 hoodies más y paga $550 c/u»)", type: "bool" },
      { k: "season.giftWrap", label: "Envoltura de regalo gratis con dedicatoria (se agrega al mensaje de WhatsApp)", type: "bool" },
      { k: "season.shipDeadline", label: "Fecha límite para recibir antes del 24", ph: "Ejemplo: 20 de diciembre" },
      { k: "season.exchangeUntil", label: "Cambio de talla hasta (insignia en ficha y bolsa)", ph: "Ejemplo: 15 de enero" },
      { k: "season.deposit", label: "Mostrar «Apártalo con anticipo por WhatsApp» en la ficha", type: "bool" }] },
    { title: "Tienda", fields: [{ k: "nav.soldOutCats", label: "Categorías sin piezas disponibles en el menú", type: "select", options: [["mark", "Mostrarlas con la etiqueta «Agotado»"], ["hide", "Ocultarlas del menú y del inicio"]], help: "Ejemplo: si todos los shorts están agotados." }, { k: "intro.enabled", label: "Mostrar pantalla de entrada (ENTER)", type: "bool" }, { k: "store.currency", label: "Moneda", type: "select", options: [["MXN", "MXN · Peso mexicano"], ["USD", "USD · Dólar"]] }] },
    { title: "Logo", note: "Archivos oficiales de la propuesta 02. Cambia la ruta solo si se agrega una versión aprobada en assets/brand.", fields: [{ k: "logo.logotype", label: "Logotipo (fondo claro)" }, { k: "logo.logotype_negative", label: "Logotipo (fondo oscuro)" }, { k: "logo.isotype", label: "Isotipo" }] },
    { title: "Colores", note: "Paleta oficial del manual de marca. Solo cámbiala si el manual cambia.", fields: [{ k: "theme.plum", label: "Plum Noir", type: "color", def: "#251D20" }, { k: "theme.ivory", label: "Ivory", type: "color", def: "#EAE2D8" }, { k: "theme.bordeaux", label: "Bordeaux", type: "color", def: "#683943" }, { k: "theme.clay", label: "Clay", type: "color", def: "#A58C7B" }, { k: "theme.stone", label: "Stone", type: "color", def: "#BDB6AB" }] }
  ]);
}

/* ================================================= Historial ================================================= */
const ACTIONS = { create: "Creó", update: "Editó", delete: "Eliminó", duplicate: "Duplicó", reorder: "Reordenó", upload: "Subió", publish: "Publicó", discard: "Descartó cambios" };
const ENTITIES = { product: "producto", media: "foto", categories: "categorías", settings: "configuración/textos", release: "publicación" };
async function viewHistory(c) {
  c.innerHTML = `<div class="panel">Cargando…</div>`;
  const [l, r] = await Promise.all([
    sb.from("change_log").select("*").order("id", { ascending: false }).limit(150),
    sb.from("releases").select("id,published_at,published_by,summary").order("id", { ascending: false }).limit(25)
  ]);
  if (l.error) throw l.error; if (r.error) throw r.error;
  c.innerHTML = `<div class="grid2" style="align-items:start">
    <div class="panel"><h2>Cambios</h2><div class="table-wrap"><table class="t"><thead><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>
      ${l.data.map(x => `<tr><td style="white-space:nowrap">${fmtDate(x.at)}</td><td>${esc(x.actor || "—")}</td><td>${esc(ACTIONS[x.action] || x.action)} ${esc(ENTITIES[x.entity] || x.entity)}</td>
      <td class="hint">${esc(x.detail?.name || x.detail?.path || "")}${x.detail?.fields?.length ? ` · ${esc(x.detail.fields.slice(0, 6).join(", "))}` : ""}</td></tr>`).join("") || `<tr><td colspan="4" class="hint">Sin cambios registrados.</td></tr>`}
    </tbody></table></div></div>
    <div class="panel"><h2>Publicaciones</h2><ul class="list">${r.data.map(x => `<li><span><b>#${x.id}</b> · ${fmtDate(x.published_at)}<br><small class="hint">${esc(x.published_by || "")}</small></span><small class="hint" style="text-align:right">${esc(x.summary?.text || x.summary?.note || "")}</small></li>`).join("")}</ul></div></div>`;
}

/* ================================================= barra de publicación ================================================= */
$("#btnSave").addEventListener("click", async () => { if (A.saveFn) await A.saveFn(); });
$("#btnPreview").addEventListener("click", async () => {
  if (A.dirty) { const r = await confirmBox({ title: "Guardar antes de previsualizar", body: "<p>La vista previa muestra el borrador guardado. ¿Guardar los cambios actuales?</p>", ok: "Guardar y ver" }); if (r !== "ok" || !(await A.saveFn?.())) return; }
  const url = new URL("./?preview=1", SITE_ROOT).href;
  const b = modal(`<h2 id="mTitle">Vista previa</h2><p>Se abre en otra pestaña con tu sesión. Nada de esto es visible para los clientes hasta que publiques.</p>
    <div class="stack"><a class="abtn is-primary" href="${url}" target="_blank" rel="noopener">Ver como quedará al publicar</a><a class="abtn" href="${url}&all=1" target="_blank" rel="noopener">Ver incluyendo borradores e incompletos</a></div>
    <div class="foot"><button class="abtn" data-mclose type="button">Cerrar</button></div>`);
  b.addEventListener("click", e => { if (e.target.closest("a")) closeModal(); });
});
$("#btnPublish").addEventListener("click", async () => {
  if (A.dirty) { const r = await confirmBox({ title: "Hay cambios sin guardar", body: "<p>Primero se guardará el borrador actual.</p>", ok: "Guardar y continuar" }); if (r !== "ok" || !(await A.saveFn?.())) return; }
  let d; try { d = await computeDiff(); } catch (e) { return fail(e, "No se pudo calcular el resumen"); }
  const li = a => a.map(x => `<li>${x}</li>`).join("");
  const body = `<div class="diff">
    ${d.added.length ? `<h3>Productos que aparecerán (${d.added.length})</h3><ul>${li(d.added.map(p => `${esc(p.name)} · ${money(p.price, cur())}`))}</ul>` : ""}
    ${d.removed.length ? `<h3>Productos que se retirarán (${d.removed.length})</h3><ul>${li(d.removed.map(p => esc(p.name)))}</ul>` : ""}
    ${d.changed.length ? `<h3>Productos modificados (${d.changed.length})</h3><ul>${li(d.changed.map(x => `${esc(x.p.name)} <span class="hint">(${esc(x.fields.join(", "))})</span>`))}</ul>` : ""}
    ${d.cats.length ? `<h3>Categorías y colecciones</h3><ul>${li(d.cats.map(x => `${esc(x.name)} · ${x.kind}`))}</ul>` : ""}
    ${d.settings.length ? `<h3>Textos y configuración</h3><ul>${li(d.settings.map(esc))}</ul>` : ""}
    ${d.blocked.length ? `<h3 class="miss">No se publicarán por estar incompletos (${d.blocked.length})</h3><ul>${li(d.blocked.map(r => `${esc(r.data.name)} — falta ${missingFields(r.data).join(", ")}`))}</ul>` : ""}
    ${!d.count ? `<p>No hay cambios para publicar: la tienda ya muestra la versión más reciente.</p>` : ""}</div>`;
  if (!d.count) return confirmBox({ title: "Nada que publicar", body, ok: "Entendido" });
  const ans = await confirmBox({ title: "Publicar cambios", body: `<p>Estos cambios serán visibles para todos en la tienda:</p>${body}`, ok: "Publicar ahora" });
  if (ans !== "ok") return;
  const summary = { added: d.added.map(p => p.name), removed: d.removed.map(p => p.name), changed: d.changed.map(x => x.p.name), settings: d.settings, categories: d.cats.map(x => x.name),
    text: [d.added.length && `+${d.added.length} productos`, d.removed.length && `−${d.removed.length}`, d.changed.length && `${d.changed.length} modificados`, d.settings.length && "textos/config.", d.cats.length && "categorías"].filter(Boolean).join(" · ") };
  try {
    $("#btnPublish").disabled = true;
    const { data, error } = await sb.rpc("publish_changes", { summary }); if (error) throw error;
    toast(`Publicado (#${data}). La tienda ya muestra los cambios.`);
    await loadAll(); route();
  } catch (e) { fail(e, "No se pudo publicar"); } finally { $("#btnPublish").disabled = false; }
});
$("#btnDiscard").addEventListener("click", async () => {
  const ans = await confirmBox({ title: "Descartar cambios", danger: true, ok: "Descartar todo",
    body: `<p>El borrador volverá a ser exactamente la última publicación${A.live ? ` (#${A.live.id}, ${fmtDate(A.live.published_at)})` : ""}. Se perderán <b>todos</b> los cambios guardados desde entonces (productos, textos, categorías y configuración).</p><p class="hint">Las fotos subidas se conservan en la biblioteca.</p>` });
  if (ans !== "ok") return;
  try { const { error } = await sb.rpc("discard_changes"); if (error) throw error; clearDirty(); toast("Cambios descartados"); await loadAll(); route(); }
  catch (e) { fail(e, "No se pudo descartar"); }
});
$("#logout").addEventListener("click", async () => {
  if (A.dirty && await confirmBox({ title: "Cambios sin guardar", body: "<p>Si cierras sesión se perderán.</p>", ok: "Cerrar sesión", danger: true }) !== "ok") return;
  clearDirty(); await sb.auth.signOut(); showAuth("login", "Sesión cerrada.");
});
$("#sideToggle").addEventListener("click", () => $("#side").classList.toggle("is-open"));

/* ================================================= inicio ================================================= */
if (/type=recovery/.test(location.hash)) {
  // el evento PASSWORD_RECOVERY mostrará el formulario de nueva contraseña
  setTimeout(() => { if ($("#auth").hidden && $("#app").hidden) showAuth("newpass"); }, 1500);
} else {
  start().catch(e => { console.error(e); showAuth("login", "!" + (e.message || "Error al iniciar")); });
}
