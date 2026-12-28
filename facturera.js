/* Pasar a la facturera: Kamila copia a mano las ventas del día, un renglón a la vez.
   - NO junta ni reordena: un renglón por venta, en el orden exacto en que se vendió (así lo exige la jefa).
   - Se puede hacer por ratos: las ventas nuevas siguen debajo. Verde = efectivo, morado = Nequi.
   - Ella escoge: lista completa con chulos, o paso a paso. En paso a paso escoge si la voz
     (la del propio teléfono, gratis) pasa la página sola, si la pasa ella, o si va sin voz.
   El avance vive aparte (no toca las ventas) en este celular. */
'use strict';

const FAC_CLAVE = 'kamila-facturera-v1';
function facTodo() { try { return JSON.parse(localStorage.getItem(FAC_CLAVE)) || {}; } catch (e) { return {}; } }
function facLeer(f) { return Object.assign({ empezo: false, modo: 'pasos', hechas: [], totales: null }, facTodo()[f]); }
function facGuardar(f, s) {
  const t = facTodo(); t[f] = s;
  Object.keys(t).filter(k => k !== f).sort().slice(0, -120).forEach(k => delete t[k]);      // los últimos 120 días, y siempre el que está haciendo
  localStorage.setItem(FAC_CLAVE, JSON.stringify(t));
}

/* Renglones del día: uno por venta, en el orden en que se hicieron */
const facRenglones = f => delDia(f).ventas.map(v => ({ k: v.id, pago: v.ef && v.nq ? 'mx' : v.nq ? 'nq' : 'ef', modelo: v.modelo, unit: v.unit, cant: v.cant, total: v.total, ef: v.ef, nq: v.nq }));
const facFoto = r => ({ k: r.k, pago: r.pago, modelo: r.modelo, unit: r.unit, cant: r.cant, total: r.total, ef: r.ef, nq: r.nq });
const facIgual = (a, b) => ['modelo', 'unit', 'cant', 'total', 'ef', 'nq'].every(c => a[c] === b[c]);

/* ¿Qué le toca hacer ahora? */
function facPaso(f) {
  const s = facLeer(f), rs = facRenglones(f), d = delDia(f), por = new Map(rs.map(r => [r.k, r]));
  const faltan = rs.filter(r => !s.hechas.some(h => h.k === r.k));
  const base = { s, rs, d, faltan, total: s.hechas.length + faltan.length };
  for (const h of s.hechas) {
    const r = por.get(h.k);
    if (!r) return { ...base, tipo: 'quitar', antes: h };
    if (!facIgual(h, r)) return { ...base, tipo: 'corregir', antes: h, r };
  }
  if (!rs.length) return { ...base, tipo: 'vacio' };
  if (!s.empezo) return { ...base, tipo: 'inicio' };
  const sinTotales = !s.totales || s.totales.ef !== d.ef || s.totales.nq !== d.nq;
  if (s.modo === 'lista' && (faltan.length || sinTotales)) return { ...base, tipo: 'lista' };
  if (faltan.length) return { ...base, tipo: 'renglon', r: faltan[0] };
  if (sinTotales) return { ...base, tipo: 'totales' };
  return { ...base, tipo: 'listo' };
}

const FAC_PAGO = { ef: 'Efectivo', nq: 'Nequi', mx: 'Efectivo y Nequi' };
const facResumen = r => `${r.cant} ${esc(r.modelo)}, ${FAC_PAGO[r.pago].toLowerCase().replace('nequi', 'Nequi')}, ${fmt(r.total)}`;
const facN = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* Botón con su explicación debajo */
const facBtn = (id, txt, explica, cl = '') => `<div class="fb"><button class="btn ${cl}" id="${id}">${txt}</button><p>${explica}</p></div>`;

