// Configuración pública. Solo va la clave PUBLICABLE (la seguridad depende de RLS en Supabase).
export const SUPABASE_URL = "https://jhiuzwtslplaxgfmgucf.supabase.co";
export const SUPABASE_KEY = "sb_publishable_wpgmQ1zu_wFO_J86djf-Bw_uOVekAXW";
export const BUCKET = "product-images";
// El número real se configura en /admin → Configuración. Este es solo el valor de respaldo.
export const WHATSAPP_NUMBER = "PENDIENTE_DE_CONFIGURAR";
export const SUPABASE_JS = "https://esm.sh/@supabase/supabase-js@2";

// Raíz del sitio (funciona también si se publica en una subcarpeta)
export const SITE_ROOT = new URL("../../", import.meta.url);

export function imageUrl(img) {
  if (!img || !img.path) return "";
  if (img.source === "storage") return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${img.path.split("/").map(encodeURIComponent).join("/")}`;
  return new URL(img.path, SITE_ROOT).href;
}

export function isComplete(p) {
  return !!(p && p.name && String(p.name).trim() && p.category && (p.availability === "soldout" || Number(p.price) > 0) && Array.isArray(p.sizes) && p.sizes.length && Array.isArray(p.images) && p.images.length);
}

export function missingFields(p) {
  const m = [];
  if (!p.name || !String(p.name).trim()) m.push("nombre");
  if (!p.category) m.push("categoría");
  if (!(Number(p.price) > 0) && p.availability !== "soldout") m.push("precio"); // agotado: se publica sin precio
  if (!Array.isArray(p.sizes) || !p.sizes.length) m.push("tallas");
  if (!Array.isArray(p.images) || !p.images.length) m.push("fotos");
  return m;
}

export function money(n, currency = "MXN") {
  if (n === null || n === undefined || n === "" || isNaN(Number(n))) return "";
  try { return new Intl.NumberFormat("es-MX", { style: "currency", currency }).format(Number(n)); }
  catch { return `$${Number(n).toFixed(2)} ${currency}`; }
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
