// VOSSEL · nieve navideña (solo en el inicio y solo con la temporada activa en el panel: settings.season.christmas).
// Capa fija sin eventos de puntero. Solo se animan transform y opacity (CSS). Con movimiento reducido no se muestra.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let layer = null;

// Cristal de seis brazos para los copos grandes; los pequeños son puntos suaves.
const CRYSTAL = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
  <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/>
  <path d="m9.5 3.8 2.5 2 2.5-2M9.5 20.2l2.5-2 2.5 2M3.7 10.2l3-.9-.6-3.1M20.3 13.8l-3 .9.6 3.1M3.7 13.8l3 .9-.6 3.1M20.3 10.2l-3-.9.6-3.1"/></g></svg>`;

export function snow(on) {
  if (!on || reduced.matches) { layer?.remove(); layer = null; return; }
  if (layer) return;
  const n = innerWidth < 768 ? 18 : 34;
  const r = (a, b) => a + Math.random() * (b - a);
  layer = document.createElement("div");
  layer.className = "snow";
  layer.setAttribute("aria-hidden", "true");
  let html = "";
  for (let i = 0; i < n; i++) {
    const big = Math.random() < 0.3, size = big ? r(11, 17) : r(4, 8), dur = r(11, 22) * (big ? 1.15 : 1);
    html += `<i class="flake${big ? " is-crystal" : ""}" style="left:${r(0, 100).toFixed(2)}%;--s:${size.toFixed(1)}px;--o:${r(0.55, 0.95).toFixed(2)};`
      + `animation-duration:${dur.toFixed(1)}s;animation-delay:${(-r(0, dur)).toFixed(1)}s">`
      + `<b style="--sway:${r(14, 34).toFixed(0)}px;animation-duration:${r(3, 6).toFixed(1)}s;animation-delay:${(-r(0, 6)).toFixed(1)}s">${big ? CRYSTAL : ""}</b></i>`;
  }
  layer.innerHTML = html;
  document.body.append(layer);
}
reduced.addEventListener?.("change", () => { if (reduced.matches) snow(false); });

/* ---------- Adornos del inicio (temporada): nieve sobre las letras, pinos y coronas ----------
   Paleta de marca: Plum Noir #251D20 (follaje), Plum +12 % #47383E (relieve), Bordeaux #683943 (moños y frutos),
   Clay #A58C7B (troncos) y blanco (nieve). Sin verde: la paleta de marca es la única permitida. */

// Capa de nieve sobre el logotipo: la forma de cada letra menos la misma forma bajada unas unidades
// (y corrida a los lados) deja una franja solo en las superficies de arriba; un desplazamiento fijo la vuelve irregular, como nieve acumulada.
export const snowCap = () => `<svg class="logo logo-snow" viewBox="0 0 429.69 77.85" aria-hidden="true" overflow="visible">
  <defs>
    <mask id="snowcapM" maskUnits="userSpaceOnUse" x="-10" y="-15" width="460" height="100">
      <use href="#logotipo" width="429.69" height="77.85" transform="translate(0 -4.2)" style="color:#fff"/><use href="#logotipo" width="429.69" height="77.85" transform="translate(0 1.6)" style="color:#000"/><use href="#logotipo" width="429.69" height="77.85" transform="translate(-2.9 -.6)" style="color:#000"/><use href="#logotipo" width="429.69" height="77.85" transform="translate(2.9 -.6)" style="color:#000"/>
    </mask>
    <filter id="snowcapF" x="-5%" y="-30%" width="110%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency=".14" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feMorphology in="d" operator="dilate" radius=".35" result="m"/><feGaussianBlur in="m" stdDeviation=".22" result="s"/>
      <feDropShadow in="s" dx="0" dy=".6" stdDeviation=".6" flood-color="#251D20" flood-opacity=".22"/>
    </filter>
  </defs>
  <g filter="url(#snowcapF)"><g mask="url(#snowcapM)"><rect x="-10" y="-15" width="460" height="100" fill="#fff"/></g></g>
</svg>`;

const PINE = `<svg class="pine" viewBox="0 0 100 160" aria-hidden="true">
  <rect x="45" y="128" width="10" height="24" rx="2" fill="#A58C7B"/>
  <path fill="#251D20" d="M50 4 72 42q-9-3-15 0l23 38q-12-4-19 0l27 44q-19-5-38-3-19-2-38 3l27-44q-7-4-19 0l23-38q-6-3-15 0Z"/>
  <path fill="#47383E" d="M50 4 72 42q-9-3-15 0l23 38q-12-4-19 0l27 44q-19-5-38-3Z" opacity=".55"/>
  <path fill="#fff" d="M50 4 60 22q-5-2-10 2-5-4-10-2Zm-7 38q7-5 14 0l8 13q-8-4-15 1-7-5-15-1Zm-4 38q11-6 22 0l9 15q-11-5-20 0-9-5-20 0Zm-6 44q17-6 34 0l6 9q-19-5-23-2-4-3-23 2Z" opacity=".95"/>
  <circle cx="38" cy="66" r="2.6" fill="#683943"/><circle cx="62" cy="100" r="2.6" fill="#683943"/><circle cx="44" cy="112" r="2.2" fill="#683943"/><circle cx="57" cy="58" r="2" fill="#683943"/>
</svg>`;

function wreath() {
  let leaves = "";
  for (let i = 0; i < 36; i++) {
    const a = i * 10, r = i % 2 ? 36 : 44, fill = i % 3 ? "#251D20" : "#47383E";
    leaves += `<ellipse cx="0" cy="-${r}" rx="5" ry="12" fill="${fill}" transform="rotate(${a}) rotate(${i % 2 ? 28 : -28} 0 -${r})"/>`;
  }
  const berries = [20, 75, 130, 200, 255, 310].map(a => `<circle cx="0" cy="-40" r="3.4" fill="#683943" transform="rotate(${a})"/>`).join("");
  const snow = [-55, -30, -8, 14, 38, 60].map((a, i) => `<ellipse cx="0" cy="-${i % 2 ? 46 : 42}" rx="7" ry="3" fill="#fff" transform="rotate(${a})"/>`).join("");
  return `<svg class="wreath" viewBox="-60 -110 120 180" aria-hidden="true">
    <path d="M0 -110V-52" stroke="#683943" stroke-width="2.2"/>
    <g>${leaves}${berries}${snow}</g>
    <path fill="#683943" d="M0 40c-6-10-22-14-24-6s14 10 24 6Zm0 0c6-10 22-14 24-6s-14 10-24 6Zm-3 1-9 26 7-3 5 6 0-28Zm6 0 9 26-7-3-5 6 0-28Z"/>
    <circle cx="0" cy="40" r="4" fill="#47383E"/>
  </svg>`;
}

export const xmasDeco = () => `<div class="xmas-deco" aria-hidden="true">
  <div class="xd-wreath xd-w1">${wreath()}</div><div class="xd-wreath xd-w2">${wreath()}</div>
  <div class="xd-pines xd-right">${PINE}${PINE}${PINE}</div><div class="xd-pines xd-left">${PINE}${PINE}</div>
</div>`;