/* Botón de entrada (inicio e informe del día) */
function facEntrada(f, enHistorial) {
  const p = facPaso(f);
  if (p.tipo === 'vacio') return '';
  const explica = p.tipo === 'inicio' && !p.s.hechas.length ? `Te digo qué escribir a mano, venta por venta: ${facN(p.rs.length, 'renglón', 'renglones')}.`
    : p.tipo === 'listo' ? 'Ya copiaste todo. Toca para verlo.'
    : p.faltan.length && ['inicio', 'renglon', 'lista'].includes(p.tipo) ? `Llevas ${p.s.hechas.length} de ${p.total} renglones. Toca para seguir.`
    : ['inicio', 'totales', 'lista'].includes(p.tipo) ? 'Solo te falta escribir los totales.'
    : 'Una venta cambió: hay que corregir un renglón.';
  const txt = p.tipo === 'listo' ? '✓ Facturera lista' : ['corregir', 'quitar'].includes(p.tipo) ? 'Corregir la facturera' : p.s.hechas.length ? 'Seguir la facturera' : 'Hacer la facturera';
  if (enHistorial) return `<div class="fb"><button class="btn claro fac-dia" data-fac="${f}">${txt}</button><p>${explica}</p></div>`;
  return facBtn('aFac', txt, explica, 'claro');
}

/* ---------- Números en palabras, para que la voz no los lea mal ---------- */
function letras(n) {
  const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
  const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
  const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
  const corta = t => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');      // veintiún mil, treinta y un mil
  if (n < 30) return U[n];
  if (n < 100) return D[Math.floor(n / 10)] + (n % 10 ? ' y ' + U[n % 10] : '');
  if (n === 100) return 'cien';
  if (n < 1000) return C[Math.floor(n / 100)] + (n % 100 ? ' ' + letras(n % 100) : '');
  if (n < 1e6) { const m = Math.floor(n / 1000), q = n % 1000; return (m === 1 ? 'mil' : corta(letras(m)) + ' mil') + (q ? ' ' + letras(q) : ''); }
  const m = Math.floor(n / 1e6), q = n % 1e6;
  return (m === 1 ? 'un millón' : corta(letras(m)) + ' millones') + (q ? ' ' + letras(q) : '');
}
const plata = n => `${letras(n).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')}${n && n % 1e6 === 0 ? ' de' : ''} pesos`;

