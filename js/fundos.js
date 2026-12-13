/* Os 20 fundos animados do catálogo de celulares (modelos "Smartphones" da galeria Motion Library do Lojão do Queima),
   desenhados em canvas, atrás do site. Pensados para não travar:
   - um único laço de animação para todos os fundos da página (site e miniaturas do painel);
   - o canvas é desenhado numa resolução menor e esticado pelo navegador;
   - a qualidade cai sozinha se o aparelho estiver demorando para desenhar;
   - para quando a aba fica escondida ou o fundo sai da tela;
   - quem pede menos movimento no aparelho vê o fundo parado.
   Uso: Fundos.cria(canvas, { id, cor, intensidade, velocidade }) → { muda(opcoes), para() }. */
(function (raiz) {
  const LISTA = [
    { id: 'obsidian-flow', nome: 'Obsidian Flow', desc: 'Seda preta com reflexos metálicos e vermelhos.', kind: 'silk' },
    { id: 'crimson-edge', nome: 'Crimson Edge', desc: 'Energia sutil nas bordas da tela.', kind: 'edge' },
    { id: 'silent-embers', nome: 'Silent Embers', desc: 'Brasas delicadas subindo pelas laterais.', kind: 'embers' },
    { id: 'nano-surface', nome: 'Nano Surface', desc: 'Superfície digital em três dimensões.', kind: 'terrain' },
    { id: 'silver-silk', nome: 'Silver Silk', desc: 'Ondulações prateadas sobre o preto.', kind: 'silk', v: 'silver' },
    { id: 'graphite-contours', nome: 'Graphite Contours', desc: 'Relevo de linhas em movimento.', kind: 'contour' },
    { id: 'prismatic-shadow', nome: 'Prismatic Shadow', desc: 'Vidro escuro com reflexos discretos.', kind: 'glass' },
    { id: 'red-horizon', nome: 'Red Horizon', desc: 'Horizonte com luz de cinema.', kind: 'horizon' },
    { id: 'crimson-atmosphere', nome: 'Crimson Atmosphere', desc: 'Névoa escura com iluminação colorida.', kind: 'smoke' },
    { id: 'magnetic-elegance', nome: 'Magnetic Elegance', desc: 'Filamentos magnéticos refinados.', kind: 'fiber' },
    { id: 'titanium-architecture', nome: 'Titanium Architecture', desc: 'Placas de titânio iluminadas nas junções.', kind: 'titanium' },
    { id: 'fiber-optic', nome: 'Fiber Optic', desc: 'Fibras ópticas com pulsos de luz.', kind: 'fiber', v: 'pulse' },
    { id: 'crimson-fluid', nome: 'Crimson Fluid', desc: 'Fluido negro com veios de cor.', kind: 'fluid' },
    { id: 'microchip-pulse', nome: 'Microchip Pulse', desc: 'Trilhas de processador pulsando.', kind: 'circuit' },
    { id: 'infinity-mirrors', nome: 'Infinity Mirrors', desc: 'Reflexos geométricos em perspectiva.', kind: 'tunnel', v: 'square' },
    { id: 'volumetric-light', nome: 'Volumetric Light', desc: 'Feixes suaves de luz de estúdio.', kind: 'beams' },
    { id: 'carbon-dynamics', nome: 'Carbon Dynamics', desc: 'Mosaico de carbono com relevo móvel.', kind: 'carbon' },
    { id: 'liquid-chrome', nome: 'Liquid Chrome', desc: 'Metal cromado com reflexos coloridos.', kind: 'chrome' },
    { id: 'electric-veins', nome: 'Electric Veins', desc: 'Correntes elétricas nas laterais.', kind: 'lightning', v: 'edge' },
    { id: 'nano-assembly', nome: 'Nano Assembly', desc: 'Fragmentos metálicos se reorganizando.', kind: 'assembly' }
  ];
  /* cor do brilho: vermelho é a cor da loja; as outras são discretas, sempre sobre o preto */
  const CORES = [
    { id: 'vermelho', nome: 'Vermelho', h: 350, s: 90, fluido: [220, 13, 18], amostra: '#e3122a' },
    { id: 'branco', nome: 'Branco e prata', h: 0, s: 0, fluido: [150, 150, 156], amostra: '#d9d9de' },
    { id: 'vinho', nome: 'Vinho', h: 344, s: 62, amostra: '#8e1f3a' },
    { id: 'dourado', nome: 'Dourado', h: 40, s: 62, amostra: '#c9a043' },
    { id: 'azul', nome: 'Azul', h: 214, s: 70, amostra: '#3f74d6' },
    { id: 'esmeralda', nome: 'Esmeralda', h: 158, s: 55, amostra: '#2f9c77' },
    { id: 'roxo', nome: 'Roxo', h: 268, s: 55, amostra: '#7a55c7' }
  ];
  const porId = Object.fromEntries(LISTA.map(f => [f.id, f]));
  const corPorId = Object.fromEntries(CORES.map(c => [c.id, c]));
  const valido = id => (porId[id] ? id : 'original');
  const corValida = id => (corPorId[id] ? id : 'vermelho');

  const T = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const fract = x => x - Math.floor(x);
  let seed = 76543;
  function rnd() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const P = Array.from({ length: 330 }, () => [rnd(), rnd(), rnd(), rnd(), rnd()]);

  function hash(x, y) { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
  function noise(x, y) {
    const a = Math.floor(x), b = Math.floor(y);
    let u = fract(x), v = fract(y);
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v);
  }
  const fbm = (x, y) => noise(x, y) * 0.56 + noise(x * 2.1 + 12, y * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 7) * 0.15;

  function hslRgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }
  function corFluido(cor) {
    if (cor.fluido) return cor.fluido;
    const rgb = hslRgb(cor.h, cor.s / 100, 0.45);
    const k = 200 / Math.max(...rgb);
    return rgb.map(v => v * k);
  }

  /* ---------- estado do desenho atual (trocado antes de cada quadro) ---------- */
  let W = 480, H = 275, KX = 1, KY = 1, INT = 1, COR = CORES[0];
  const col = (a, l = 60, s = 90) => `hsla(${COR.h},${COR.s ? (s * COR.s) / 90 : 0}%,${COR.s ? l : Math.min(92, l + 8)}%,${clamp(a * INT)})`;
  const gray = (a, l = 75) => `hsla(0,0%,${l}%,${clamp(a * INT)})`;

  function line(c, p, color, w = 1) { if (!p.length) return; c.beginPath(); for (let i = 0; i < p.length; i++) i ? c.lineTo(p[i][0], p[i][1]) : c.moveTo(p[i][0], p[i][1]); c.strokeStyle = color; c.lineWidth = w; c.stroke(); }
  function dot(c, x, y, r, color) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, T); c.fillStyle = color; c.fill(); }
  function glow(c, x, y, r, color) { if (r <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  function poly(c, p, fill, stroke) { c.beginPath(); for (let i = 0; i < p.length; i++) i ? c.lineTo(p[i][0], p[i][1]) : c.moveTo(p[i][0], p[i][1]); c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.strokeStyle = stroke; c.lineWidth = 0.8; c.stroke(); } }
  function neon(c, p, a = 0.6) { line(c, p, col(a * 0.12, 50), 11); line(c, p, col(a * 0.32, 60), 3.5); line(c, p, col(a, 83), 0.8); }
  function bolt(c, x, y, X, Y, t, k, a = 0.6) {
    const dx = X - x, dy = Y - y, d = Math.hypot(dx, dy) || 1, p = [];
    for (let j = 0; j <= 25; j++) { const f = j / 25, n = (noise(j * 1.7 + k, t * 3 + k * 9) - 0.5) * d * 0.29 * Math.sin(f * Math.PI); p.push([x + dx * f - (dy / d) * n, y + dy * f + (dx / d) * n]); }
    neon(c, p, a);
    const q = p[11];
    line(c, [q, [q[0] + dx * 0.13 - dy * 0.17, q[1] + dy * 0.13 + dx * 0.17], [q[0] + dx * 0.22 - dy * 0.24, q[1] + dy * 0.22 + dx * 0.24]], col(a * 0.45, 75), 0.7);
  }

  /* fluidos (névoa, fluido e cromo): calculados pixel a pixel num quadro pequeno e esticados */
  function fluido(s, t, tipo, amp) {
    const d = s.img.data, w = s.b.width, hh = s.b.height, cf = s.corFluido, ax = W / 480 / w, az = H / 275 / hh;
    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < w; x++) {
        const u = x * ax, z = y * az, uq = x / w;
        const warp = fbm(u * 3 + t * 0.13, z * 3 - t * 0.09);
        const n = fbm(u * 5 + warp * 3, z * 5 + warp * 4 - t * 0.18);
        let q, base, light;
        const borda = 0.35 + 0.65 * Math.abs(uq - 0.5) * 2;
        if (tipo === 'chrome') {
          const k = Math.pow(Math.abs(Math.sin(n * 13 + u * 5 + z * 4 + t * 0.4)), 13);
          light = k * clamp(n * 1.6 - 0.3) * 180; base = 7 + n * 12; q = k * 0.22;
        } else {
          q = Math.pow(clamp(n * 1.65 - 0.38), 2); base = 5 + n * 7;
          if (tipo === 'smoke') q *= 0.65;
          light = q * 15;
        }
        const a = q * amp * borda * INT, l = base + light * amp, i = (y * w + x) * 4;
        d[i] = l + a * cf[0]; d[i + 1] = l + a * cf[1]; d[i + 2] = l + a * cf[2]; d[i + 3] = 255;
      }
    }
    s.bc.putImageData(s.img, 0, 0);
    s.c.imageSmoothingEnabled = true;
    s.c.drawImage(s.b, 0, 0, W, H);
  }

  function desenha(s, tempo) {
    const c = s.c, m = s.m, k = m.kind, v = m.v || '', amp = 0.62;
    s.px = mix(s.px, s.mx, 0.08); s.py = mix(s.py, s.my, 0.08);
    const X = W / 2 + (s.px - W / 2) * 0.19, Y = H / 2 + (s.py - H / 2) * 0.19;
    const t = tempo * 0.55;
    c.fillStyle = '#09090b'; c.fillRect(0, 0, W, H);
    c.lineCap = 'round'; c.lineJoin = 'round';

    if (k === 'smoke' || k === 'fluid' || k === 'chrome') fluido(s, t, k, amp);

    if (k === 'silk' || k === 'fiber') {
      glow(c, W * 0.8, H * 0.85, 220 * Math.max(KX, KY), col(0.13 * amp, 35));
      const n = 58, base = H * 0.6, ky = Math.max(KY, 0.8), kyOnda = Math.min(ky, 1.35);
      for (let j = 0; j < n; j++) {
        const pts = [];
        const yy = x => base + (j - n / 2) * 2.4 * ky + Math.sin((x / KX) * 0.009 + t * 0.6 + j * 0.045) * 45 * kyOnda + Math.cos((x / KX) * 0.019 - t * 0.35 + j * 0.062) * 25 * kyOnda;
        for (let x = -12; x <= W + 12; x += 5) pts.push([x, yy(x)]);
        if (k === 'silk') {
          const l = 12 + Math.pow(0.5 + 0.5 * Math.sin(j * 0.28), 4) * (v === 'silver' ? 95 : 55);
          line(c, pts, gray(0.8, l), 3);
          if (j % 11 === 0) line(c, pts, v === 'silver' ? gray(0.22) : col(0.25 * amp, 60), 1.1);
        } else {
          line(c, pts, j % 7 === 0 ? col(0.28 * amp) : gray(0.13 * amp), 0.8);
          if (j % 5 === 0 || v === 'pulse') {
            const x = (P[j][0] * W + t * (14 + P[j][2] * 18)) % W;
            dot(c, x, yy(x), 1.2, j % 3 ? gray(0.65) : col(0.7, 75));
            glow(c, x, yy(x), 10, col(0.13 * amp));
          }
        }
      }
    }

    if (k === 'edge') {
      glow(c, W, H, 210, col(0.15, 40));
      for (let j = 0; j < 8; j++) {
        const pts = [];
        const xx = y => W - 12 - j * 6 - 12 * Math.sin(y * 0.013 + t + j * 0.2);
        for (let y = -20; y < H + 20; y += 5) pts.push([xx(y), y]);
        line(c, pts, col(0.05, 50), 7);
        line(c, pts, col(0.23, 60), 0.75);
        const y = (t * 27 + j * 40) % (H + 30) - 15;
        glow(c, xx(y), y, 16, col(0.25));
        dot(c, xx(y), y, 1.1, col(0.6, 85));
      }
    }

    if (k === 'embers') {
      glow(c, 0, H, 180, col(0.13, 40)); glow(c, W, H, 180, col(0.15, 35));
      const largura = 150 * Math.min(1, W / 360);
      for (let j = 0; j < 100; j++) {
        const p = P[j], z = (p[1] + t * (0.035 + p[2] * 0.08)) % 1, side = j % 2 ? 1 : -1;
        const x = (side === 1 ? 0 : W) + side * (Math.pow(p[0], 1.8) * largura + Math.sin(z * 5 + p[3] * 10) * 10);
        const y = H + 15 - z * (H + 30);
        const a = Math.sin(z * Math.PI) * (0.2 + p[2] * 0.7);
        line(c, [[x, y + 3 + p[2] * 7], [x, y]], col(a * 0.5 * amp, 60), 0.6 + p[2]);
        dot(c, x, y, 0.4 + p[2] * 0.8, j % 5 ? col(a * amp, 70) : gray(a * amp));
      }
    }

    if (k === 'terrain') {
      glow(c, W * 0.6, H, 210, col(0.12 * amp));
      const topo = H * 0.4, kz = KY;
      const proj = (x, z) => { const f = 1 / (0.9 + z * 0.12), a = Math.sin(x * 0.4 + z * 0.25 + t) * 12 + Math.cos(z * 0.45 - t * 0.7) * 7; return [W / 2 + x * 36 * f * Math.max(KX, 0.75), topo + 160 * f * kz + a * f * kz]; };
      const meio = Math.ceil(18 / Math.max(KX, 0.75) * 0.75) + 2;
      for (let z = 0; z < 25; z++) {
        const pts = [];
        for (let x = -meio; x <= meio; x++) {
          const p = proj(x, z);
          pts.push(p);
          dot(c, p[0], p[1], Math.max(0.4, 1.7 - z * 0.04), Math.sin(x * 0.35 + z * 0.4 + t) > 0.94 ? col(0.55 * amp) : gray(0.26 * amp));
        }
        if (z % 3 === 0) line(c, pts, col(0.25 * amp), 0.7);
      }
    }

    if (k === 'contour') {
      const cx = W * 0.86, cy = H * 0.9, R = Math.hypot(W, H) / Math.hypot(480, 275);
      glow(c, cx, cy, 170 * R, col(0.12 * amp));
      for (let j = 0; j < 31; j++) {
        const z = j / 31, r = (8 + z * 320) * R, pts = [];
        for (let a = 0; a <= T + 0.07; a += 0.06) {
          const rr = r + Math.sin(a * 4 + t * 0.65 + j * 0.1) * 10 + Math.cos(a * 7 - t * 0.35 + j * 0.13) * 6;
          pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.74]);
        }
        line(c, pts, j % 7 === 0 ? col(0.3 * amp) : gray(0.17 * amp), 0.8);
      }
    }

    if (k === 'glass' || k === 'assembly') {
      const vidro = k === 'glass', total = vidro ? 25 : 200, lados = 4;
      for (let j = 0; j < total; j++) {
        const p = P[j];
        let x = p[0] * W + Math.sin(t * 0.3 + j) * 20, y = p[1] * H + Math.cos(t * 0.28 + j) * 15;
        const r = vidro ? 15 + p[2] * 48 : 1 + p[2] * 4, a = p[3] * T + t * 0.14;
        if (vidro && x > W * 0.3 && x < W * 0.7) continue;
        if (!vidro) {
          const ph = 0.5 + 0.5 * Math.sin(t * 0.55 + p[3] * 3);
          x = mix(Math.floor(p[0] * (W / 18 + 1)) * 18, x, ph);
          y = mix(Math.floor(p[1] * (H / 18 + 1)) * 18, y, ph);
        }
        const pts = [];
        for (let q = 0; q < lados; q++) pts.push([x + Math.cos(a + (q * T) / lados) * r, y + Math.sin(a + (q * T) / lados) * r * 0.7]);
        const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
        g.addColorStop(0, gray(vidro ? 0.16 : 0.4));
        g.addColorStop(0.5, '#22222716');
        g.addColorStop(1, col(vidro ? 0.15 * amp : 0.45 * amp));
        poly(c, pts, g, gray(0.13));
      }
    }

    if (k === 'horizon') {
      const y = H * 0.74 + Math.sin(t * 0.6) * 7;
      glow(c, W / 2, y, 240 * Math.max(KX, 0.8), col(0.16, 40));
      for (let j = 0; j < 50; j++) {
        const p = P[j], x = (p[0] * W + t * 4) % W, yy = y + p[1] * 45 * Math.max(KY, 1) - 22, len = (25 + p[2] * 100) * Math.max(KX, 0.6);
        const g = c.createLinearGradient(x - len, yy, x + len, yy);
        g.addColorStop(0, 'transparent'); g.addColorStop(0.5, col(0.1 + p[3] * 0.1)); g.addColorStop(1, 'transparent');
        c.fillStyle = g; c.fillRect(x - len, yy, len * 2, 1.1);
      }
    }

    if (k === 'titanium') {
      glow(c, W, H, 230, col(0.16, 40));
      const kx = Math.max(KX, 0.55), ky = KY, placas = Math.ceil((W + 260 * kx) / (87 * kx));
      for (let j = 0; j < placas; j++) {
        const x = j * 87 * kx - 170 * kx + Math.sin(t * 0.25 + j * 0.6) * 7;
        const p = [[x, -20], [x + 74 * kx, -20], [x + 190 * kx, 135 * ky], [x + 90 * kx, 300 * ky], [x + 14 * kx, 300 * ky], [x + 115 * kx, 135 * ky]];
        const g = c.createLinearGradient(x, 0, x + 180 * kx, 220 * ky);
        g.addColorStop(0, '#111113'); g.addColorStop(0.4, '#29292d'); g.addColorStop(0.55, '#151517'); g.addColorStop(1, '#0d0d0f');
        poly(c, p, g, '#77777722');
        line(c, [p[1], p[2], p[3]], col((0.1 + 0.16 * (0.5 + 0.5 * Math.sin(t + j * 0.9))) * amp), 1.2);
        const f = (t * 0.12 + j * 0.17) % 1;
        glow(c, mix(p[1][0], p[2][0], f), mix(p[1][1], p[2][1], f), 20, col(0.15 * amp));
      }
    }

    if (k === 'circuit') {
      glow(c, W * 0.8, H * 0.8, 180, col(0.13 * amp));
      const total = Math.round(30 * Math.max(1, (W * H) / (480 * 275)));
      for (let j = 0; j < total; j++) {
        const p = P[j], x = p[0] * W, y = p[1] * H, d = j % 2 ? 1 : -1;
        const pts = [[x - 130, y], [x, y], [x + d * 24, y + 24], [x + d * 24, y + 55], [x + d * 65, y + 96], [x + d * 155, y + 96]];
        line(c, pts, gray(0.2, 45), 1.1);
        dot(c, x, y, 2, gray(0.3));
        const z = (t * (0.25 + p[2] * 0.45) + p[3] * 7) % 5, a = Math.floor(z), f = fract(z), A = pts[a], B = pts[a + 1];
        const xx = mix(A[0], B[0], f), yy = mix(A[1], B[1], f);
        line(c, [[mix(A[0], B[0], Math.max(0, f - 0.55)), mix(A[1], B[1], Math.max(0, f - 0.55))], [xx, yy]], col(0.7 * amp), 1.3);
        glow(c, xx, yy, 12, col(0.2 * amp));
      }
    }

    if (k === 'tunnel') {
      glow(c, X, Y, 100, col(0.2 * amp));
      const sy = H > W ? 1.2 : 0.75, alcance = Math.hypot(W, H) / Math.hypot(480, 275);
      for (let j = 0; j < 24; j++) {
        const p = P[j], z = (p[1] + t * 0.11) % 1, r = (8 + z * z * 370) * alcance, pts = [];
        for (let l = 0; l <= 4; l++) { const b = (l * T) / 4 + t * 0.18 + z * 0.4; pts.push([X + Math.cos(b) * r, Y + Math.sin(b) * r * sy]); }
        line(c, pts, col(z * 0.55 * amp), 0.5 + z * 1.1);
      }
    }

    if (k === 'beams') {
      const kx = Math.max(KX, 0.55), feixes = Math.max(5, Math.round(8 * Math.min(1.2, W / (480 * kx))));
      for (let j = 0; j < feixes; j++) {
        const a = t * 0.18 + j * 0.42, x = (40 + j * 60) * kx + Math.sin(a) * 42 * kx;
        const g = c.createLinearGradient(x, 0, x + 110 * kx, H);
        g.addColorStop(0, j % 3 === 0 ? col(0.17 * amp) : gray(0.15 * amp)); g.addColorStop(1, 'transparent');
        poly(c, [[x - 4, -45], [x + 6, -45], [x + 185 * kx, H], [x - 50 * kx, H]], g);
      }
    }

    if (k === 'carbon') {
      const cf = s.corFluido, mx = Math.max(...cf), tr = cf[0] / mx, tg = cf[1] / mx, tb = cf[2] / mx;
      const linhas = Math.ceil((H + 30) / 27) + 1, colunas = Math.ceil((W + 35) / 32) + 1;
      for (let row = 0; row < linhas; row++) {
        for (let j = 0; j < colunas; j++) {
          const x = j * 32 - 35 + (row % 2) * 16, y = row * 27 - 15;
          const n = 0.5 + 0.5 * Math.sin(x * 0.021 + y * 0.028 - t * 0.65);
          const tinta = Math.pow(clamp(Math.sin(x * 0.015 - y * 0.019 + t * 0.7)), 12) * 35 * amp * INT;
          const l = 13 + n * 28, q = 12 + n * 13;
          poly(c, [[x, y - q], [x + 15, y - q + 8], [x, y - q + 16], [x - 15, y - q + 8]], `rgb(${l + tinta * tr | 0},${l + tinta * tg | 0},${l + tinta * tb | 0})`, '#5552');
          poly(c, [[x - 15, y - q + 8], [x, y - q + 16], [x, y + 18], [x - 15, y + 10]], '#101012');
          poly(c, [[x, y - q + 16], [x + 15, y - q + 8], [x + 15, y + 10], [x, y + 18]], '#1a1a1d');
        }
      }
    }

    if (k === 'lightning') {
      const total = H > W ? 16 : 12;
      for (let j = 0; j < total; j++) {
        const p = P[j], y = p[1] * H + Math.sin(t * 0.7 + j) * 14, side = j % 2 ? 1 : -1, x = side === 1 ? 0 : W;
        const xx = x + side * (65 + p[2] * 65) * Math.min(1, W / 360);
        bolt(c, x, y, xx, y + Math.sin(t * 0.5 + j) * 45, t, j, 0.25 * amp);
      }
    }

    /* vinheta: escurece o centro (para os produtos aparecerem) e as bordas */
    const R = Math.hypot(W, H) * 0.56;
    const g = c.createRadialGradient(W / 2, H / 2, 25, W / 2, H / 2, R);
    g.addColorStop(0, '#09090b50'); g.addColorStop(0.68, 'transparent'); g.addColorStop(1, '#0006');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    /* véu escuro extra no site, para o texto e os produtos ficarem fáceis de ler */
    if (s.veu > 0) { c.fillStyle = `rgba(5,5,7,${s.veu})`; c.fillRect(0, 0, W, H); }
  }

  /* ---------- motor: um laço para todos os fundos ---------- */
  const reduzido = () => !!(raiz.matchMedia && raiz.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fraco = () => (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
  const NIVEIS = [1, 0.72, 0.5, 0.36];
  const ativos = new Set();
  let rodando = false, anterior = 0, passoMedio = 16;

  function medidas(s) {
    const r = s.cv.getBoundingClientRect();
    const cw = Math.max(1, s.cheia ? raiz.innerWidth : r.width), ch = Math.max(1, s.cheia ? raiz.innerHeight : r.height);
    /* espaço de desenho com a mesma área dos modelos originais (480 × 275), no formato da tela */
    const k = Math.sqrt((480 * 275) / (cw * ch));
    s.W = cw * k; s.H = ch * k;
    s.KX = s.W / 480; s.KY = s.H / 275;
    const dpr = Math.min(raiz.devicePixelRatio || 1, 2);
    const orcamento = s.orcamento * NIVEIS[s.nivel];
    const escala = Math.min(dpr, Math.sqrt(orcamento / (cw * ch)));
    const pw = Math.max(16, Math.round(cw * escala)), ph = Math.max(16, Math.round(ch * escala));
    if (s.cv.width !== pw || s.cv.height !== ph) { s.cv.width = pw; s.cv.height = ph; }
    s.c.setTransform(pw / s.W, 0, 0, ph / s.H, 0, 0);
    const px = s.pxFluido * NIVEIS[s.nivel], bw = Math.max(24, Math.round(Math.sqrt((px * s.W) / s.H))), bh = Math.max(24, Math.round(px / bw));
    if (s.b.width !== bw || s.b.height !== bh) { s.b.width = bw; s.b.height = bh; s.img = s.bc.createImageData(bw, bh); }
    s.mx = s.px = s.W / 2; s.my = s.py = s.H / 2;
    s.cw = cw; s.ch = ch;
  }

  function quadro(s) {
    if (!s.m) return;
    W = s.W; H = s.H; KX = s.KX; KY = s.KY; INT = s.intensidade; COR = s.cor;
    const t0 = performance.now();
    desenha(s, s.tempo);
    const custo = performance.now() - t0;
    s.custo = s.custo ? s.custo * 0.9 + custo * 0.1 : custo;
  }

  /* a qualidade se ajusta sozinha: se o aparelho demora para desenhar, diminui a resolução */
  function ajustaQualidade(s, agora) {
    if (agora - s.ultimoAjuste < 2500 || !s.custo) return;
    const limite = 1000 / s.fps * 0.45;
    if ((s.custo > limite || (s.cheia && passoMedio > 34)) && s.nivel < NIVEIS.length - 1) { s.nivel++; s.ultimoAjuste = agora; s.custo = 0; medidas(s); }
    else if (s.custo < limite * 0.25 && passoMedio < 20 && s.nivel > s.nivelInicial) { s.nivel--; s.ultimoAjuste = agora; s.custo = 0; medidas(s); }
  }

  function laco(agora) {
    if (!ativos.size) { rodando = false; return; }
    raiz.requestAnimationFrame(laco);
    if (raiz.document.hidden) { anterior = agora; return; }
    const passo = agora - (anterior || agora);
    const dt = Math.min(0.1, passo / 1000);
    anterior = agora;
    if (passo > 0 && passo < 500) passoMedio = passoMedio * 0.95 + passo * 0.05;
    for (const s of ativos) {
      if (!s.visivel || s.parado) continue;
      s.tempo += dt * s.velocidade;
      if (agora - s.ultimo < 1000 / s.fps - 4) continue;
      s.ultimo = agora;
      quadro(s);
      ajustaQualidade(s, agora);
    }
  }

  function liga() { if (!rodando) { rodando = true; anterior = 0; raiz.requestAnimationFrame(laco); } }

  function cria(canvas, opcoes = {}) {
    const b = raiz.document.createElement('canvas');
    const s = {
      cv: canvas, c: canvas.getContext('2d', { alpha: false }), b, bc: b.getContext('2d', { willReadFrequently: true }), img: null,
      cheia: !!opcoes.telaCheia, orcamento: opcoes.orcamento || (opcoes.telaCheia ? (fraco() ? 820000 : 1700000) : 90000), pxFluido: opcoes.telaCheia ? 24000 : 12000,
      fps: opcoes.fps || 30, nivel: fraco() ? 1 : 0, nivelInicial: 0, ultimoAjuste: 0, custo: 0,
      tempo: 6 + Math.random() * 4, ultimo: 0, visivel: true, parado: reduzido() || !!opcoes.parado,
      m: null, cor: CORES[0], corFluido: CORES[0].fluido, intensidade: 1, velocidade: 1, veu: clamp(Number(opcoes.veu) || 0, 0, 0.8)
    };
    s.nivelInicial = s.nivel;
    function aplica(op) {
      if ('id' in op) s.m = porId[op.id] || null;
      if ('cor' in op) { s.cor = corPorId[op.cor] || CORES[0]; s.corFluido = corFluido(s.cor); }
      if ('intensidade' in op) s.intensidade = clamp(Number(op.intensidade) || 1, 0.3, 1.6);
      if ('velocidade' in op) s.velocidade = clamp(Number(op.velocidade) || 1, 0.2, 2);
    }
    aplica({ id: opcoes.id, cor: opcoes.cor || (porId[opcoes.id] && porId[opcoes.id].v === 'silver' ? 'branco' : 'vermelho'), intensidade: opcoes.intensidade ?? 1, velocidade: opcoes.velocidade ?? 1 });
    medidas(s);
    quadro(s);
    ativos.add(s);
    liga();

    let espera = 0;
    const aoMudarTamanho = () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        const r = s.cv.getBoundingClientRect();
        const cw = s.cheia ? raiz.innerWidth : r.width, ch = s.cheia ? raiz.innerHeight : r.height;
        /* no celular a barra do navegador some e volta ao rolar: diferenças pequenas de altura não refazem o desenho */
        if (Math.abs(cw - s.cw) < 2 && Math.abs(ch - s.ch) < 140) return;
        medidas(s); quadro(s);
      }, 160);
    };
    raiz.addEventListener('resize', aoMudarTamanho, { passive: true });
    const aoMover = e => { if (!s.cheia) return; s.mx = (e.clientX / raiz.innerWidth) * s.W; s.my = (e.clientY / raiz.innerHeight) * s.H; };
    if (s.cheia) raiz.addEventListener('pointermove', aoMover, { passive: true });

    return {
      estado: s,
      muda(op) { aplica(op || {}); quadro(s); },
      visivel(v) { s.visivel = !!v; if (v) { quadro(s); liga(); } },
      para() { ativos.delete(s); raiz.removeEventListener('resize', aoMudarTamanho); raiz.removeEventListener('pointermove', aoMover); },
      get custoMedio() { return s.custo; },
      get nivel() { return s.nivel; }
    };
  }

  /* ---------- fundos em vídeo (alta qualidade, feitos em pé para o celular: 1080 × 1350) ----------
     Leves de propósito: o celular decodifica vídeo no próprio chip, sem gastar o processador;
     aparece primeiro uma capa (imagem) e o vídeo entra por cima quando já pode tocar;
     quem pede menos movimento ou está economizando dados vê só a capa. */
  const VIDEOS = [
    ['01-nebulosa-escarlate', 'Nebulosa Escarlate', 'Nuvens vermelhas de uma nebulosa entre estrelas.'],
    ['02-vidro-e-titanio', 'Vidro e Titânio', 'Placas de vidro escuro com bordas vermelhas.'],
    ['03-galaxia-espiral', 'Galáxia Espiral', 'Uma galáxia girando devagar no espaço.'],
    ['04-turbo-gamer', 'Turbo Gamer', 'Faixas de velocidade em estilo gamer.'],
    ['05-oled-rubro', 'OLED Rubro', 'Ondas de luz vermelha, como numa tela OLED.'],
    ['06-macro-de-carbono', 'Macro de Carbono', 'Fibra de carbono com um feixe de luz passando.'],
    ['07-lente-na-chuva', 'Lente na Chuva', 'Gotas e luzes desfocadas, como numa lente molhada.'],
    ['08-carga-veloz', 'Carga Veloz', 'Contorno de celular carregando em vermelho.'],
    ['09-horizonte-lunar', 'Horizonte Lunar', 'Superfície da Lua com brilho vermelho no horizonte.'],
    ['10-planeta-com-aneis', 'Planeta com Anéis', 'Planeta com anéis girando entre estrelas.'],
    ['11-rede-movel', 'Rede Móvel', 'Malha de conexões vermelhas em movimento.'],
    ['12-dobra-escarlate', 'Dobra Escarlate', 'Dobras geométricas em vermelho vivo.'],
    ['13-matriz-de-pixels', 'Matriz de Pixels', 'Pixels vermelhos acendendo em ondas.'],
    ['14-chuva-de-meteoros', 'Chuva de Meteoros', 'Meteoros cruzando o céu estrelado.'],
    ['15-chip-em-orbita', 'Chip em Órbita', 'Processador com trilhas de energia.'],
    ['16-campo-magnetico', 'Campo Magnético', 'Anéis de energia girando em volta.'],
    ['17-liga-escovada', 'Liga Escovada', 'Metal escovado com reflexo vermelho.'],
    ['18-pilares-de-poeira', 'Pilares de Poeira', 'Pilares de poeira cósmica iluminados.'],
    ['19-laser-de-estudio', 'Laser de Estúdio', 'Feixes de laser como num estúdio.'],
    ['20-buraco-negro', 'Buraco Negro', 'Buraco negro com disco de luz.']
  ].map(([arq, nome, desc]) => ({ id: 'video-' + arq, arq, nome, desc, video: true }));
  const videoPorId = Object.fromEntries(VIDEOS.map(v => [v.id, v]));
  /* fundos em alta definição: desenhados ao vivo pela placa de vídeo, na resolução da tela (js/fundos-hd.js,
     carregado só quando um deles é usado). Cada um se mexe de um jeito: girando, em órbita, para os lados, vindo na direção da tela… */
  const HD = [
    ['hd-orbitas', 'Órbitas', 'Anéis de luz girando, com cometas dando a volta.'],
    ['hd-vortice', 'Vórtice', 'Espiral de luz girando devagar.'],
    ['hd-pulso', 'Pulso', 'Ondas de luz saindo do centro, como um sinal.'],
    ['hd-holofotes', 'Holofotes', 'Feixes de luz varrendo de um lado para o outro.'],
    ['hd-tunel', 'Túnel de Luz', 'Hexágonos de luz vindo na sua direção.'],
    ['hd-aurora', 'Aurora', 'Cortinas de luz dançando para os lados.'],
    ['hd-lava', 'Gotas de Lava', 'Gotas de luz girando e se juntando.'],
    ['hd-geometria', 'Geometria', 'Hexágonos finos girando em sentidos opostos.'],
    ['hd-linhas', 'Linhas de Relevo', 'Linhas finas ondulando para os lados.'],
    ['hd-eclipse', 'Eclipse', 'Anel de luz com raios girando em volta.'],
    ['hd-estrelas', 'Céu Estrelado', 'Estrelas girando em camadas, com nebulosa.'],
    ['hd-facetas', 'Facetas', 'Cristal escuro com brilho passando na diagonal.'],
    ['hd-brilho', 'Brilho Suave', 'Luzes discretas passeando pelos cantos.'],
    ['hd-lasers', 'Lasers', 'Feixes finos cruzando e mudando de ângulo.'],
    ['hd-nebulosa', 'Nebulosa Viva', 'Nuvens de luz se transformando devagar.']
  ].map(([id, nome, desc]) => ({ id, nome, desc, hd: true }));
  const hdPorId = Object.fromEntries(HD.map(v => [v.id, v]));
  const existe = id => id === 'original' || !!porId[id] || !!videoPorId[id] || !!hdPorId[id];
  const ehVideo = id => !!videoPorId[id];
  const ehHD = id => !!hdPorId[id];
  let carregandoHD = null;
  function carregaHD(base) {
    if (raiz.FundosHD) return Promise.resolve(raiz.FundosHD);
    if (carregandoHD) return carregandoHD;
    carregandoHD = new Promise((ok, erro) => {
      const sc = raiz.document.createElement('script');
      sc.src = (base || '') + 'js/fundos-hd.js';
      sc.onload = () => (raiz.FundosHD ? ok(raiz.FundosHD) : erro(new Error('sem fundos HD')));
      sc.onerror = () => { carregandoHD = null; erro(new Error('não carregou os fundos HD')); };
      raiz.document.head.appendChild(sc);
    });
    return carregandoHD;
  }

  /* economizando dados (modo economia do celular ou internet muito lenta): só a capa */
  function economia() {
    const c = raiz.navigator && raiz.navigator.connection;
    return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
  }

  /* a cor do brilho nos vídeos (que são vermelhos): vermelho fica como veio; branco tira a cor;
     as outras entram por uma camada de cor por cima (mistura "color": troca o tom e mantém o claro e o escuro).
     Antes o tom era girado (hue-rotate), o que deixava o vídeo marrom e embaçado. */
  function filtroCor(cor) {
    if (cor && cor.id === 'branco') return 'grayscale(1) brightness(1.08)';
    return '';
  }
  const tintaCor = cor => (cor && cor.id !== 'vermelho' && cor.id !== 'branco' ? `hsl(${cor.h},${Math.min(100, cor.s + 10)}%,52%)` : '');

  /* caixa: elemento onde o vídeo entra (no site, fixo atrás de tudo). opcoes: { id, cor, intensidade, velocidade, base, mini, telaCheia, veu } */
  function criaVideo(caixa, opcoes = {}) {
    const doc = raiz.document;
    const mini = !!opcoes.mini, cheia = !!opcoes.telaCheia;
    const pasta = (opcoes.base || '') + (mini ? 'fundos/mini/' : 'fundos/');
    const so_capa = reduzido() || (!mini && economia());
    const s = { v: null, visivel: !mini, tocando: false, cor: CORES[0], intensidade: 1, velocidade: 1 };
    Object.assign(caixa.style, cheia
      ? { position: 'fixed', left: '0', top: '0', width: '100%', height: '100lvh', zIndex: '-1', pointerEvents: 'none', overflow: 'hidden', background: '#050507', isolation: 'isolate' }
      : { position: 'absolute', inset: '0', overflow: 'hidden', background: '#050507', isolation: 'isolate' });
    const capa = doc.createElement('div');
    const video = doc.createElement('video');
    const camada = { position: 'absolute', inset: '0', width: '100%', height: '100%' };
    Object.assign(capa.style, camada, { backgroundSize: 'cover', backgroundPosition: 'center' });
    Object.assign(video.style, camada, { objectFit: 'cover', display: 'block', opacity: '0', transition: 'opacity .6s' });
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
    ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture', 'disableremoteplayback'].forEach(a => video.setAttribute(a, ''));
    video.setAttribute('aria-hidden', 'true');
    video.setAttribute('tabindex', '-1');
    video.preload = mini ? 'none' : 'auto';
    const tinta = doc.createElement('div');
    Object.assign(tinta.style, camada, { mixBlendMode: 'color', opacity: '0' });
    caixa.replaceChildren(capa, video, tinta);
    if (cheia || opcoes.veu) {
      const veu = doc.createElement('div');
      const k = clamp(Number(opcoes.veu ?? 0.18), 0, 0.8);
      Object.assign(veu.style, camada, { background: `linear-gradient(180deg,rgba(5,5,7,${k + 0.12}) 0%,rgba(5,5,7,${k}) 35%,rgba(5,5,7,${k + 0.1}) 100%)` });
      caixa.append(veu);
    }
    function tenta() {
      if (!s.v || so_capa || !s.visivel || doc.hidden) return;
      const p = video.play();
      if (p && p.catch) p.catch(() => { /* o aparelho não deixou tocar sozinho: fica a capa */ });
    }
    function aplica(op) {
      if ('cor' in op) s.cor = corPorId[op.cor] || CORES[0];
      if ('intensidade' in op) s.intensidade = clamp(Number(op.intensidade) || 1, 0.3, 1.6);
      if ('velocidade' in op) s.velocidade = clamp(Number(op.velocidade) || 1, 0.2, 2);
      /* cor: gira o tom do vídeo; intensidade: acima de 100% clareia, abaixo deixa o vídeo mais apagado sobre o preto */
      const brilho = s.intensidade > 1 ? ` brightness(${(1 + (s.intensidade - 1) * 0.5).toFixed(2)})` : '';
      capa.style.filter = video.style.filter = (filtroCor(s.cor) + brilho).trim();
      const tc = tintaCor(s.cor);
      tinta.style.background = tc || 'transparent';
      tinta.style.opacity = tc ? '1' : '0';
      s.alvo = String(clamp(0.38 + s.intensidade * 0.62, 0.45, 1));
      capa.style.opacity = s.alvo;
      if (s.tocando) video.style.opacity = s.alvo;
      const muda = 'id' in op && videoPorId[op.id] && (!s.v || s.v.id !== op.id);
      if (muda) {
        s.v = videoPorId[op.id];
        s.tocando = false;
        video.style.opacity = '0';
        capa.style.backgroundImage = `url("${pasta}${s.v.arq}.webp")`;
        if (!so_capa) { video.src = pasta + s.v.arq + '.mp4'; video.load(); }
      }
      try { video.defaultPlaybackRate = video.playbackRate = clamp(s.velocidade, 0.25, 2); } catch (e) { /* sem ajuste de velocidade */ }
      if (muda) tenta();
    }
    /* o vídeo só aparece (por cima da capa) quando já está tocando: nada de tela preta piscando */
    video.addEventListener('playing', () => { s.tocando = true; video.style.opacity = s.alvo || '1'; });
    /* alguns navegadores voltam a velocidade ao normal quando o vídeo recomeça */
    video.addEventListener('loadedmetadata', () => { try { video.playbackRate = clamp(s.velocidade, 0.25, 2); } catch (e) { /* idem */ } });
    const aoVoltar = () => { if (doc.hidden) video.pause(); else tenta(); };
    doc.addEventListener('visibilitychange', aoVoltar);
    /* aparelhos que só deixam tocar depois de um toque (economia de bateria do iPhone): tenta no primeiro toque */
    const aoTocar = () => { if (video.paused) tenta(); };
    if (cheia) { doc.addEventListener('touchstart', aoTocar, { passive: true, once: true }); doc.addEventListener('click', aoTocar, { once: true }); }
    aplica({ id: opcoes.id, cor: opcoes.cor || 'vermelho', intensidade: opcoes.intensidade ?? 1, velocidade: opcoes.velocidade ?? 1 });

    return {
      estado: s,
      video,
      muda(op) { aplica(op || {}); },
      visivel(v) {
        s.visivel = !!v;
        if (v) { if (video.preload !== 'auto') video.preload = 'auto'; tenta(); }
        else video.pause();
      },
      para() {
        video.pause(); video.removeAttribute('src'); try { video.load(); } catch (e) { /* já parado */ }
        doc.removeEventListener('visibilitychange', aoVoltar);
        doc.removeEventListener('touchstart', aoTocar); doc.removeEventListener('click', aoTocar);
      }
    };
  }

  const Fundos = { lista: LISTA, cores: CORES, valido: id => (existe(id) ? id : 'original'), corValida, porId, corPorId, cria, videos: VIDEOS, videoPorId, existe, ehVideo, criaVideo, filtroCor, hd: HD, hdPorId, ehHD, carregaHD };
  if (typeof module !== 'undefined' && module.exports) module.exports = Fundos;
  if (raiz && raiz.document) raiz.Fundos = Fundos;
})(typeof window !== 'undefined' ? window : globalThis);
