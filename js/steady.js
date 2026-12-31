// Keeps the price tags glued to the comics between two looks: works out how the picture moved, turned and grew since a moment ago.
// It follows about 30 small squares of a tiny grey copy and finds the one movement that explains them best.
// A movement is [a, b, x, y]: a point (px, py) goes to (a·px - b·py + x, b·px + a·py + y).
export const still = () => [1, 0, 0, 0];
export const then = (m, n) => [n[0] * m[0] - n[1] * m[1], n[1] * m[0] + n[0] * m[1], n[0] * m[2] - n[1] * m[3] + n[2], n[1] * m[2] + n[0] * m[3] + n[3]]; // first m, then n
export const undo = m => { const d = m[0] * m[0] + m[1] * m[1], a = m[0] / d, b = -m[1] / d; return [a, b, -(a * m[2] - b * m[3]), -(b * m[2] + a * m[3])]; };
export const move = (m, x, y) => [m[0] * x - m[1] * y + m[2], m[1] * x + m[0] * y + m[3]];
export function steady(W, H) {
  const B = 7, COLS = 5, ROWS = Math.max(4, Math.round(COLS * H / W)), spots = []; let ref = null, t = still(), pace = still(), age = 0, miss = 0;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) spots.push([Math.round((i + .5) * W / COLS), Math.round((j + .5) * H / ROWS)]);
  // How different is the square around (x, y) in the old picture from the one around (u, v) in the new one? Brightness changes do not count.
  function diff(o, g, x, y, u, v) {
    if (u < B || v < B || u >= W - B || v >= H - B) return 1e9; let mo = 0, mg = 0, n = 0; for (let j = -B; j <= B; j += 2) for (let i = -B; i <= B; i += 2) { mo += o[(y + j) * W + x + i]; mg += g[(v + j) * W + u + i]; n++; } mo = (mg - mo) / n;
    let s = 0; for (let j = -B; j <= B; j++) { const p = (y + j) * W + x, q = (v + j) * W + u; for (let i = -B; i <= B; i++) { const d = g[q + i] - o[p + i] - mo; s += d < 0 ? -d : d; } } return s / (2 * B + 1) ** 2;
  }
  function rough(o, g, m) { // a quick jump of the phone: find the shift of the whole picture first
    let b = 1e9, bx = 0, by = 0; const R = Math.round(W * .3); for (const step of [3, 1]) { const cx = bx, cy = by, r = step === 3 ? R : 3; for (let dy = cy - r; dy <= cy + r; dy += step) for (let dx = cx - r; dx <= cx + r; dx += step) { let s = 0, n = 0; for (let y = 4; y < H - 4; y += 5) { const v = y + dy; if (v < 0 || v >= H) continue; for (let x = 4; x < W - 4; x += 4) { const u = x + dx; if (u < 0 || u >= W) continue; const d = g[v * W + u] - o[y * W + x]; s += d < 0 ? -d : d; n++; } } if (n > 60 && s / n < b) { b = s / n; bx = dx; by = dy; } } } return [1, 0, bx, by];
  }
  function follow(o, g, guess, R) {
    const p = []; for (const [x, y] of spots) {
      const [gx, gy] = move(guess, x, y), cx = Math.round(gx), cy = Math.round(gy); let b = 1e9, bu = 0, bv = 0, sum = 0, n = 0;
      for (let v = cy - R; v <= cy + R; v++) for (let u = cx - R; u <= cx + R; u++) { const s = diff(o, g, x, y, u, v); if (s > 1e8) continue; sum += s; n++; if (s < b) { b = s; bu = u; bv = v; } }
      if (n < 6 || sum / n < b * 1.25 + 1.5 || Math.abs(bu - cx) === R || Math.abs(bv - cy) === R) continue; // a flat or repeating square says nothing
      const l = diff(o, g, x, y, bu - 1, bv), r = diff(o, g, x, y, bu + 1, bv), a = diff(o, g, x, y, bu, bv - 1), d = diff(o, g, x, y, bu, bv + 1), sub = (l, r) => { const q = Math.max(l, r) - b; return q > .01 && q < 1e6 ? Math.max(-.5, Math.min(.5, (l - r) / (2 * q))) : 0; };
      p.push([x, y, bu + sub(l, r), bv + sub(a, d)]);
    }
    if (p.length < 5) return null; let use = p, m = null;
    for (const lim of [2.5, 1, .6]) {
      let sx = 0, sy = 0, su = 0, sv = 0; const n = use.length; for (const [x, y, u, v] of use) { sx += x; sy += y; su += u; sv += v; } sx /= n; sy /= n; su /= n; sv /= n; let c = 0, s = 0, z = 0; for (const [x, y, u, v] of use) { const X = x - sx, Y = y - sy, U = u - su, V = v - sv; c += X * U + Y * V; s += X * V - Y * U; z += X * X + Y * Y; } if (!z) return null; const k = c / z, l = s / z; m = [k, l, su - k * sx + l * sy, sv - l * sx - k * sy];
      const ok = p.filter(([x, y, u, v]) => { const [a, b] = move(m, x, y); return Math.hypot(a - u, b - v) < lim; }); if (ok.length < Math.max(5, p.length * .4)) return ok.length < 5 ? null : m; use = ok;
    }
    const size = Math.hypot(m[0], m[1]); return size > .7 && size < 1.4 ? m : null;
  }
  return {
    // Give it every camera picture as grey numbers; it answers with the movement since the last one, or null when the picture jumped
    push(g) {
      if (!ref) { ref = g; t = still(); pace = still(); age = 0; return still(); }
      let m = follow(ref, g, then(t, pace), 3) || follow(ref, g, t, 4); if (!m) { m = follow(ref, g, rough(ref, g), 4); } if (!m) { pace = still(); if (++miss < 4) return still(); miss = 0; ref = g; t = still(); age = 0; return null; } // one blurry picture is no jump: wait for a clear one
      miss = 0;
      const step = then(undo(t), m); t = m; pace = step; if (++age > 40 || Math.hypot(m[2], m[3]) > W * .12 || Math.abs(Math.hypot(m[0], m[1]) - 1) > .06 || Math.abs(m[1]) > .06) { ref = g; t = still(); age = 0; } return step;
    },
    reset() { ref = null; },
  };
}
