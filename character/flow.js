  if (style.startsWith('flow')) {
    const B = style === 'flowb', mixAt = (rows, t) => { const x = clamp(t) * (rows.length - 1), i = Math.min(Math.floor(x), rows.length - 2), k = x - i; return rows[i].map((p, j) => p.map((v, q) => v + (rows[i + 1][j][q] - v) * k)); };
    const wave = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
    // from the front of the parting to the crown: root, lift, side, fall, tip that turns out
    const rows = [
      [[1, 62, 0.088], [15, 57, 0.100], [37, 40, 0.100], [54, 16, 0.080], [60, -5, 0.060], [66, -15, 0.068]],
      [[1, 72, 0.096], [26, 63, 0.104], [56, 42, 0.102], [75, 17, 0.080], [83, -1, 0.058], [92, -8, 0.068]],
      [[2, 81, 0.098], [48, 68, 0.104], [84, 43, 0.102], [102, 18, 0.078], [110, -1, 0.052], [118, -9, 0.056]],
      [[20, 88, 0.080], [92, 71, 0.100], [118, 42, 0.100], [132, 16, 0.076], [139, -5, 0.050], [145, -14, 0.048]],
      [[90, 88, 0.080], [140, 71, 0.098], [156, 42, 0.108], [166, 14, 0.080], [170, -8, 0.050], [173, -19, 0.044]],
    ];
    const sweep = (t, s, w, { up = 0, short = 0, dark = 1, jit = 0, thick = 0.4 } = {}) => { const k = t * 37 + s * 11 + w * 91; put(mixAt(rows, t).map(([az, el, u], j) => [s * (az + wave(k + j) * jit * (j > 1 ? 1 : 0.3)) + (B ? 14 : 9) * clamp(1 - t * 2.2) * clamp(1 - j / 3), el + (j > 2 ? short * (j - 2) : 0) + wave(k + j * 3) * jit * (j > 2 ? 0.7 : 0), u + up * Math.sin((Math.PI * Math.min(j + 0.6, 5)) / 5.6)]), w, { dark, thick, rings: 13, root: 0.62, free: 0.34 }); };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) sweep(i / 8, s, 0.066, { up: -0.022, dark: 0.86, thick: 0.34 }); // the shade below
      for (let i = 0; i < 12; i++) sweep((i + 0.3) / 12, s, B ? 0.040 : 0.048, { up: (i % 3) * 0.006, short: (i % 3) * 3.4, dark: i % 2 ? 1.06 : 0.96, jit: 3.2 });
      for (let i = 0; i < (B ? 13 : 8); i++) sweep((i + 0.7) / (B ? 13 : 8.4), s, B ? 0.024 : 0.028, { up: 0.012 + (i % 2) * 0.007, short: 2 + (i % 4) * 4, dark: 1.14, jit: 5 });
      put([[s * 74, 14, 0.012], [s * 74, -8, 0.014], [s * 72, -26, 0.004]], 0.030, { dark: 0.92, thick: 0.26 }); // the sideburn
for (const [az, end] of [[124, -40], [146, -50], [168, -54]]) put([[s * (az - 4), 8, 0.030], [s * az, -18, 0.030], [s * (az + 2), end, 0.006]], 0.074, { dark: 0.88, thick: 0.3 }); // short at the neck
      for (const [az, end, up, w] of B ? [[110, -36, 0.044, 0.036], [119, -45, 0.042, 0.040]] : [[109, -39, 0.051, 0.036], [119, -46, 0.046, 0.040]]) put([[s * (az - 2), 0, up * 0.5], [s * az, -16, up], [s * az, -28, up * 0.95], [s * (az - 5), end, up * 0.5]], w, { dark: 0.94, thick: 0.3, rings: 10, root: 0.5 }); // two thin ones behind the cheek
    }
    const P = B ? 14 : 9, bang = (s, reach, tip, w, dark, up = 0) => put([[P, 60, 0.062 + up], [P + s * reach * 0.16, 53, 0.092 + up], [P + s * reach * 0.50, 38, 0.092 + up], [P * 0.6 + s * reach * 0.84, 18, 0.070 + up], [P * 0.4 + s * reach, tip + 8, 0.050 + up], [P * 0.4 + s * reach * 1.06, tip, 0.046 + up]], w, { dark, thick: 0.42, rings: 14, root: 0.6 });
    // layered from the parting: the long ones outside, short pointed ones at the forehead
    for (const [reach, tip, w, dark, up] of B ? [[64, -10, 0.062, 0.94, 0], [54, -13, 0.056, 1.04, 0.004], [43, -7, 0.050, 0.98, 0.002], [32, 2, 0.042, 1.10, 0.006], [21, 12, 0.030, 1.0, 0.002]] : [[62, -10, 0.062, 0.94, 0], [50, -8, 0.056, 1.04, 0.004], [37, 1, 0.048, 0.98, 0.002], [24, 12, 0.034, 1.08, 0.004]]) bang(-1, reach, tip, w, dark, up);
    for (const [reach, tip, w, dark, up] of B ? [[54, -12, 0.060, 0.96, 0], [42, -13, 0.052, 1.06, 0.004], [29, -3, 0.042, 1.0, 0.002], [17, 9, 0.028, 1.1, 0.004]] : [[56, -12, 0.060, 0.96, 0], [44, -9, 0.054, 1.06, 0.004], [30, 2, 0.044, 1.0, 0.002], [18, 13, 0.030, 1.1, 0.004]]) bang(1, reach, tip, w, dark, up);
    return;
  }
  if (style === 'short' || style === 'spiky') {
