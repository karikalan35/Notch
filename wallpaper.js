// Picks an accent colour from a wallpaper: a saturation-weighted average, lifted so it reads clearly on a dark notch.
function colorFromBitmap(buf) {                         // buf: BGRA pixels (what Electron's toBitmap gives)
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i + 3 < buf.length; i += 4) {
    const B = buf[i], G = buf[i + 1], R = buf[i + 2];
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx ? (mx - mn) / mx : 0;
    const wt = sat * sat * (0.3 + mx / 255) + 0.01;
    r += R * wt; g += G * wt; b += B * wt; w += wt;
  }
  if (!w) return null;
  r /= 255 * w; g /= 255 * w; b /= 255 * w;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let l = (mx + mn) / 2, s = 0, h = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  if (s < 0.1) return '#b8c2d8';                        // a grey wallpaper: a soft neutral instead of a made-up hue
  s = Math.max(s, 0.6); l = Math.min(0.68, Math.max(0.58, l));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  const hex = v => Math.round(v * 255).toString(16).padStart(2, '0');
  return '#' + hex(f(h + 1 / 3)) + hex(f(h)) + hex(f(h - 1 / 3));
}
module.exports = { colorFromBitmap };
