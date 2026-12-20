/* Botón de la rosa: un detalle para Kamila.
   Pixel art definido (contorno oscuro por pieza, 3 tonos de sombra) dibujado por código
   en un lienzo pequeño que se agranda sin suavizar.
   ~10 s: él entra con el ramo escondido, se lo entrega, se sonroja y aparece "TE AMO";
   luego se queda ahí (respira, parpadea, salen corazones) y los pétalos siguen cayendo. */
'use strict';

/* ---------- colores ---------- */
const hx = s => { const n = parseInt(s.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
const mezclar = (a, b, k) => {
  const r = (a & 255) + ((b & 255) - (a & 255)) * k, g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k, bl = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
  return ((255 << 24) | (Math.round(bl) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
};
const C = {};
Object.entries({
  linea: '#1C100B', fondo1: '#FFD3E0', fondo2: '#FFF2F6', piso: '#F7C4D3', pisoL: '#FBD9E3', pisoS: '#EFAFC3', sombra: '#E39AB1',
  piel: '#9A6142', pielS: '#7A4A30', pielSS: '#633A25', pielL: '#B57A57',
  pelo: '#2A1810', peloM: '#3E2618', peloL: '#5C3A26',
  marco: '#E3EEF4', marcoS: '#93A9B6', blanco: '#FFFFFF', iris: '#6B3C1B', pupila: '#24120A', parpado: '#2A1608',
  boca: '#4A1C12', lengua: '#E36F7E', diente: '#FFF8F0', rubor: '#EE6F86',
  camisa: '#3A5A94', camisaS: '#2B4473', camisaL: '#5577B5', boton: '#E9EEF8', cinturon: '#3B2618', hebilla: '#D9B45A',
  pantalon: '#2A2E3C', pantalonS: '#1E2130', pantalonL: '#3A3F52', zapato: '#F4F4F4', zapatoS: '#C9CED6', suela: '#8E959E',
  papel: '#F7A8C4', papelS: '#E27FA4', papelSS: '#C9628A', papelL: '#FCD3E2',
  cinta: '#D33A73', cintaS: '#A82657', rosa: '#CC1230', rosaS: '#8C0B22', rosaSS: '#650718', rosaL: '#F0425C',
  hoja: '#3F9450', hojaS: '#2B6B38', hojaL: '#63B56F',
  letra: '#FF2D63', letraL: '#FF8FB0', letraLinea: '#2A0410',
  p1: '#CC1230', p2: '#E23A57', p3: '#F27A92', pS: '#8C0B22', pL: '#FFB3C2',
}).forEach(([k, v]) => { C[k] = hx(v); });

const LETRAS = {
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  M: ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
};
const CORAZON = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
// pétalos: m = color, d = sombra, l = brillo (4 posiciones de giro)
const PETALO = [['.mm.', 'mlmd', '.dd.'], ['.m.', 'mlm', 'mmd', '.d.'], ['mmdd'], ['..m', 'mlm', 'md.']];

let rosaFrame = 0;

function vRosa(app) {
  app.innerHTML = `<div class="rosa-pantalla">
    <canvas id="rosaLienzo" aria-label="Un muchacho le entrega un ramo de rosas a Kamila. Dice: te amo."></canvas>
    <button class="redondo rosa-volver" id="rVolver" aria-label="Volver">${I.atras}</button>
    <button class="rosa-otra" id="rOtra" aria-label="Ver otra vez" hidden>Ver otra vez</button>
  </div>`;
  $('#rVolver').onclick = () => history.back();
  const lienzo = $('#rosaLienzo');
  const W = 140;
  const H = Math.max(230, Math.min(320, Math.round(W * innerHeight / innerWidth)));
  const bajo = document.createElement('canvas'); bajo.width = W; bajo.height = H;
  const cb = bajo.getContext('2d');
  const img = cb.createImageData(W, H), F = new Uint32Array(img.data.buffer);
  const dpr = Math.min(3, devicePixelRatio || 1);
  lienzo.width = Math.round(innerWidth * dpr); lienzo.height = Math.round(innerHeight * dpr);
  const sal = lienzo.getContext('2d');
  const piso = Math.round(H * 0.72);

  /* ---------- capa de dibujo con contorno ---------- */
  const L = new Uint32Array(W * H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  const P = (x, y, c) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    L[y * W + x] = c;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
  const elipse = (cx, cy, rx, ry, c) => {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) P(x, y, c);
    }
  };
  const poli = (pts, c) => {
    let a = W, b = H, d = -1, e = -1;
    pts.forEach(([x, y]) => { a = Math.min(a, x); d = Math.max(d, x); b = Math.min(b, y); e = Math.max(e, y); });
    for (let y = Math.floor(b); y <= Math.ceil(e); y++) for (let x = Math.floor(a); x <= Math.ceil(d); x++) {
      const px = x + 0.5, py = y + 0.5; let dentro = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro) P(x, y, c);
    }
  };
  const linea = (ax, ay, bx, by, c) => {
    ax = Math.round(ax); ay = Math.round(ay); bx = Math.round(bx); by = Math.round(by);
    const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
    let err = dx + dy;
    for (;;) { P(ax, ay, c); if (ax === bx && ay === by) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; ax += sx; } if (e2 <= dx) { err += dx; ay += sy; } }
  };
  // recolorear lo ya pintado de la capa (sombras, brillos, lentes)
  const recolor = (fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * W + x; if (L[i]) { const n = fn(x, y, L[i]); if (n) L[i] = n; } } };
  const patron = (filas, x, y, mapa, e = 1) => filas.forEach((f, j) => { for (let i = 0; i < f.length; i++) { const c = mapa[f[i]]; if (c) rect(x + i * e, y + j * e, e, e, c); } });
  // pasar la capa al cuadro con su contorno y limpiarla
  function pegar(contorno = C.linea) {
    if (x1 < 0) return;
    const a = Math.max(0, x0 - 1), b = Math.max(0, y0 - 1), d = Math.min(W - 1, x1 + 1), e = Math.min(H - 1, y1 + 1);
    for (let y = b; y <= e; y++) for (let x = a; x <= d; x++) {
      const i = y * W + x;
      if (L[i]) F[i] = L[i];
      else if (contorno && ((x > 0 && L[i - 1]) || (x < W - 1 && L[i + 1]) || (y > 0 && L[i - W]) || (y < H - 1 && L[i + W]))) F[i] = contorno;
    }
    for (let y = b; y <= e; y++) L.fill(0, y * W + a, y * W + d + 1);
    x0 = W; y0 = H; x1 = -1; y1 = -1;
  }

  /* ---------- escenario: noche de estrellas en un parque, con Bogotá al fondo ---------- */
  let semilla = 20261220;
  const rnd = () => { semilla = (semilla + 0x6D2B79F5) | 0; let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const N = {};
  Object.entries({
    cielo0: '#120A2B', cielo1: '#22134A', cielo2: '#3B1F63', cielo3: '#5E2C72', cielo4: '#8A3C78',
    via: '#6E5AA8', estrella: '#FFFFFF', estrellaA: '#FFE7A8', estrellaR: '#FFC4DF', estrellaB: '#C2D6FF',
    luna: '#FFF4D8', lunaS: '#EBD7A8', lunaC: '#DCC593', lunaL: '#FFFDF2', lunaLinea: '#3B2457', halo: '#9C7CC4',
    nube: '#4E3577', nubeL: '#6C4F95', nubeS: '#3C285F',
    cerro1: '#2C1A49', cerro1L: '#3D2862', cerro2: '#21133A', iglesia: '#EDE6F5', iglesiaS: '#B9AFCB',
    edif1: '#25163F', edif2: '#2D1C4B', edif3: '#1E1236', edifLinea: '#120A22', ventana: '#FFD27A', ventanaR: '#FFB0CF', ventanaO: '#3A2A57', rojo: '#FF3B4E',
    seto: '#1C3A31', setoM: '#25493D', setoL: '#33604E', arbol: '#1F4435', arbolM: '#2A5944', arbolL: '#3B7458', flor: '#F59AC2', florB: '#FFE3EE',
    tronco: '#4A2E2C', troncoS: '#36201F', troncoL: '#5E3D38',
    poste: '#2B2438', posteL: '#4A3F5E', farol: '#FFE6A6', luz: '#FFB86B',
    madera: '#6E4A3A', maderaS: '#523428', maderaL: '#8C6450', hierro: '#2A2234',
    pasto: '#1E3A2F', pasto2: '#24453A', hierba: '#38654E', hierbaL: '#4C8463',
    piedra: '#5E5472', piedra2: '#6A6082', piedraL: '#857BA0', junta: '#3A3149',
    luciernaga: '#F4FF9E', luciernagaS: '#B8D65A', sombraPiso: '#152A21',
  }).forEach(([k, v]) => { N[k] = hx(v); });
  const brillo = (x, y, r, col, fuerza) => {                 // luz en anillos tramados (estilo pixel)
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j) / r; if (d > 1) continue;
      const xx = Math.round(x + i), yy = Math.round(y + j); if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const nivel = Math.ceil((1 - d) * 3) / 3, tr = (xx + yy) % 2 === 0 && d > 0.66;
      if (tr) continue;
      const k = yy * W + xx; F[k] = mezclar(F[k], col, fuerza * nivel);
    }
  };
  const SetF = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) F[y * W + x] = c; };
  const p = piso;
  const CIELO = new Uint32Array(W * H);
  // cielo en franjas con tramado
  const tonos = [N.cielo0, N.cielo1, N.cielo2, N.cielo3, N.cielo4];
  for (let y = 0; y < H; y++) {
    const k = Math.min(0.999, y / (p - 20)) * (tonos.length - 1), b = Math.floor(k), r = k - b;
    for (let x = 0; x < W; x++) {
      const sube = r > 0.5 && ((x + y) % 2 === 0 || r > 0.8) ? 1 : 0;
      const sub = Math.floor(r * 3) / 3;
      CIELO[y * W + x] = mezclar(tonos[Math.min(tonos.length - 1, b)], tonos[Math.min(tonos.length - 1, b + 1)], sube ? Math.min(1, sub + 0.34) : sub);
    }
  }
  F.set(CIELO);
  // vía láctea: franja diagonal de polvo de estrellas
  for (let i = 0; i < 520; i++) {
    const u = rnd(), v = (rnd() + rnd() + rnd() - 1.5) * 16;
    const x = u * W, y = 10 + u * (p - 90) + v;
    if (y < 0 || y > p - 60) continue;
    const k = Math.round(y) * W + Math.round(x); F[k] = mezclar(F[k], N.via, 0.25 + rnd() * 0.35);
  }
  // estrellas
  const titilan = [];
  const colsE = [N.estrella, N.estrellaA, N.estrellaR, N.estrellaB];
  for (let i = 0; i < 150; i++) {
    const x = Math.round(rnd() * W), y = Math.round(rnd() * (p - 62)), col = colsE[(rnd() * 4) | 0];
    SetF(x, y, mezclar(CIELO[y * W + x] || N.cielo0, col, 0.45 + rnd() * 0.55));
    if (i % 4 === 0) titilan.push({ x, y, col, f: rnd() * 6.28, v: 1.5 + rnd() * 2.5, grande: false });
  }
  for (let i = 0; i < 16; i++) {                         // estrellas grandes en cruz
    const x = 4 + Math.round(rnd() * (W - 8)), y = 4 + Math.round(rnd() * (p - 80)), col = colsE[(rnd() * 4) | 0];
    SetF(x, y, col); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => SetF(x + a, y + b, mezclar(F[(y + b) * W + x + a], col, 0.5)));
    titilan.push({ x, y, col, f: rnd() * 6.28, v: 1 + rnd() * 2, grande: true });
  }
  // luna llena con halo y cráteres
  const mx = W - 32, my = 34;
  brillo(mx, my, 30, N.halo, 0.32); brillo(mx, my, 21, N.halo, 0.3);
  elipse(mx, my, 14, 14, N.luna);
  recolor((x, y) => {
    const dx = x + 0.5 - mx, dy = y + 0.5 - my, d = Math.hypot(dx, dy);
    if (d > 11.5 && dx + dy > 4) return N.lunaS;
    if (d > 10 && dx + dy < -9) return N.lunaL;
    for (const [cx2, cy2, r2] of [[-5, -3, 3.2], [4, 3, 2.4], [-2, 6, 2], [5, -6, 1.6], [-7, 4, 1.3], [1, -1, 1.4]]) {
      const ux = dx - cx2, uy = dy - cy2, dd = Math.hypot(ux, uy);
      if (dd <= r2) return ux + uy < -0.6 ? N.lunaS : N.lunaC;
      if (dd <= r2 + 0.9 && ux + uy > 0.8) return N.lunaL;
    }
    return 0;
  });
  pegar(N.lunaLinea);
  // nubes de noche (una le pasa por debajo a la luna)
  [[mx - 8, my + 15, 22], [26, 54, 18], [W / 2 + 4, 26, 12]].forEach(([nx, ny, an]) => {
    for (let i = 0; i < 5; i++) elipse(nx - an / 2 + i * an / 4, ny - (i % 2 ? 2 : 0) - (i === 2 ? 2 : 0), an / 4 + 2, 3.2 + (i === 2 ? 1.5 : 0), N.nube);
    recolor((x, y) => (y < ny - 3 ? N.nubeL : y > ny + 1 ? N.nubeS : 0));
    pegar(0);
  });
  // cerros orientales con Monserrate
  const crestaLejos = x => p - 74 + Math.sin(x * 0.045 + 1) * 7 + Math.sin(x * 0.11) * 3 - Math.max(0, 10 - Math.abs(x - 96) * 0.9);
  for (let x = 0; x < W; x++) {
    const top = Math.round(crestaLejos(x));
    for (let y = top; y < p - 30; y++) SetF(x, y, y === top ? N.cerro1L : N.cerro1);
    if ((x * 13) % 7 === 0) SetF(x, top + 3 + (x % 5), N.cerro1L);
  }
  const cima = Math.round(crestaLejos(96)), ig = 96;
  brillo(ig, cima - 3, 7, N.ventana, 0.28);
  rect(ig - 3, cima - 5, 7, 4, N.iglesia); rect(ig - 1, cima - 9, 3, 4, N.iglesia); P(ig, cima - 10, N.iglesia); P(ig, cima - 12, N.iglesia); P(ig - 1, cima - 11, N.iglesia); P(ig + 1, cima - 11, N.iglesia);
  rect(ig + 3, cima - 5, 1, 4, N.iglesiaS); P(ig - 2, cima - 4, N.ventana); P(ig + 1, cima - 4, N.ventana); P(ig, cima - 7, N.ventana);
  pegar(N.edifLinea);
  for (let x = 0; x < W; x++) {                              // cerro más cerca
    const top = Math.round(p - 56 + Math.sin(x * 0.07 + 3) * 4 + Math.sin(x * 0.19) * 2);
    for (let y = top; y < p - 25; y++) SetF(x, y, N.cerro2);
  }
  // ciudad con ventanas
  const ventanas = [];
  let antena = null;
  for (let x = -2; x < W;) {
    const an = 7 + Math.round(rnd() * 9), alto = 12 + Math.round(rnd() * 24) + (Math.abs(x - W / 2) < 20 ? -6 : 0);
    const top = p - 20 - alto, col = [N.edif1, N.edif2, N.edif3][(rnd() * 3) | 0];
    rect(x, top, an, p - 8 - top, col);
    const techo = rnd();
    if (techo < 0.25) poli([[x, top], [x + an / 2, top - 4], [x + an, top]], col);
    else if (techo < 0.4) { rect(x + 2, top - 3, an - 4, 3, col); }
    else if (techo < 0.5 && !antena) { rect(x + an / 2, top - 8, 1, 8, col); antena = [Math.round(x + an / 2), top - 9]; }
    for (let wy = top + 3; wy < p - 12; wy += 4) for (let wx = x + 2; wx < x + an - 2; wx += 3) {
      const prendida = rnd() < 0.42, rosada = rnd() < 0.15;
      rect(wx, wy, 1, 2, prendida ? (rosada ? N.ventanaR : N.ventana) : N.ventanaO);
      if (rnd() < 0.18) ventanas.push({ x: wx, y: wy, on: prendida, col: rosada ? N.ventanaR : N.ventana, t: 2 + rnd() * 10 });
    }
    pegar(N.edifLinea);
    x += an + (rnd() < 0.3 ? 1 : 0);
  }
  // seto con florecitas y baranda del parque
  for (let x = -4; x < W + 4; x += 6) elipse(x, p - 9 + (x % 12 ? 0 : -1), 5, 5, N.seto);
  rect(-1, p - 8, W + 2, 9, N.seto);
  recolor((x, y) => {
    const r = (x * 31 + y * 17) % 23;
    if (r === 0) return N.flor; if (r === 5) return N.florB;
    if (y < p - 10 && (x + y) % 3 === 0) return N.setoL;
    if ((x * 7 + y * 3) % 5 === 0) return N.setoM;
    return 0;
  });
  pegar(N.edifLinea);
  // árboles con flores a los lados
  [[9, 1], [W - 8, -1]].forEach(([tx, l]) => {
    rect(tx - 3, p - 62, 7, 62, N.tronco); rect(tx + (l > 0 ? 2 : -3), p - 62, 2, 62, N.troncoS); rect(tx + (l > 0 ? -3 : 2), p - 62, 1, 62, N.troncoL);
    poli([[tx - 3, p - 40], [tx + 10 * l, p - 56], [tx + 12 * l, p - 54], [tx + 1, p - 34]], N.tronco);
    for (let y = p - 58; y < p; y += 9) P(tx + (y % 2), y, N.troncoS);
    pegar();
    const copa = [[0, -82, 15], [12 * l, -72, 12], [-6 * l, -68, 12], [6 * l, -92, 10], [18 * l, -84, 9], [-2 * l, -100, 8]];
    copa.forEach(([dx, dy, r]) => elipse(tx + dx, p + dy, r, r * 0.85, N.arbol));
    recolor((x, y) => {
      for (const [dx, dy, r] of copa) {
        const ux = x + 0.5 - (tx + dx), uy = y + 0.5 - (p + dy), d = Math.hypot(ux, uy * 1.15);
        if (d <= r) {
          const h = (x * 13 + y * 7) % 19;
          if (h === 0 && (x + y) % 2) return N.flor;
          if (d > r - 2 && ux - uy * 0.6 > r * 0.2) return N.arbolL;      // luz de la luna
          if (d < r * 0.5 && (x + y) % 4 === 0) return N.arbolM;
          if (uy > r * 0.4) return N.seto;
          return 0;
        }
      }
      return 0;
    });
    pegar();
  });
  // faroles con luz cálida
  const faroles = [27, W - 27];
  faroles.forEach(fx => { brillo(fx, p - 60, 24, N.luz, 0.33); brillo(fx, p - 60, 10, N.farol, 0.35); });
  faroles.forEach(fx => {
    rect(fx - 1, p - 58, 2, 58, N.poste); rect(fx - 1, p - 58, 1, 58, N.posteL);
    rect(fx - 3, p - 4, 6, 4, N.poste); rect(fx - 2, p - 20, 4, 2, N.poste);
    poli([[fx - 4, p - 58], [fx + 4, p - 58], [fx + 3, p - 66], [fx - 3, p - 66]], N.farol);
    rect(fx - 4, p - 68, 9, 2, N.poste); P(fx, p - 70, N.poste); rect(fx - 4, p - 58, 9, 2, N.poste);
    rect(fx - 2, p - 65, 1, 6, N.estrella);
    pegar();
  });
  // banca de madera
  const bx0 = W - 58;
  rect(bx0, p - 14, 22, 2, N.madera); rect(bx0, p - 11, 22, 2, N.madera);
  rect(bx0 - 1, p - 7, 24, 3, N.maderaL); rect(bx0 - 1, p - 5, 24, 1, N.maderaS);
  rect(bx0 + 1, p - 15, 2, 15, N.hierro); rect(bx0 + 19, p - 15, 2, 15, N.hierro);
  pegar();
  // piso: pasto con flores y camino de piedra hacia él
  for (let y = p; y < H; y++) for (let x = 0; x < W; x++) {
    const ancho = 18 + (y - p) * 0.9, enCamino = Math.abs(x - W / 2) < ancho;
    let c;
    if (enCamino) {
      const fila = Math.floor((y - p) / 6), off = fila % 2 ? 5 : 0, col = Math.floor((x + off) / 10);
      const junta = (y - p) % 6 === 0 || (x + off) % 10 === 0;
      c = junta ? N.junta : ((fila + col) % 3 === 0 ? N.piedra2 : N.piedra);
      if (!junta && (y - p) % 6 === 1) c = N.piedraL;
      if (Math.abs(Math.abs(x - W / 2) - ancho) < 1) c = N.junta;
    } else {
      c = (x * 5 + y * 3) % 7 === 0 ? N.pasto2 : N.pasto;
      const h = (x * 37 + y * 11) % 41;
      if (h < 3) c = N.hierba; else if (h === 7) c = N.hierbaL;
    }
    F[y * W + x] = c;
  }
  for (let i = 0; i < 26; i++) {                               // florecitas en el pasto
    let x = Math.round(rnd() * W), y = p + 3 + Math.round(rnd() * (H - p - 6));
    if (Math.abs(x - W / 2) < 20 + (y - p) * 0.9 + 3) x = x < W / 2 ? Math.round(rnd() * 14) : W - 1 - Math.round(rnd() * 14);
    const col = [N.flor, N.florB, N.ventana, N.ventanaR][(rnd() * 4) | 0];
    P(x, y, col); P(x - 1, y, col); P(x + 1, y, col); P(x, y - 1, col); P(x, y + 1, N.hierbaL); P(x, y, N.ventana);
    pegar(N.pasto2);
  }
  for (let x = 0; x < W; x += 2) { const h = 2 + ((x * 7) % 3); for (let j = 0; j < h; j++) SetF(x, p - j + 1, N.hierba); }   // hierba contra el seto
  faroles.forEach(fx => brillo(fx, p + 6, 18, N.luz, 0.22));   // charco de luz del farol
  const FONDO = new Uint32Array(F);
  const esCielo = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) esCielo[i] = (FONDO[i] === CIELO[i] || i < (p - 62) * W) && i < (p - 30) * W ? 1 : 0;

  // lo que se mueve en el escenario
  const luciernagas = Array.from({ length: 14 }, () => ({ x: rnd() * W, y: p - 40 + rnd() * 60, f: rnd() * 6.28, v: 0.5 + rnd(), a: 6 + rnd() * 10 }));
  let fugaz = null, sigFugaz = 2.5;
  function animarEscenario(t, dt) {
    for (const s of titilan) {
      const b = Math.sin(t * s.v + s.f);
      const k = s.y * W + s.x;
      if (b > 0.55) { F[k] = s.col; if (s.grande) [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(([a, c2]) => { const kk = (s.y + c2) * W + s.x + a; if (esCielo[kk]) F[kk] = mezclar(F[kk], s.col, 0.55); }); }
      else if (b < -0.6 && !s.grande) F[k] = FONDO[k - 1];
    }
    for (const v of ventanas) {
      v.t -= dt;
      if (v.t <= 0) { v.on = !v.on; v.t = 3 + Math.random() * 9; }
      const c = v.on ? v.col : N.ventanaO; F[v.y * W + v.x] = c; F[(v.y + 1) * W + v.x] = c;
    }
    if (antena && Math.sin(t * 3) > 0.2) { SetF(antena[0], antena[1], N.rojo); }
    if (!fugaz && t > sigFugaz) fugaz = { x: 10 + Math.random() * (W - 40), y: 4 + Math.random() * 30, t: 0 };
    if (fugaz) {
      fugaz.t += dt;
      const hx2 = fugaz.x + fugaz.t * 90, hy2 = fugaz.y + fugaz.t * 40;
      for (let i = 0; i < 12; i++) { const xx = Math.round(hx2 - i * 2.2), yy = Math.round(hy2 - i); const k = yy * W + xx; if (xx >= 0 && yy >= 0 && xx < W && yy < H && esCielo[k]) F[k] = mezclar(F[k], N.estrella, 1 - i / 12); }
      if (fugaz.t > 0.7) { fugaz = null; sigFugaz = t + 5 + Math.random() * 6; }
    }
    for (const l of luciernagas) {
      l.f += dt * l.v;
      const x = Math.round(l.x + Math.sin(l.f) * l.a), y = Math.round(l.y + Math.cos(l.f * 1.3) * 5), on = Math.sin(l.f * 3) > -0.2;
      if (!on) continue;
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
      F[y * W + x] = N.luciernaga;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const k = (y + b) * W + x + a; F[k] = mezclar(F[k], N.luciernagaS, 0.6); });
    }
  }

  /* ---------- pétalos (siempre cayendo) ---------- */
  const COLS = [C.p1, C.p2, C.p3, C.p1];
  const petalos = [];
  const nuevoPetalo = arriba => ({
    x: Math.random() * (W + 30) - 15, y: arriba ? -6 - Math.random() * 30 : Math.random() * H,
    v: 10 + Math.random() * 14, a: 3 + Math.random() * 9, f: Math.random() * 6.28, g: 1 + Math.random() * 1.8,
    c: COLS[(Math.random() * COLS.length) | 0], delante: Math.random() < 0.28,
  });
  for (let i = 0; i < 46; i++) petalos.push(nuevoPetalo(false));
  function pintarPetalos(dt, delante) {
    for (const p of petalos) {
      if (p.delante !== delante) continue;
      p.y += p.v * dt; p.f += p.g * dt;
      const g = Math.sin(p.f * 1.6), fr = g > 0.5 ? 0 : g > 0 ? 1 : g > -0.5 ? 3 : 2;
      const x = Math.round(p.x + Math.sin(p.f) * p.a), y = Math.round(p.y);
      PETALO[fr].forEach((f, j) => { for (let i = 0; i < f.length; i++) {
        const ch = f[i]; if (ch === '.') continue;
        const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        F[yy * W + xx] = ch === 'm' ? p.c : ch === 'd' ? C.pS : C.pL;
      } });
      if (p.y > H + 4) Object.assign(p, nuevoPetalo(true));
    }
  }

  /* ---------- el ramo ---------- */
  function ramo(bx, by, s) {
    // papel de atrás (con puntas)
    poli([[bx - 17 * s, by - 9 * s], [bx - 8 * s, by - 4 * s], [bx - 2 * s, by - 13 * s], [bx + 5 * s, by - 5 * s], [bx + 17 * s, by - 10 * s], [bx + 4 * s, by + 27 * s], [bx - 4 * s, by + 27 * s]], C.papelS);
    poli([[bx - 14 * s, by - 6 * s], [bx - 8 * s, by - 3 * s], [bx - 2 * s, by - 10 * s], [bx + 4 * s, by - 3 * s], [bx + 14 * s, by - 7 * s], [bx + 3 * s, by + 20 * s], [bx - 3 * s, by + 20 * s]], C.papelSS);
    pegar();
    // hojas
    [[-15, -2, -1], [15, -3, 1], [-10, -13, -1], [10, -14, 1], [0, -19, 0]].forEach(([dx, dy, l]) => {
      const x = bx + dx * s, y = by + dy * s;
      poli([[x - 4 * s, y], [x, y - 3 * s], [x + 4 * s, y], [x, y + 3 * s]].map(([a, b]) => [a + l * 2 * s, b]), C.hoja);
      linea(x - 3 * s + l * 2 * s, y, x + 3 * s + l * 2 * s, y, C.hojaS); P(x + l * 2 * s - s, y - s, C.hojaL);
    });
    pegar();
    // rosas (cada una con su espiral)
    const r = 5 * s;
    [[-11, -9], [11, -9], [0, -14], [-6, -4], [6, -4], [-9, 1], [9, 1], [0, 1], [0, -7]].forEach(([dx, dy]) => {
      const cx = bx + dx * s, cy = by + dy * s;
      elipse(cx, cy, r, r * 0.92, C.rosa);
      recolor((x, y, c) => {
        if (c !== C.rosa) return 0;
        const ux = x + 0.5 - cx, uy = y + 0.5 - cy, d = Math.hypot(ux, uy) / r, ang = Math.atan2(uy, ux);
        if (d > 1.02) return 0;
        const R = d * r, g = ((ang * 180 / Math.PI) + 360) % 360;
        if (R < 0.9) return C.rosaSS;                                              // centro
        if (Math.abs(R - r * 0.34) < 0.6 && (g > 140 || g < 20)) return C.rosaSS;   // espiral de adentro
        if (Math.abs(R - r * 0.66) < 0.6 && g > 330 - 360 + 360 * 0 && (g < 200 || g > 330)) return C.rosaS;   // pétalo de afuera
        if (d > 0.8 && ux + uy > 1) return C.rosaS;                               // sombra abajo-derecha
        if (d > 0.6 && ux + uy < -2) return C.rosaL;                              // brillo arriba-izquierda
        if (Math.abs(R - r * 0.5) < 0.5 && g > 200 && g < 280) return C.rosaL;
        return 0;
      });
      pegar(C.rosaSS);
    });
    // papel de adelante
    poli([[bx - 14 * s, by + 1 * s], [bx - 3 * s, by + 5 * s], [bx + 14 * s, by + 1 * s], [bx + 3.5 * s, by + 29 * s], [bx - 3.5 * s, by + 29 * s]], C.papel);
    recolor((x, y, c) => {
      if (c !== C.papel) return 0;
      const k = (x + 0.5 - bx) / s, v = (y - by) / s;
      if (k > 5 - v * 0.12) return C.papelS;                             // lado en sombra
      if (k < -9 + v * 0.3) return C.papelL;                             // lado con luz
      if (Math.abs(k + 1 - v * 0.05) < 0.7) return C.papelS;             // pliegue
      return 0;
    });
    pegar();
    // cinta con moño
    const cy = by + 17 * s;
    poli([[bx - 7 * s, cy], [bx + 7 * s, cy], [bx + 6 * s, cy + 3 * s], [bx - 6 * s, cy + 3 * s]], C.cinta);
    elipse(bx - 5 * s, cy - 1 * s, 4 * s, 2.6 * s, C.cinta); elipse(bx + 5 * s, cy - 1 * s, 4 * s, 2.6 * s, C.cinta);
    poli([[bx - 2 * s, cy + 2 * s], [bx, cy + 2 * s], [bx - 4 * s, cy + 10 * s], [bx - 6 * s, cy + 9 * s]], C.cintaS);
    poli([[bx, cy + 2 * s], [bx + 2 * s, cy + 2 * s], [bx + 6 * s, cy + 9 * s], [bx + 4 * s, cy + 10 * s]], C.cinta);
    elipse(bx, cy + 1 * s, 2 * s, 2 * s, C.cintaS);
    pegar();
  }

  /* ---------- el muchacho (de frente) ---------- */
  function muchacho(cx, e) {
    cx = Math.round(cx);
    const yF = piso + e.salto;                 // pies
    const yH = yF - 62, yS = yH - 44;          // cadera, hombros
    const hy = yS - 19;                        // centro de la cara

    // sombra en el piso
    for (let x = -13; x <= 13; x++) for (let y = -1; y <= 2; y++) if (x * x / 169 + y * y / 4 <= 1) { const xx = cx + x; if (xx >= 0 && xx < W) F[(piso + y) * W + xx] = N.sombraPiso; }

    if (e.ramo === 'atras') ramo(cx + 17, yS + 8, 0.8);

    // piernas
    const lados = [[-1, e.paso === 1 ? 3 : 0], [1, e.paso === -1 ? 3 : 0]];
    lados.forEach(([l, sube]) => {
      const xi = l < 0 ? cx - 13 : cx + 1, xo = l < 0 ? cx - 1 : cx + 13, fondo = yF - 6 - sube;
      poli([[xi, yH], [xo, yH], [l < 0 ? cx - 2 : cx + 11, fondo], [l < 0 ? cx - 11 : cx + 2, fondo]], C.pantalon);
      recolor((x, y, c) => {
        if (c !== C.pantalon || (l < 0 ? x > cx : x < cx)) return 0;
        const rel = l < 0 ? x - (cx - 12) : x - (cx + 2);
        if (rel >= 8) return C.pantalonS;
        if (rel <= 1 && y > yH + 6) return C.pantalonL;
        if (y === yH + 30 && rel > 2 && rel < 7) return C.pantalonS;    // pliegue de rodilla
        return 0;
      });
    });
    pegar();
    // zapatos
    lados.forEach(([l, sube]) => {
      const x = l < 0 ? cx - 13 : cx + 1, y = yF - 6 - sube;
      poli([[x, y], [x + 11, y], [x + 12, y + 3], [x + 12, y + 5], [x - 1, y + 5], [x - 1, y + 3]], C.zapato);
      rect(x - 1, y + 4, 14, 1, C.suela); rect(x + 7, y + 1, 4, 3, C.zapatoS); P(x + 3, y + 1, C.zapatoS); P(x + 5, y + 1, C.zapatoS);
    });
    pegar();

    // cuello
    rect(cx - 4, hy + 10, 9, yS - hy - 7, C.piel);
    recolor((x, y) => (y < hy + 16 ? C.pielS : x > cx + 2 ? C.pielS : 0));
    pegar();

    // camisa
    poli([[cx - 16, yS + 4], [cx - 11, yS], [cx + 11, yS], [cx + 16, yS + 4], [cx + 15, yH + 1], [cx - 15, yH + 1]], C.camisa);
    recolor((x, y) => {
      if (x > cx + 10) return C.camisaS;
      if (x < cx - 13 && y > yS + 6) return C.camisaL;
      if ((x === cx - 7 && y > yS + 14 && y < yS + 30) || (x === cx + 6 && y > yS + 18 && y < yS + 34)) return C.camisaS;   // arrugas
      return 0;
    });
    poli([[cx - 4, yS - 1], [cx + 5, yS - 1], [cx + 0.5, yS + 9]], C.piel);              // escote
    poli([[cx - 9, yS - 1], [cx - 4, yS - 1], [cx, yS + 9], [cx - 6, yS + 5]], C.camisaL);  // cuello de la camisa
    poli([[cx + 5, yS - 1], [cx + 10, yS - 1], [cx + 7, yS + 5], [cx + 1, yS + 9]], C.camisaL);
    linea(cx, yS + 9, cx, yH - 3, C.camisaS);
    for (let y = yS + 13; y < yH - 4; y += 8) P(cx - 1, y, C.boton);
    rect(cx - 15, yH - 3, 31, 4, C.cinturon); rect(cx - 2, yH - 3, 5, 4, C.hebilla); rect(cx - 1, yH - 2, 3, 2, C.cinturon);
    pegar();

    // brazos a los lados (o uno escondiendo el ramo)
    if (e.brazos !== 'adelante') {
      [-1, 1].forEach(l => {
        const vaiv = e.paso ? l * e.paso * 2 : 0;
        if (l > 0 && e.ramo === 'atras') {
          poli([[cx + 11, yS + 2], [cx + 16, yS + 4], [cx + 19, yS + 18], [cx + 14, yS + 19]], C.camisaS);
          pegar();
          return;
        }
        const xa = cx + l * 16, xb = cx + l * 12;
        poli([[xa, yS + 4], [xb, yS + 3], [xb - l + vaiv * 0.3, yH - 6], [xa - l + vaiv, yH - 6]], C.camisa);
        recolor((x, y, c) => (c === C.camisa && (l > 0 ? x >= xa - 1 : x <= xa + 1) ? (l > 0 ? C.camisaS : C.camisaL) : 0));
        rect(Math.min(xa, xb) - (l > 0 ? 0 : 1) + vaiv, yH - 7, 5, 2, C.camisaS);
        pegar();
        const hx2 = cx + l * 14.5 + vaiv;
        elipse(hx2, yH - 1, 2.8, 4, C.piel);
        recolor(x => (x > hx2 ? C.pielS : 0));
        pegar();
      });
    }

    // cabeza
    elipse(cx - 12.5, hy + 1, 2.5, 4, C.piel); elipse(cx + 13.5, hy + 1, 2.5, 4, C.piel);           // orejas
    pegar();
    elipse(cx + 0.5, hy - 2, 12.5, 13, C.piel);
    poli([[cx - 12, hy - 1], [cx + 13, hy - 1], [cx + 11, hy + 8], [cx + 5, hy + 14], [cx - 4, hy + 14], [cx - 10, hy + 8]], C.piel);
    recolor((x, y) => {
      const rel = x - cx;
      if (rel > 8 - (y - hy) * 0.15 && y > hy - 10) return C.pielS;                           // lado en sombra
      if (y >= hy + 12) return C.pielS;                                                        // bajo la mandíbula
      if (rel < -7 && y < hy - 2 && y > hy - 9) return C.pielL;                              // luz en la frente
      return 0;
    });
    // cejas
    const ab = e.mira === 'abajo' ? 1 : 0;
    [[-1, cx - 5], [1, cx + 6]].forEach(([l, x]) => {
      rect(x - 3, hy - 7 + ab, 6, 2, C.pelo);
      P(l < 0 ? x - 4 : x + 3, hy - 6 + ab, C.pelo);
    });
    // ojos
    const oy = hy + ab;
    [[-1, cx - 5], [1, cx + 6]].forEach(([l, x]) => {
      if (e.ojos === 'feliz') {
        [[-2, 1], [-1, 0], [0, -1], [1, 0], [2, 1]].forEach(([dx, dy]) => { P(x + dx, oy + dy, C.parpado); P(x + dx, oy + dy + 1, C.parpado); });
      } else if (e.ojos === 'cerrado') {
        rect(x - 2, oy + 1, 5, 1, C.parpado); P(l < 0 ? x - 3 : x + 3, oy, C.parpado);
      } else {
        rect(x - 2, oy - 1, 5, 4, C.blanco);
        rect(x - 1, oy - 1 + ab, 3, 4 - ab, C.iris);
        rect(x, oy + ab, 1, 2, C.pupila);
        P(x - 1, oy - 1 + ab, C.blanco);
        rect(x - 3, oy - 2 + ab, 7, 1, C.parpado);                                          // párpado de arriba
        P(l < 0 ? x - 3 : x + 3, oy - 1 + ab, C.parpado);                                   // pestaña
        rect(x - 2, oy + 3, 5, 1, C.pielS);
      }
    });
    // nariz
    P(cx + 1, hy + 3, C.pielS); P(cx + 1, hy + 4, C.pielS); P(cx + 2, hy + 5, C.pielS); rect(cx - 1, hy + 6, 3, 1, C.pielSS); P(cx - 1, hy + 4, C.pielL);
    // rubor
    if (e.rubor > 0) {
      const col = mezclar(C.piel, C.rubor, Math.min(1, e.rubor) * 0.85);
      [cx - 7, cx + 8].forEach(x => {
        for (let dy = 0; dy < 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx / 10 + (dy - 1) * (dy - 1) / 1.5 <= 1) P(x + dx, hy + 5 + dy, col);
        if (e.rubor > 0.7) P(x - 1, hy + 5, mezclar(col, C.blanco, 0.35));
      });
    }
    // boca
    const by = hy + 10;
    if (e.boca === 'grande') {
      rect(cx - 4, by, 10, 1, C.boca); P(cx - 5, by - 1, C.boca); P(cx + 6, by - 1, C.boca);
      rect(cx - 3, by + 1, 8, 2, C.boca); rect(cx - 2, by + 3, 6, 1, C.boca);
      rect(cx - 2, by + 1, 6, 1, C.diente); rect(cx - 1, by + 3, 4, 1, C.lengua);
    } else if (e.boca === 'tímida') {
      rect(cx - 1, by + 1, 4, 1, C.boca); P(cx - 2, by, C.pielS);
    } else {
      rect(cx - 3, by + 1, 8, 1, C.boca); P(cx - 4, by, C.boca); P(cx + 5, by, C.boca); rect(cx - 1, by + 2, 4, 1, C.pielS);
    }
    // gafas de marco transparente
    [cx - 5, cx + 6].forEach(x => {
      const a = x - 5, b = oy - 4, w = 11, h = 8;
      for (let i = a; i < a + w; i++) for (let j = b; j < b + h; j++) {
        const borde = i === a || i === a + w - 1 || j === b || j === b + h - 1;
        const esquina = (i === a || i === a + w - 1) && (j === b || j === b + h - 1);
        if (esquina) continue;
        const k = j * W + i;
        if (borde) P(i, j, (j === b || i === a + w - 1) ? C.marcoS : C.marco);
        else if (L[k]) L[k] = mezclar(L[k], C.blanco, 0.16);                                   // lente: un velo claro
      }
      P(a + 2, b + 2, C.blanco); P(a + 3, b + 2, C.blanco); P(a + 2, b + 3, C.blanco);          // brillo
    });
    rect(cx, oy - 2, 2, 1, C.marcoS);                                                         // puente
    rect(cx - 13, oy - 2, 3, 1, C.marco); rect(cx + 12, oy - 2, 3, 1, C.marco);              // patas
    pegar();

    // pelo crespo
    elipse(cx + 0.5, hy - 13, 13.5, 6, C.pelo);
    rect(cx - 13, hy - 11, 2, 7, C.pelo); rect(cx + 13, hy - 11, 2, 7, C.pelo);            // patillas
    const rizos = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.02 + i * 0.096); rizos.push([cx + 0.5 + Math.cos(a) * 13.5, hy - 12 + Math.sin(a) * 6.5, 3.2]); }
    for (let i = 0; i < 6; i++) rizos.push([cx - 9.5 + i * 4, hy - 11 + (i % 2), 3]);    // flequillo
    rizos.push([cx - 13, hy - 6, 2.6], [cx + 14, hy - 6, 2.6], [cx - 5, hy - 17, 3], [cx + 6, hy - 17, 3]);
    rizos.forEach(([x, y, r]) => elipse(x, y, r, r, C.pelo));
    recolor((x, y) => {
      for (let n = rizos.length - 1; n >= 0; n--) {
        const [rx, ry, r] = rizos[n];
        const dx = x + 0.5 - rx, dy = y + 0.5 - ry, d = Math.hypot(dx, dy);
        if (d <= r) {
          if (d > r - 1.2 && dx + dy > 0.5) return C.pelo;                 // borde oscuro del rizo
          if (d < r * 0.55 && dx + dy < -0.5) return C.peloL;              // brillo del rizo
          return C.peloM;
        }
      }
      return 0;
    });
    pegar();

    // brazos que lo sostienen, el ramo encima de los brazos y las manos agarrando el cono
    if (e.ramo === 'adelante') {
      [-1, 1].forEach(l => {
        const xa = cx + l * 16, xb = cx + l * 11.5;
        poli([[xa, yS + 4], [xb, yS + 3], [xb, yS + 20], [xa - l, yS + 21]], C.camisa);
        poli([[xa - l, yS + 18], [xb, yS + 17], [cx + l * 8, yS + 27], [cx + l * 11, yS + 31]], l > 0 ? C.camisaS : C.camisa);
        pegar();
      });
      ramo(cx + e.ramoDx, yS + 19 + e.ramoDy, e.ramoS);
      [-1, 1].forEach(l => {
        const mx = cx + l * 8 + 0.5;
        elipse(mx, yS + 30, 3.2, 3.6, C.piel);
        recolor(x => (x > mx + 1 ? C.pielS : 0));
        rect(Math.round(mx) - (l > 0 ? 3 : 1), yS + 29, 1, 3, C.pielS);
        P(mx - 1, yS + 28, C.pielL);
        pegar();
      });
    }
  }

  /* ---------- corazones que suben ---------- */
  const corazones = [];
  function pintarCorazones(dt) {
    for (let i = corazones.length - 1; i >= 0; i--) {
      const h = corazones[i]; h.t += dt;
      if (h.t > 2.6) { corazones.splice(i, 1); continue; }
      const x = Math.round(h.x + Math.sin(h.t * 3) * 3 + h.d * h.t), y = Math.round(h.y - h.t * 22);
      patron(CORAZON, x, y, { X: h.col }, h.e);
      rect(x + h.e, y + h.e, h.e, h.e, C.blanco);
      pegar(C.letraLinea);
    }
  }

  /* ---------- TE AMO ---------- */
  function texto(t) {
    const e = 3, ancho = (6 * 5 + 3 + 8) * e;
    let x = Math.round((W - ancho) / 2);
    const y = piso + 16;
    [...'TE AMO'].forEach((ch, i) => {
      const k = (t - i * 0.22) / 0.3;
      if (ch !== ' ' && k > 0) {
        const cae = k < 1 ? Math.round((1 - k) * -10) : 0;
        patron(LETRAS[ch], x, y + cae, { X: C.letra }, e);
        recolor((px, py, c) => (c === C.letra && py < y + cae + e ? C.letraL : 0));
        pegar(C.letraLinea);
      }
      x += (ch === ' ' ? 3 : 6) * e;
    });
    if ((t - 6 * 0.22) / 0.3 > 0) {
      const late = t > 2 && Math.sin(t * 5) > 0.3 ? 1 : 0;
      patron(CORAZON, x - late, y + 1 - late, { X: C.rosa }, e);
      rect(x + e - late, y + e + 1 - late, e, e, C.rosaL);
      pegar(C.letraLinea);
    }
  }

  /* ---------- guion ---------- */
  const centro = Math.round(W / 2);
  const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
  let t0 = performance.now(), antes = t0, sigCorazon = 0, sigParpadeo = 9;
  function estado(t) {
    const e = { salto: 0, paso: 0, ramo: 'atras', brazos: 'lado', ojos: 'abierto', mira: 'frente', boca: 'normal', rubor: 0, ramoS: 1, ramoDx: 0, ramoDy: 0, x: centro };
    if (t < 2.6) {                                                    // entra caminando
      e.x = -24 + (centro + 24) * ease(t / 2.6);
      const fase = Math.floor(t * 5) % 4;
      e.paso = [1, 0, -1, 0][fase]; e.salto = fase % 2 ? -1 : 0;
      if (t > 2.3) { e.paso = 0; e.salto = 0; }
    } else if (t < 3.4) {                                             // se detiene, tímido
      e.mira = 'abajo'; e.boca = 'tímida'; e.rubor = 0.35 * ease((t - 2.6) / 0.5);
    } else if (t < 4.6) {                                             // saca el ramo y lo acerca
      const k = ease((t - 3.4) / 1.2);
      e.ramo = k > 0.35 ? 'adelante' : 'atras'; e.brazos = k > 0.35 ? 'adelante' : 'lado';
      e.rubor = 0.35 + 0.25 * k; e.boca = k > 0.6 ? 'normal' : 'tímida'; e.mira = k > 0.5 ? 'frente' : 'abajo';
      e.ramoS = 0.85 + 0.25 * k; e.ramoDx = Math.round((1 - k) * 14); e.ramoDy = Math.round(4 * (1 - k));
    } else {                                                          // feliz y sonrojado
      e.ramo = 'adelante'; e.brazos = 'adelante'; e.ramoS = 1.1;
      e.rubor = 0.6 + 0.4 * ease((t - 4.6) / 0.8); e.boca = 'grande';
      if (t < 7.5) { e.ojos = 'feliz'; if (t > 4.8 && t < 5.8) e.salto = (t - 4.8) % 0.5 < 0.25 ? -3 : 0; }
      else {                                                          // ya quieto: respira y parpadea
        e.boca = Math.sin(t * 0.5) > 0.2 ? 'grande' : 'normal';
        e.salto = Math.sin(t * 2.2) > 0.6 ? -1 : 0;
        if (t > sigParpadeo && t < sigParpadeo + 0.14) e.ojos = 'cerrado';
        if (t >= sigParpadeo + 0.14) sigParpadeo = t + 2.5 + Math.random() * 2.5;
        if (Math.sin(t * 0.7) > 0.93) e.ojos = 'feliz';
      }
    }
    return e;
  }

  function cuadro(ahora) {
    if (!lienzo.isConnected) return;                                 // se salió de la pantalla
    const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
    const t = (ahora - t0) / 1000;
    F.set(FONDO);
    animarEscenario(t, dt);
    pintarPetalos(dt, false);
    const e = estado(t);
    muchacho(e.x, e);
    if (t > 5.2 && t > sigCorazon) {
      const lado = Math.random() < 0.5 ? -1 : 1;
      corazones.push({ x: e.x + lado * (16 + Math.random() * 10) - 4, y: piso - 140, t: 0, d: lado * 4, e: Math.random() < 0.5 ? 1 : 2, col: Math.random() < 0.5 ? C.rosa : C.letraL });
      sigCorazon = t + (t < 8.5 ? 0.4 : 2 + Math.random() * 1.5);
    }
    pintarCorazones(dt);
    if (t > 8) texto(t - 8);
    pintarPetalos(dt, true);
    cb.putImageData(img, 0, 0);
    sal.imageSmoothingEnabled = false;
    const k = Math.max(lienzo.width / W, lienzo.height / H);
    sal.drawImage(bajo, Math.round((lienzo.width - W * k) / 2), Math.round((lienzo.height - H * k) / 2), Math.ceil(W * k), Math.ceil(H * k));
    if (t > 10.5) $('#rOtra').hidden = false;
    rosaFrame = requestAnimationFrame(cuadro);
  }
  $('#rOtra').onclick = () => { t0 = performance.now(); sigCorazon = 0; sigParpadeo = 9; corazones.length = 0; $('#rOtra').hidden = true; };
  cancelAnimationFrame(rosaFrame);
  rosaFrame = requestAnimationFrame(cuadro);
}
