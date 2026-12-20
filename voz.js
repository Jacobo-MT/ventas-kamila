/* Voz: escuchar (Safari) y entender frases de ventas y gastos en español de Colombia.
   Se carga antes de app.js; usa sus funciones (db, norm, cap, ultimoPrecio…) solo cuando ya corre. */
'use strict';

/* ---------- Números dichos con palabras → dígitos ---------- */
const NUM_PAL = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25,
  veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
  cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400,
  quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700,
  ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900,
};
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function aDigitos(frase) {
  // "25,000" / "25.000" / "$25.000" → 25000 ; "25 mil" / "veinticinco mil" / "25 lucas" → 25000
  let t = sinTildes(frase)
    .replace(/\$\s*/g, ' ')
    .replace(/(\d)[.,](\d{3})\b/g, '$1$2').replace(/(\d)[.,](\d{3})\b/g, '$1$2')
    .replace(/(\d+)\s*k\b/g, '$1 mil')
    .replace(/\b(lucas?|barras?)\b/g, 'mil')
    .replace(/[¿?¡!:"]/g, ' ');
  const tok = t.split(/\s+/).filter(Boolean);
  const limpiar = w => w.replace(/[,;.]+$/, '');
  const esPal = w => /^\d+$/.test(w) || w in NUM_PAL;
  const out = [];
  let total = 0, actual = 0, hay = false, conY = false;
  const cerrar = () => { if (hay) out.push(String(total + actual)); total = 0; actual = 0; hay = false; conY = false; };
  for (let i = 0; i < tok.length; i++) {
    const w = limpiar(tok[i]), corte = /[,;.]$/.test(tok[i]);
    if (esPal(w)) {
      const v = /^\d+$/.test(w) ? parseInt(w, 10) : NUM_PAL[w];
      if (!hay) { actual = v; hay = true; }
      else if (conY && v < 10) actual += v;                                   // treinta y cinco
      else if (actual >= 100 && actual % 100 === 0 && v < 100) actual += v;   // ciento veinte
      else if (actual === 0 && total > 0 && v < 1000) actual = v;             // veinticinco mil quinientos
      else { cerrar(); actual = v; hay = true; }
      conY = false;
    } else if (w === 'mil') {
      if (!hay) { actual = 1; hay = true; }
      total += (actual || 1) * 1000; actual = 0;
    } else if (w === 'y' && hay && actual >= 20 && actual < 100 && actual % 10 === 0 && tok[i + 1] && limpiar(tok[i + 1]) in NUM_PAL) {
      conY = true;
    } else { cerrar(); out.push(w); }
    if (corte) { cerrar(); out.push(','); }
  }
  cerrar();
  return out.join(' ').replace(/\s+,/g, ',');
}

/* ---------- Palabras que no son parte del nombre ---------- */
const RELLENO = new Set(('se me le lo la los las el un una unos unas de del a al en por con para y e o que fue fueron ' +
  'vendi vendio vendimos vendieron venta ventas anota anotar anote apunta pon ponme registra ' +
  'pago pagaron pagado pagada pagando todo toda todos todas precio pesos peso valor cada c/u ' +
  'cliente clienta amiga amigo dejo deje quedo esta este eso esa es son').split(' '));
// lo que el iPhone suele escribir cuando uno dice "Nequi" o "efectivo"
const P_EF = /\b(efectiv\w*|afectiv\w*|defectiv\w*|cash|kesh|contado|billetes?|plata en mano)\b/;
const P_NQ = /\b(nequi\w*|neki\w*|neky|nekie|necky|neck[iy]|nike|nikes|naik[ei]?|naiki|niky|niki|nicky|nikki|neiki|neiky|nayki|ne qui|en equi|transferencia|transferid[oa]|transfirio|transfer|daviplata)\b/;
const unirNequi = t => t.replace(/\b(ne|en|n)\s+(qui|ki|que|key|kie|quie)\b/g, 'nequi');

/* ---------- Ventas ---------- */
function entenderVentas(frase) {
  const t = unirNequi(aDigitos(frase));
  // separar en partes: comas, " y ", "otra/otro", "tambien", "luego"
  let partes = t.split(/,|;|\by\b|\btambien\b|\bluego\b|\bademas\b|\bmas\b(?=\s+\d)/).map(s => s.trim()).filter(Boolean);
  partes = partes.flatMap(p => p.split(/\b(?=otr[ao]s?\b)/)).map(s => s.replace(/^otr[ao]s?\b/, '1').trim()).filter(Boolean);
  const items = [];
  let pagoSuelto = [];
  for (const p of partes) {
    const pago = P_NQ.test(p) ? 'nq' : P_EF.test(p) ? 'ef' : '';
    const limpio = p.replace(P_NQ, ' ').replace(P_EF, ' ');
    const toks = limpio.split(/\s+/).filter(Boolean);
    let cant = 0, nums = [], palabras = [], antesPrecio = '';
    toks.forEach((w, i) => {
      if (/^\d+$/.test(w)) {
        const n = parseInt(w, 10);
        const previo = toks[i - 1] || '';
        if (!cant && !palabras.length && n >= 1 && n <= 20 && !nums.length) cant = n;
        else { nums.push(n); antesPrecio = previo; }
      } else if (!RELLENO.has(w)) palabras.push(w);
    });
    const nombre = palabras.join(' ').trim();
    if (!nombre) { if (pago) pagoSuelto.push({ pos: items.length, pago }); continue; }
    if (!cant) cant = 1;
    let precio = nums.length ? nums[nums.length - 1] : 0;
    if (precio && precio < 1000) precio *= 1000;
    const modelo = buscarModelo(nombre);
    let unit = precio, nota = '';
    const previo = ultimoPrecio(modelo);
    if (precio && cant > 1 && antesPrecio !== 'a' && previo && precio === previo * cant) unit = previo;     // "dos lili en 50" = total
    else if (precio && cant > 1 && antesPrecio !== 'a' && !previo && precio % cant === 0 && precio / cant >= 10000 && precio >= 40000) unit = precio / cant;
    if (!unit && previo) { unit = previo; nota = 'Sin precio: usé el de la última vez.'; }
    items.push({ modelo, cant, unit, pago, efMx: 0, nota });
  }
  // "…todo en efectivo": el pago dicho aparte vale para las que no tienen
  for (let i = 0; i < items.length; i++) {
    if (items[i].pago) continue;
    const despues = items.slice(i + 1).find(x => x.pago);
    const suelto = pagoSuelto.find(s => s.pos > i) || pagoSuelto[pagoSuelto.length - 1];
    const antes = items.slice(0, i).reverse().find(x => x.pago);
    items[i].pago = (suelto && suelto.pago) || (despues && despues.pago) || (antes && antes.pago) || '';
  }
  return items;
}

function distancia(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
function buscarEn(nombres, dicho) {
  const k = sinTildes(dicho).trim();
  if (!k) return null;
  const lista = nombres.map(n => ({ n, k: sinTildes(n) }));
  let x = lista.find(o => o.k === k); if (x) return x.n;
  x = lista.filter(o => k.includes(o.k)).sort((a, b) => b.k.length - a.k.length)[0]; if (x && x.k.length >= 3) return x.n;
  const contiene = lista.filter(o => o.k.split(' ').includes(k) || o.k.endsWith(' ' + k)); if (contiene.length === 1) return contiene[0].n;
  x = lista.map(o => ({ ...o, d: distancia(o.k, k) })).sort((a, b) => a.d - b.d)[0];
  if (x && x.d <= (k.length >= 6 ? 2 : 1)) return x.n;
  return null;
}
function buscarModelo(dicho) {
  const nombres = [...new Set(db.ventas.map(v => v.modelo))];
  return buscarEn(nombres, dicho) || cap(dicho);
}

/* ---------- Gastos ---------- */
const RELLENO_G = new Set(('gaste gasto gastamos pague pago pagamos saque saco sacamos di dimos le lo la el un una de del en por para al a ' +
  'pesos peso mil se me fue y que').split(' '));
function entenderGasto(frase) {
  const t = aDigitos(frase).replace(/,/g, ' ');
  let valor = 0; const pal = [];
  for (const w of t.split(/\s+/).filter(Boolean)) {
    if (/^\d+$/.test(w)) valor = parseInt(w, 10);
    else if (!RELLENO_G.has(w)) pal.push(w);
  }
  if (valor && valor < 1000) valor *= 1000;
  const dicho = pal.join(' ');
  const nombres = [...new Set(db.gastos.map(g => g.concepto))];
  return { concepto: dicho ? (buscarEn(nombres, dicho) || cap(dicho)) : '', valor };
}

/* ---------- Escuchar con el micrófono ---------- */
const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const hayVoz = () => !!Reconocedor;
let escuchaActual = null;
// El reconocedor del iPhone a veces se traba: no avisa que terminó o deja de oír.
// Por eso cada vez se crea uno nuevo, hay vigilantes de tiempo y se suelta al salir de la app.
function escuchar({ parcial, final, error }) {
  if (!Reconocedor) { error('sin-voz'); return () => {}; }
  soltarMicrofono();
  const r = new Reconocedor();
  r.lang = 'es-CO'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  let texto = '', terminado = false, tSilencio = null, tCierre = null;
  const tArranque = setTimeout(() => { if (!texto) acabar('colgado'); }, 9000);   // nada en 9 s: trabado
  function acabar(cod) {
    if (terminado) return;
    terminado = true;
    clearTimeout(tArranque); clearTimeout(tSilencio); clearTimeout(tCierre);
    if (escuchaActual && escuchaActual.r === r) escuchaActual = null;
    try { r.abort(); } catch (e) {}
    if (texto) final(texto); else error(cod || 'no-speech', '');
  }
  r.onresult = e => {
    let t = '';
    for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript + ' ';
    texto = t.trim(); parcial(texto);
    // 1,6 s callada después de hablar = ya terminó (el iPhone tarda en avisar)
    clearTimeout(tSilencio);
    tSilencio = setTimeout(() => { try { r.stop(); } catch (e) {} tCierre = setTimeout(() => acabar(), 1200); }, 1600);
  };
  r.onerror = e => acabar(e.error === 'aborted' ? 'colgado' : e.error || 'error');
  r.onend = () => acabar();
  try { r.start(); } catch (e) { acabar('no-arranca'); }
  escuchaActual = { r, acabar, stop: () => { try { r.stop(); } catch (e) {} tCierre = setTimeout(() => acabar(), 1200); } };
  return escuchaActual.stop;
}
function soltarMicrofono() {
  if (!escuchaActual) return;
  const a = escuchaActual; escuchaActual = null;
  try { a.r.onresult = a.r.onerror = a.r.onend = null; a.r.abort(); } catch (e) {}
}
// si se sale de la app (o se bloquea el celular) con el micrófono abierto, se suelta
document.addEventListener('visibilitychange', () => { if (document.hidden && escuchaActual) escuchaActual.acabar('colgado'); });
window.addEventListener('pagehide', soltarMicrofono);
function mensajeError(cod) {
  if (cod === 'not-allowed' || cod === 'service-not-allowed') return 'El iPhone no dejó usar el micrófono. Puedes escribirla abajo, o tocar el micrófono del teclado y dictar.';
  if (cod === 'colgado' || cod === 'audio-capture') return 'El micrófono se trabó. Tócalo otra vez; si sigue igual, usa el micrófono del teclado en la casilla de abajo.';
  if (cod === 'no-speech') return 'No te escuché. Toca el micrófono y vuelve a intentarlo.';
  if (cod === 'network') return 'Sin internet para entender la voz. Toca el micrófono del teclado y dicta, o escríbela abajo.';
  if (cod === 'sin-voz' || cod === 'no-arranca') return 'En este celular toca el micrófono del teclado y dicta en la casilla de abajo.';
  return 'No pude escuchar bien. Inténtalo otra vez o escríbela abajo.';
}
