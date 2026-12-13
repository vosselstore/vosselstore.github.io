# Librerías de terceros (locales, sin CDN)

Descargadas el 12 de diciembre de 2026 con `npm pack` desde el registro de npm. Se copian solo los archivos que usa la tienda.

| Carpeta | Paquete y versión | Licencia | Archivos |
|---|---|---|---|
| `gsap/` | gsap 3.15.1 | GSAP Standard "No Charge" License: <https://gsap.com/standard-license>. Uso gratuito, también comercial, con todos los plugins. | gsap, ScrollTrigger, SplitText, MorphSVGPlugin, Flip, CustomEase, Observer, ScrambleTextPlugin y DrawSVGPlugin (`.min.js`, UMD, variable global `gsap`) |
| `lenis/` | lenis 1.3.30 | MIT (`lenis/LICENSE.txt`) | `lenis.min.js` (UMD, variable global `Lenis`) y `lenis.css` |

Tamaño comprimido (gzip -9): GSAP con los 8 plugins pesa unos 84 KB y Lenis unos 6 KB, en total unos 90 KB. Cada página carga solo los plugins que usa.

Fuentes nuevas, en `../fonts/` (Fontsource 5.3.1, subconjunto latino, OFL 1.1):
- `archivo-variable-latin.woff2`: Archivo, ejes de ancho 62–125 y peso 100–900. Licencia en `OFL-Archivo.txt`.
- `jetbrains-mono-variable-latin.woff2`: JetBrains Mono, peso 100–800. Licencia en `OFL-JetBrainsMono.txt`.

Para actualizar, repetir `npm pack <paquete>@<versión>` en una carpeta temporal, copiar los mismos archivos y actualizar esta tabla.