/* ---------- La voz que dicta ---------- */
const FAC_VOZ = 'kamila-facturera-voz';         // 'leo' ella pasa, sin voz · 'voz' ella pasa y la voz le dicta · 'auto' la voz la pasa sola
const FAC_SEG = 'kamila-facturera-segundos';    // en 'auto', cuánto espera para que escriba
const FAC_VEL = 'kamila-facturera-velocidad';   // qué tan rápido habla (posición en FAC_VELS)
const FAC_VELS = [['Muy lenta', 0.5], ['Lenta', 0.65], ['Normal', 0.8], ['Rápida', 1], ['Muy rápida', 1.25]];
const facVel = () => { const n = parseInt(localStorage.getItem(FAC_VEL), 10); return n >= 0 && n < FAC_VELS.length ? n : 2; };
const FAC_T = { dato: 900, datoAuto: 2000, seg: 1000 };
const facHayVoz = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const facModo = () => facHayVoz() ? localStorage.getItem(FAC_VOZ) || 'leo' : 'leo';
const facVozSi = () => facModo() !== 'leo';
const facSeg = () => +localStorage.getItem(FAC_SEG) || 8;
let facSonando = false, facTurno = 0, facReloj = null, facPausa = false, facLuz = null;
function facPantalla(prender) {                 // que la pantalla no se apague mientras dicta sola
  if (!prender) { if (facLuz) facLuz.then(l => l && l.release()).catch(() => {}); facLuz = null; return; }
  if (!facLuz && navigator.wakeLock) facLuz = navigator.wakeLock.request('screen').catch(() => null);
}
function facCallar() {
  facTurno++; facSonando = false; clearTimeout(facReloj);
  if (facHayVoz()) speechSynthesis.cancel();
  document.querySelectorAll('.fr.suena').forEach(e => e.classList.remove('suena'));
}
function facVoz() {
  const vs = speechSynthesis.getVoices();
  for (const l of ['es-co', 'es-mx', 'es-us', 'es-419', 'es']) { const v = vs.find(x => x.lang.toLowerCase().replace('_', '-').startsWith(l)); if (v) return v; }
  return null;
}
/* Dice las frases una por una, despacio y con una pausa para escribir; marca en pantalla la que va sonando */
function facDictar(frases) {
  facCallar();
  const auto = facModo() === 'auto' && facPasa;
  facPantalla(auto && !facPausa);
  if (!frases || !facVozSi() || (auto && facPausa)) return;
  const turno = facTurno;
  const aviso = t => { const e = $('#fSi'); if (auto && e) e.nextElementSibling.textContent = t; };
  const contar = n => {                          // tiempo para escribir y pasa sola
    if (turno !== facTurno) return;
    if (n <= 0) { facPasa(); return; }
    aviso(`Paso sola en ${n}. Si ya acabaste, toca el botón.`);
    facReloj = setTimeout(() => contar(n - 1), FAC_T.seg);
  };
  aviso('Dictando. Si ya acabaste, toca el botón.');
  const decir = i => {
    if (turno !== facTurno) return;
    document.querySelectorAll('.fr.suena').forEach(e => e.classList.remove('suena'));
    facSonando = i < frases.length;
    if (i >= frases.length) { if (auto) contar(facSeg()); return; }
    const [texto, fila] = frases[i];
    const el = fila == null ? null : document.querySelector(`.fr[data-i="${fila}"]`);
    if (el) el.classList.add('suena');
    const u = new SpeechSynthesisUtterance(texto), v = facVoz();
    u.lang = v ? v.lang : 'es-MX'; if (v) u.voice = v;
    const ritmo = FAC_VELS[facVel()][1];           // las pausas también se acortan o alargan con la velocidad
    u.rate = ritmo;
    let ya = false;
    const sigue = () => { if (ya || turno !== facTurno) return; ya = true; clearTimeout(facReloj); facReloj = setTimeout(() => decir(i + 1), (auto ? FAC_T.datoAuto : FAC_T.dato) * 0.8 / ritmo); };
    u.onend = sigue;
    u.onerror = () => { if (turno !== facTurno) return; if (auto) facPausar(); else sigue(); };      // si la voz falla, no pasa páginas sola
    facReloj = setTimeout(sigue, 4000 + texto.length * 130 / ritmo);      // por si el teléfono no avisa que terminó
    speechSynthesis.speak(u);
  };
  decir(0);
}
function facPausar() { facPausa = true; facPantalla(false); pintar(); }
document.addEventListener('visibilitychange', () => {       // si sale de la app o se bloquea, espera en pausa
  if (!document.hidden || vista.v !== 'facturera') return;
  if (facModo() === 'auto' && facPasa) facPausar(); else facCallar();
});

/* ---------- Lo que se escribe: una fila por dato, sin recuadros ---------- */
function facFilas(r) {
  const varias = r.cant > 1;
  const fs = [
    { col: 'Cantidad', val: r.cant, exp: `En esta venta ${r.cant === 1 ? 'salió 1 prenda' : `salieron ${r.cant} prendas`}.`, voz: `Cantidad: ${letras(r.cant)}.` },
    { col: 'Descripción', val: esc(r.modelo), exp: 'El modelo.', voz: `Descripción: ${r.modelo}.` },
    { col: 'Pago', val: FAC_PAGO[r.pago], exp: r.pago === 'ef' ? 'Te pagaron con billetes.' : r.pago === 'nq' ? 'La plata llegó a Nequi.' : `${fmt(r.ef)} en billetes y ${fmt(r.nq)} a Nequi.`,
      voz: r.pago === 'mx' ? `Pago: efectivo, ${plata(r.ef)}. Y Nequi, ${plata(r.nq)}.` : `Pago: ${FAC_PAGO[r.pago]}.` },
  ];
  if (varias) fs.push({ col: 'Cada una', val: fmt(r.unit), exp: `El precio de una sola ${esc(r.modelo)}.`, voz: `Valor de cada una: ${plata(r.unit)}.` });
  fs.push({ col: 'Total', val: fmt(r.total), cl: 'tot' + (r.pago === 'nq' ? ' marcador' : ''),
    exp: (varias ? `Las ${r.cant} juntas.` : 'Lo que te pagaron.') + (r.pago === 'nq' ? ' Resáltalo con el marcador.' : ''),
    voz: `Valor total: ${plata(r.total)}.${r.pago === 'nq' ? ' Resáltalo con el marcador.' : ''}` });
  return fs;
}
const facPintarFilas = fs => `<div class="frs">${fs.map((x, i) => `<div class="fr ${x.cl || ''}" data-i="${i}"><small>${x.col}</small><div><b class="num">${x.val}</b><p>${x.exp}</p></div></div>`).join('')}</div>`;
const facFrases = fs => fs.map((x, i) => [x.voz, i]);
const facHablado = r => `${letras(r.cant)} ${r.modelo}, ${FAC_PAGO[r.pago]}, ${plata(r.total)}`;

/* Entrar desde un botón: así el teléfono deja sonar la voz */
function facEntrar(f) { facPausa = false; facElige = false; ir('facturera', { f }); facDictar(facFrasesAhora); }
let facFrasesAhora = null;     // lo que se dicta en esta pantalla
let facPasa = null;            // cómo pasar la página sola (null = esta pantalla espera a que ella toque)
let facElige = false;          // está escogiendo quién pasa la página

function vFacturera(app) {
  const f = vista.f || hoy(), p = facPaso(f), { s, d } = p;
  const [an, me, di] = f.split('-');
  const modo = facModo(), voz = modo !== 'leo', auto = modo === 'auto';
  const sigue = () => {
    facGuardar(f, s); pintar(); window.scrollTo(0, 0);
    facDictar(facFrasesAhora);
    const bs = [...document.querySelectorAll('.fpie button')].filter(b => !b.disabled);       // un doble toque no se salta ni devuelve nada
    bs.forEach(b => { b.disabled = true; });
    setTimeout(() => bs.forEach(b => { b.disabled = false; }), 600);
  };
  const cab = (t, sub) => `<div class="barra"><button class="redondo" id="volver" aria-label="Salir">${I.atras}</button><div><h1>${t}</h1><div class="sub">${sub}</div></div></div>`;
  const pie = (btn, atras) => {
    const l = [atras ? '<button id="fAntes">‹ Volver al anterior</button>' : '', auto && pasaSola ? `<button id="fPausa">${facPausa ? '▶ Seguir dictando' : '❚❚ Pausar'}</button>` : voz ? '<button id="fRepite">Repetir la voz</button>' : facHayVoz() && frases ? '<button id="fVoz">Activar la voz</button>' : ''].join('');
    return `<div class="fpie">${l ? `<div class="flinks">${l}</div>` : ''}${btn}</div>`;
  };
  const pasaSola = p.tipo === 'renglon';
  const cambiaVoz = (voz ? `<div class="ftiempo"><span>Velocidad de la voz</span><button id="fLenta" aria-label="Voz más lenta">−</button><b id="fVelTxt">${FAC_VELS[facVel()][0]}</b><button id="fRapida" aria-label="Voz más rápida">+</button></div>` : '')
    + (auto && pasaSola ? `<div class="ftiempo"><span>Pasar la página después de</span><button id="fMenos" aria-label="Menos tiempo">−</button><b class="num" id="fSegTxt">${facSeg()} s</b><button id="fMas" aria-label="Más tiempo">+</button></div>` : '')
    + (modo === 'voz' ? '<button class="fvoz" id="fVoz">Quitar la voz</button>' : '')
    + '<button class="fvoz" id="fForma">Hacerlo de otra forma</button>';
  // hoy todavía puede vender más: los totales son lo último que se escribe
  const deUltimas = f === hoy() ? '<p class="nota" style="font-size:16px;margin:0 0 6px">¿Vas a vender más hoy? Todavía no los escribas: sal con la flecha y vuelve al final del día.</p>' : '';
  let h = '', color = '', frases = null;

  if (p.tipo === 'vacio') h = cab('Facturera', fechaLarga(f)) + '<div class="vacio">No hay ventas este día.<br>No tienes nada que escribir.</div>';

  if (p.tipo === 'inicio' && !facElige) {
    h = cab('Facturera', fechaLarga(f)) + `
    <div class="ftexto">${s.hechas.length ? `<h2>Ya llevas ${s.hechas.length} de ${facN(p.total, 'renglón', 'renglones')}. Sigues desde ahí.</h2>` : `<h2>Coge la facturera y escribe la fecha:</h2><p class="fgrande num">${di} / ${me} / ${an}</p>
      <h2>${facN(p.rs.length, 'renglón', 'renglones')}, uno debajo del otro</h2><p class="nota" style="font-size:17px;margin:0">Van en el mismo orden en que hiciste las ventas.${f === hoy() ? ' Puedes hacerlo por ratos: si vendes más, lo nuevo sigue debajo.' : ''}</p>`}</div>
    <div class="fpie"><h2 class="fpreg">¿Cómo lo quieres hacer?</h2>${facBtn('fPasos', 'Paso a paso', facHayVoz() ? 'Un renglón a la vez. Te lo pueden dictar.' : 'Un renglón a la vez.')}${facBtn('fLista', 'Lista completa', 'Ves todo junto y le pones chulo a lo que escribes.', 'claro')}</div>`;
  }
  if (p.tipo === 'inicio' && facElige) {
    h = cab('Paso a paso', 'Escoge cómo') + `<div class="ftexto"><p class="fgrande">¿Quién pasa la página?</p>
      <p class="nota" style="font-size:17px">Si la pasa la voz, súbele al volumen.</p></div>
    <div class="fpie">${facBtn('fAuto', 'La voz la pasa sola', 'Dicta todos los renglones seguidos y los totales. Puedes pausarla.')}${facBtn('fSinVoz', 'La paso yo', 'Sin voz. Lees el renglón y tocas «Ya lo escribí». Si quieres, después activas la voz.', 'claro')}</div>`;
  }
  if (p.tipo === 'lista') {
    const listos = new Set(s.hechas.map(x => x.k)), nf = p.faltan.length;
    h = cab('Lista completa', `Llevas ${s.hechas.length} de ${p.total}`) + `<div class="fav"><i style="width:${Math.round(100 * s.hechas.length / p.total)}%"></i></div>
    <div class="ftexto"><p class="nota" style="font-size:16px;margin:0">Escríbelos en este orden y toca cada uno. Los de Nequi, resáltalos con el marcador.</p>`
      + p.rs.map((r, i) => `<button class="fli k-${r.pago}" data-k="${esc(r.k)}" role="checkbox" aria-checked="${listos.has(r.k)}"><i>${listos.has(r.k) ? '✓' : i + 1}</i><span><b>${r.cant} ${esc(r.modelo)}</b><small>${r.pago === 'mx' ? `${fmt(r.ef)} en billetes y ${fmt(r.nq)} a Nequi` : `<em>${FAC_PAGO[r.pago]}</em>${r.cant > 1 ? ` · a ${fmt(r.unit)} cada una` : ''}`}</small></span><b class="num">${fmt(r.total)}</b></button>`).join('')
      + `<h3>Los totales</h3>${deUltimas}<div class="renglon"><span>Efectivo, sin la base</span><b class="num">${fmt(d.ef)}</b></div><div class="renglon"><span>Nequi</span><b class="num">${fmt(d.nq)}</b></div><div class="renglon fsuma"><span>Total vendido</span><b class="num">${fmt(d.total)}</b></div>${d.gs ? `<p class="nota">Los gastos (${fmt(d.gs)}) no están restados.</p>` : ''}</div>` + cambiaVoz
      + `<div class="fpie">${facBtn('fSi', 'Terminé', nf ? `Te ${nf === 1 ? 'falta' : 'faltan'} ${facN(nf, 'renglón', 'renglones')} por marcar.` : s.totales ? 'Los totales cambiaron: corrígelos y toca aquí.' : 'Tócalo cuando hayas escrito también los totales.')}</div>`;
  }
  if (p.tipo === 'renglon') {
    const r = p.r, n = s.hechas.length + 1, sig = p.faltan[1], fs = facFilas(r); color = r.pago;
    frases = facFrases(fs);
    h = cab(`Renglón ${n} de ${p.total}`, 'En el orden en que vendiste') + `<div class="fav"><i style="width:${Math.round(100 * (n - 1) / p.total)}%"></i></div>` + facPintarFilas(fs) + cambiaVoz
      + pie(facBtn('fSi', 'Ya lo escribí', sig ? `Sigue: ${facResumen(sig)}.` : 'Era el último. Siguen los totales.', color), s.hechas.length);
  }
  if (p.tipo === 'corregir') {
    color = p.r.pago; const fs = facFilas(p.r);
    frases = [[`Una venta cambió. Tacha el renglón que dice: ${facHablado(p.antes)}.`, null], ['Y escribe este en su lugar.', null], ...facFrases(fs)];
    h = cab('Corregir', 'Una venta cambió') + `<div class="ftexto"><h2>Tacha este renglón:</h2><p class="ftacha">${facResumen(p.antes)}</p><h2>Y escribe este en su lugar:</h2></div>` + facPintarFilas(fs) + cambiaVoz
      + pie(facBtn('fSi', 'Ya lo corregí', 'Sigo con lo que falta.', color));
  }
  if (p.tipo === 'quitar') {
    frases = [[`Tacha el renglón que dice: ${facHablado(p.antes)}. Ya no va.`, null]];
    h = cab('Corregir', 'Una venta cambió') + `<div class="ftexto"><h2>Tacha este renglón:</h2><p class="ftacha">${facResumen(p.antes)}</p><p class="nota" style="font-size:17px">Ya no va, porque borraste o cambiaste esa venta en la app.</p></div>`
      + pie(facBtn('fSi', 'Ya lo taché', 'Sigo con lo que falta.'));
  }
  if (p.tipo === 'totales') {
    const fs = [
      { col: 'Efectivo', val: fmt(d.ef), exp: 'Lo vendido en billetes, sin la base de $50.000.', voz: `Total en efectivo: ${plata(d.ef)}.` },
      { col: 'Nequi', val: fmt(d.nq), exp: 'Lo que llegó a Nequi.', voz: `Total en Nequi: ${plata(d.nq)}.` },
      { col: 'Total', val: fmt(d.total), cl: 'tot', exp: `Efectivo más Nequi.${d.gs ? ` Los gastos (${fmt(d.gs)}) no están restados.` : ''}`, voz: `Total vendido: ${plata(d.total)}.` }];
    frases = [[s.totales ? 'Los totales cambiaron. Tacha los de antes, y escribe estos.' : 'Ahora escribe los totales.', null], ...facFrases(fs)];
    h = cab('Los totales', 'Es lo último') + `<div class="ftexto"><h2>${s.totales ? 'Los totales cambiaron. Tacha los de antes y escribe estos:' : 'Ahora escribe los totales:'}</h2>${deUltimas}</div>` + facPintarFilas(fs) + cambiaVoz
      + pie(facBtn('fSi', 'Ya escribí los totales', 'Con esto terminas.'), true);
  }
  if (p.tipo === 'listo') {
    h = cab('¡Listo, terminaste!', fechaLarga(f)) + '<div class="ftexto"><h2>La facturera debe tener esto, en este orden:</h2>'
      + p.rs.map((r, i) => `<div class="renglon"><span>${i + 1}. ${r.cant} ${esc(r.modelo)} <small class="t-${r.pago}">${FAC_PAGO[r.pago]}</small></span><b class="num">${fmt(r.total)}</b></div>`).join('')
      + `<div class="renglon fsuma"><span>Total vendido</span><b class="num">${fmt(d.total)}</b></div></div>`
      + `<div class="fpie">${facBtn('fNuevo', 'Empezar otra vez', 'Vuelves al primer renglón. No borra ventas.', 'claro')}${facBtn('fSalir', 'Terminar', 'Sales de la facturera.')}</div>`;
    frases = [['Listo. Terminaste la facturera.', null]];
  }

  facFrasesAhora = frases;
  facPasa = pasaSola ? () => hecho() : null;
  app.innerHTML = `<div class="fac p-${color}">${h}</div>`;
  $('#volver').onclick = () => { if (p.tipo === 'inicio' && facElige) { facElige = false; pintar(); } else history.back(); };
  if (pasaSola && auto && facPausa) $('#fSi').nextElementSibling.textContent = 'En pausa. Toca «Seguir dictando» cuando quieras.';
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  const empezar = (m, v) => {
    if (v) localStorage.setItem(FAC_VOZ, v);
    s.modo = m; s.empezo = true;
    facPausa = false; facElige = false; sigue();
  };
  on('#fPasos', () => { if (facHayVoz()) { facElige = true; pintar(); window.scrollTo(0, 0); } else empezar('pasos', 'leo'); });
  on('#fLista', () => empezar('lista'));
  on('#fAuto', () => empezar('pasos', 'auto'));
  on('#fSinVoz', () => empezar('pasos', 'leo'));
  on('#fForma', () => { s.empezo = false; facElige = false; facGuardar(f, s); pintar(); window.scrollTo(0, 0); });
  on('#fPausa', () => { if (facPausa) { facPausa = false; pintar(); facDictar(facFrasesAhora); } else facPausar(); });
  const tiempo = n => { localStorage.setItem(FAC_SEG, Math.min(40, Math.max(1, facSeg() + n))); $('#fSegTxt').textContent = `${facSeg()} s`; };
  const velocidad = n => {
    localStorage.setItem(FAC_VEL, Math.min(FAC_VELS.length - 1, Math.max(0, facVel() + n)));
    $('#fVelTxt').textContent = FAC_VELS[facVel()][0];
    if (!auto && !facSonando) facDictar(frases);      // si está callada, repite para que oiga cómo quedó; si está hablando, cambia desde el dato que sigue
  };
  on('#fLenta', () => velocidad(-1));
  on('#fRapida', () => velocidad(1));
  on('#fMenos', () => tiempo(-1));
  on('#fMas', () => tiempo(1));
  app.querySelectorAll('.fli').forEach(b => b.onclick = () => {
    const k = b.dataset.k, y = window.scrollY;
    if (s.hechas.some(x => x.k === k)) s.hechas = s.hechas.filter(x => x.k !== k); else s.hechas.push(facFoto(p.rs.find(x => x.k === k)));
    facGuardar(f, s); pintar(); window.scrollTo(0, y);
  });
  if (p.tipo === 'lista') $('#fSi').disabled = p.faltan.length > 0;
  on('#fRepite', () => facDictar(frases));
  on('#fVoz', () => { localStorage.setItem(FAC_VOZ, voz ? 'leo' : 'voz'); pintar(); facDictar(facFrasesAhora); });
  const hecho = () => {
    if (p.tipo === 'lista' && p.faltan.length) return;
    if (p.tipo === 'renglon') s.hechas.push(facFoto(p.r));
    if (p.tipo === 'corregir') s.hechas = s.hechas.map(x => x.k === p.antes.k ? facFoto(p.r) : x);
    if (p.tipo === 'quitar') s.hechas = s.hechas.filter(x => x.k !== p.antes.k);
    if (p.tipo === 'totales' || p.tipo === 'lista') s.totales = { ef: d.ef, nq: d.nq };
    sigue();
  };
  on('#fSi', hecho);
  on('#fAntes', () => { s.hechas.pop(); sigue(); });
  on('#fSalir', () => history.back());
  on('#fNuevo', () => { facGuardar(f, {}); pintar(); window.scrollTo(0, 0); });
}
