/* App de ventas de Kamila — parte 2: ventas, gastos, cambiar/borrar, cierre, informe e historial.
   Todo se guarda en este celular (localStorage). La copia en la nube llega en la parte 6. */
'use strict';

const BASE = 50000;            // la base de la caja: siempre queda, no se suma como venta
const CLAVE = 'kamila-ventas-v1';

/* ---------- Datos ---------- */
function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE));
    if (d && Array.isArray(d.ventas)) return Object.assign({ ventas: [], gastos: [], cierres: {}, bienvenida: false }, d);
  } catch (e) { /* datos dañados: se empieza vacío */ }
  return { ventas: [], gastos: [], cierres: {}, bienvenida: false };
}
let db = cargar();
function guardar() { localStorage.setItem(CLAVE, JSON.stringify(db)); if (typeof nubeMarcar === 'function') nubeMarcar(); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- Ayudas ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('es-CO').replace(/,/g, '.');
function pesos(txt) {               // "25" → 25.000 ; "25.000" → 25.000 ; "25000" → 25.000
  const n = parseInt(String(txt).replace(/\D/g, ''), 10);
  if (!n) return 0;
  return n < 1000 ? n * 1000 : n;
}
const dos = n => String(n).padStart(2, '0');
const fechaDe = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const hoy = () => fechaDe(new Date());
const aFecha = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fechaLarga = s => { const d = aFecha(s); return cap(`${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`); };
const fechaCorta = s => { const d = aFecha(s); return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`; };
const hora = ts => { const d = new Date(ts); let h = d.getHours(); const ap = h < 12 ? 'a. m.' : 'p. m.'; h = h % 12 || 12; return `${h}:${dos(d.getMinutes())} ${ap}`; };
const norm = s => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function delDia(f) {
  const ventas = db.ventas.filter(v => v.fecha === f).sort((a, b) => a.ts - b.ts);
  const gastos = db.gastos.filter(g => g.fecha === f).sort((a, b) => a.ts - b.ts);
  const ef = ventas.reduce((s, v) => s + v.ef, 0);
  const nq = ventas.reduce((s, v) => s + v.nq, 0);
  const gs = gastos.reduce((s, g) => s + g.valor, 0);
  const prendas = ventas.reduce((s, v) => s + v.cant, 0);
  return { ventas, gastos, ef, nq, gs, prendas, total: ef + nq, debe: BASE + ef - gs };
}
/* La plata en efectivo, separada: lo que se consigna (efectivo vendido − gastos) y la base, que siempre se queda */
function cuentaEfectivo(d) {
  const queda = d.ef - d.gs;                     // si los gastos pasan lo vendido, la diferencia salió de la base
  const consignar = Math.max(0, queda), base = BASE + Math.min(0, queda);
  const explica = queda < 0 ? `Los gastos (${fmt(d.gs)}) fueron más que lo vendido en efectivo (${fmt(d.ef)}). No hay nada para consignar.`
    : d.gs ? `${fmt(d.ef)} vendidos − ${fmt(d.gs)} de gastos.`
    : d.ef ? 'Todo lo que vendiste en efectivo. No hay gastos.' : 'No hay ventas en efectivo.';
  const explicaBase = base < 0 ? 'Los gastos son más que la plata que había. Revisa si alguno quedó mal anotado.'
    : base < BASE ? `Deberían ser ${fmt(BASE)}, pero ${fmt(BASE - base)} se fueron en gastos.` : 'Siempre se queda en la caja. No la consignes.';
  return { consignar, base, explica, explicaBase };
}
function estadoCierre(f) {
  const c = db.cierres[f];
  if (!c) return null;
  const d = delDia(f);
  // si después de cerrar se anotaron ventas o gastos, ese cierre ya no sirve para comparar
  const ultimo = Math.max(0, ...d.ventas.map(v => v.ts), ...d.gastos.map(g => g.ts));
  if (ultimo > c.ts) return { ...c, viejo: true };
  return { ...c, dif: c.contado - d.debe };
}
function textoEstado(e) {
  if (!e) return { t: 'Sin cerrar', cl: 'pend-t' };
  if (e.viejo) return { t: 'Hay ventas nuevas, vuelve a cerrar', cl: 'pend-t' };
  if (e.dif === 0) return { t: 'Cuadró', cl: 'ok-t' };
  return e.dif < 0 ? { t: `Faltaron ${fmt(-e.dif)}`, cl: 'mal-t' } : { t: `Sobraron ${fmt(e.dif)}`, cl: 'mal-t' };
}

/* Lo que aprende: el último precio de cada modelo y los que más vende */
function aprendidos(lista, campoNombre, campoValor, cuantos) {
  const mapa = new Map();
  for (const x of lista.slice().sort((a, b) => a.ts - b.ts)) {
    const k = norm(x[campoNombre]);
    if (!k) continue;
    const prev = mapa.get(k) || { n: 0 };
    mapa.set(k, { nombre: x[campoNombre].trim(), valor: x[campoValor], n: prev.n + (x.cant || 1), ts: x.ts });
  }
  return [...mapa.values()].sort((a, b) => b.n - a.n || b.ts - a.ts).slice(0, cuantos);
}
const modelosTop = () => aprendidos(db.ventas, 'modelo', 'unit', 8);
const gastosTop = () => aprendidos(db.gastos, 'concepto', 'valor', 6);
function ultimoPrecio(modelo) {
  const k = norm(modelo);
  const v = db.ventas.filter(x => norm(x.modelo) === k).sort((a, b) => b.ts - a.ts)[0];
  return v ? v.unit : 0;
}
function ultimoGasto(concepto) {
  const k = norm(concepto);
  const g = db.gastos.filter(x => norm(x.concepto) === k).sort((a, b) => b.ts - a.ts)[0];
  return g ? g.valor : 0;
}
/* "lili" se guarda como "Lili" si ya existe así; si es nuevo, con mayúscula inicial */
function nombreConocido(txt, lista, campo) {
  const t = txt.trim().replace(/\s+/g, ' ');
  const ya = lista.find(x => norm(x[campo]) === norm(t));
  return ya ? ya[campo] : cap(t);
}
const corto = n => (n % 1000 === 0 ? String(n / 1000) : fmt(n));

/* ---------- Iconos ---------- */
const I = {
  tuerca: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C2416B" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  rosa: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path d="M12 13.5c-3 0-5-2-5-5 0-1.2.4-2.4 1-3.2.7 1 1.6 1.4 2.4 1.4-.2-1.6.4-3.1 1.6-3.7 1.2.6 1.8 2.1 1.6 3.7.8 0 1.7-.4 2.4-1.4.6.8 1 2 1 3.2 0 3-2 5-5 5z" fill="#C8102E"/><path d="M10 7.5c.8.9 3.2.9 4 0M10.6 10c.7.6 2.1.6 2.8 0" stroke="#8E0B22" stroke-width="1" fill="none" stroke-linecap="round"/><path d="M12 13.5V21" stroke="#3F8F4C" stroke-width="1.8" stroke-linecap="round"/><path d="M12 17.5c-1.6-1.6-3.6-1.6-4.6-.6 1.4 1.2 3.2 1.2 4.6.6zM12 16c1.4-1.4 3.2-1.5 4.2-.6-1.2 1-2.9 1.1-4.2.6z" fill="#3F8F4C"/></svg>',
  atras: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3D1F2B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  mas: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  mic: c => `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`,
  cam: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C2416B" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  gasto: '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#A65A1E" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M7 11l5 5 5-5"/><path d="M5 20h14"/></svg>',
  flor: s => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="#C2416B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 7c1.5-3 5-3 5 0s-3 4-5 6c-2-2-5-3-5-6s3.5-3 5 0z"/><path d="M12 13v8"/><path d="M12 17c-2-1-4-1-5 0"/></svg>`,
  cerrar: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3D1F2B" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ok: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>',
  ojo: '<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/></svg>',
};
const tagPago = v => v.ef && v.nq ? '<span class="tag t-mx">Las dos</span>' : v.nq ? '<span class="tag t-nq">Nequi</span>' : '<span class="tag t-ef">Efectivo</span>';
const nombreVenta = v => `${esc(v.modelo)}${v.cant > 1 ? `<span class="x">×${v.cant}</span>` : ''}`;

/* ---------- Navegación ---------- */
let vista = { v: 'hoy' };
let pendiente = null;          // aviso que se muestra al volver a la pantalla anterior
const quitarAvisos = () => document.querySelectorAll('.toast').forEach(t => t.remove());
function volverCon(fn) { pendiente = fn; history.back(); }
function ir(v, extra = {}, reemplazar = false) {
  quitarAvisos(); pararCuenta();
  vista = { v, ...extra };
  if (reemplazar) history.replaceState(vista, ''); else history.pushState(vista, '');
  pintar();
  window.scrollTo(0, 0);
}
window.addEventListener('popstate', e => {
  vista = e.state || { v: 'hoy' }; cerrarHoja(); quitarAvisos(); pararCuenta(); soltarMicrofono(); pintar();
  if (pendiente) { const f = pendiente; pendiente = null; f(); }
});
document.querySelectorAll('#nav button').forEach(b => b.addEventListener('click', () => ir(b.dataset.ir, b.dataset.ir === 'cierre' ? { f: hoy() } : {})));

function pintar() {
  facCallar();
  if (vista.v !== 'facturera') facPantalla(false);
  const app = $('#app');
  const conNav = ['hoy', 'historial', 'cierre'].includes(vista.v) && db.bienvenida;
  $('#nav').hidden = !conNav;
  document.body.classList.toggle('sin-nav', !conNav);
  document.body.classList.toggle('con-fac', vista.v === 'facturera');
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('si', b.dataset.ir === vista.v));
  if (!db.bienvenida) return vBienvenida(app);
  ({ hoy: vHoy, dictado: vDictado, foto: vFoto, ajustes: vAjustes, rosa: vRosa, venta: vVenta, gasto: vGasto, cierre: vCierre, dia: vDia, historial: vHistorial, facturera: vFacturera }[vista.v] || vHoy)(app);
}

/* ---------- Aviso flotante con Deshacer ---------- */
let toastT = null;
function toast(msg, deshacer, etiqueta = 'Deshacer') {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  clearTimeout(toastT);
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = `<span>${msg}</span>${deshacer ? `<button>${etiqueta}</button>` : ''}`;
  if (deshacer) t.querySelector('button').onclick = () => { deshacer(); t.remove(); };
  document.body.appendChild(t);
  toastT = setTimeout(() => t.remove(), deshacer ? 6000 : 3000);
}

/* ---------- Bienvenida ---------- */
function vBienvenida(app) {
  app.innerHTML = `<div class="bien">
    <div class="flor" style="align-self:center;width:96px;height:96px;border-radius:48px">${I.flor(52)}</div>
    <h1>¡Hola, Kamila!</h1>
    <p class="intro">Aquí vas a llevar tus ventas y la caja sin hacer cuentas a mano.</p>
    <div class="item"><i>1</i><div><b>Ponla en tu pantalla de inicio</b><span>En Safari toca el botón Compartir y luego «Agregar a inicio». Así se abre como una app y no se borra nada.</span></div></div>
    <div class="item"><i>2</i><div><b>Anota cada venta</b><span>Toca «Anotar venta», elige el modelo, el precio y si fue en efectivo o Nequi.</span></div></div>
    <div class="item"><i>3</i><div><b>Al final del día, cierra la caja</b><span>La app te dice cuánto debes tener en la caja y en Nequi.</span></div></div>
    <div style="flex-grow:1;min-height:20px"></div>
    <button class="btn" id="empezar">Empezar</button>
  </div>`;
  $('#empezar').onclick = () => { db.bienvenida = true; guardar(); ir('hoy', {}, true); };
}

/* ---------- Hoy ---------- */
function vHoy(app) {
  const f = hoy(), d = delDia(f), e = textoEstado(estadoCierre(f)), q = cuentaEfectivo(d);
  const ultimas = d.ventas.slice(-5).reverse();
  app.innerHTML = `
  <div class="top"><div><div class="fecha">${fechaLarga(f)}</div><h1>Hola, Kamila</h1></div><div class="botones-top"><button class="flor" id="bRosa" aria-label="Un detalle para ti">${I.rosa}</button><button class="flor" id="bAjustes" aria-label="Ajustes">${I.tuerca}</button></div></div>
  ${pocoSaldo() ? '<div class="alerta" style="margin:10px 16px 0">Queda poco saldo para leer fotos del cuaderno. Avísale a Jacobo.</div>' : ''}
  ${pendientes().length ? `<div class="alerta" style="margin:10px 16px 0">Tienes ${pendientes().length === 1 ? 'una foto' : pendientes().length + ' fotos'} sin leer: la leo cuando haya internet.</div>` : ''}
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:14px">
    <div><div class="etq">Vendido hoy</div><div class="grande num">${fmt(d.total)}</div>
      <div class="etq" style="font-weight:600">${d.prendas} ${d.prendas === 1 ? 'prenda' : 'prendas'} · ${d.ventas.length} ${d.ventas.length === 1 ? 'venta' : 'ventas'}${db.cierres[f] ? ` · <span class="${e.cl}" style="font-weight:800">Caja cerrada: ${e.t.toLowerCase()}</span>` : ''}</div></div>
    <div class="dos"><div class="caja c-ef"><b>Efectivo vendido</b><span class="num">${fmt(d.ef)}</span></div><div class="caja c-nq"><b>Nequi vendido</b><span class="num">${fmt(d.nq)}</span></div></div>
    ${d.gs ? `<div class="renglon" style="font-size:16px"><span>Gastos, pagados en efectivo</span><b style="color:var(--gs)">${fmt(-d.gs)}</b></div>` : ''}
    <div class="tener"><b>Debes tener en efectivo</b><span class="num">${fmt(q.consignar)}</span><p>${q.explica}</p>${q.consignar ? '<p><strong>Esto es lo que consignas.</strong></p>' : ''}</div>
    <div class="renglon base"><div><b>Base, aparte</b><p>${q.base < BASE ? q.explicaBase : 'Se queda en la caja, no la consignes.'}</p></div><b class="num">${fmt(q.base)}</b></div>
    ${db.cierres[f] ? `<button class="btn claro" id="reabrir" style="height:48px;font-size:16px">Reabrir caja de hoy · ${fechaLarga(f)}</button>` : ''}
  </section>
  <div class="acciones">
    <button class="btn" id="aVenta">${I.mas}Anotar venta</button>
    <div class="trio">
      <button class="cuadro" id="aDictar">${I.mic('#C2416B')}Dictar</button>
      <button class="cuadro" id="aFoto">${I.cam}Foto hoja</button>
      <button class="cuadro" id="aGasto">${I.gasto}Gasto</button>
    </div>
    ${facEntrada(f)}
  </div>
  <div class="titulo2"><h2>Últimas ventas</h2>${d.ventas.length ? '<button id="verTodas">Ver todas</button>' : ''}</div>
  <div class="lista">${ultimas.length ? ultimas.map(v => `<button class="fila" data-v="${v.id}"><span class="m">${nombreVenta(v)}</span>${tagPago(v)}<span class="v num">${fmt(v.total)}</span></button>`).join('') : '<div class="vacio">Aún no hay ventas hoy.<br>Toca «Anotar venta» para la primera.</div>'}</div>
  ${ultimas.length ? '<p class="nota pad">Toca una venta para cambiarla o borrarla.</p>' : ''}`;
  $('#aVenta').onclick = () => ir('venta');
  $('#aGasto').onclick = () => ir('gasto');
  $('#aDictar').onclick = () => empezarDictado(false);
  $('#aFoto').onclick = () => tomarFoto();
  $('#bAjustes').onclick = () => ir('ajustes');
  $('#bRosa').onclick = () => ir('rosa');
  const fa = $('#aFac'); if (fa) fa.onclick = () => facEntrar(f);
  const ra = $('#reabrir'); if (ra) ra.onclick = () => hojaReabrir(f);
  const vt = $('#verTodas'); if (vt) vt.onclick = () => ir('dia', { f });
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => hojaVenta(b.dataset.v));
}

/* ---------- Anotar venta ---------- */
function vVenta(app) {
  const s = { modelo: '', cant: 1, unit: 0, pago: '', efMx: 0, precioTocado: false };
  const top = modelosTop();
  app.innerHTML = `
  <div class="barra"><button class="redondo" id="volver" aria-label="Volver">${I.atras}</button><h1>Nueva venta</h1></div>
  <button class="dictar" id="vMic"><span class="bola">${I.mic('#fff')}</span><span><b>Toca y díctala</b><small>Ej.: «dos Lili a 25 mil, Nequi»</small></span></button>
  <div class="campo">
    <label for="modelo">¿Qué vendiste?</label>
    <input id="modelo" class="inp" list="modelosL" autocomplete="off" autocapitalize="sentences" placeholder="Ej.: Lili">
    <datalist id="modelosL">${aprendidos(db.ventas, 'modelo', 'unit', 200).map(m => `<option value="${esc(m.nombre)}">`).join('')}</datalist>
    ${top.length ? `<span class="nota" style="font-weight:700">Los que más vendes</span><div class="chips" id="chips">${top.map((m, i) => `<button class="chip" data-i="${i}">${esc(m.nombre)} · ${corto(m.valor)}</button>`).join('')}</div>` : '<span class="nota">Los modelos que vayas anotando aparecerán aquí como botones rápidos.</span>'}
  </div>
  <div class="dos" style="margin:18px 16px 0">
    <div style="display:flex;flex-direction:column;gap:8px"><span style="font-size:16px;font-weight:800">Cantidad</span>
      <div class="paso"><button id="menos" aria-label="Una menos">−</button><span id="cant">1</span><button id="masC" aria-label="Una más">+</button></div></div>
    <div style="display:flex;flex-direction:column;gap:8px"><label for="unit" style="font-size:16px;font-weight:800">Precio c/u</label>
      <input id="unit" class="inp precio num" inputmode="numeric" placeholder="$0" autocomplete="off"></div>
  </div>
  <p class="nota pad" id="pista">Puedes escribir «25» y queda $25.000.</p>
  <div class="campo">
    <span class="lb">¿Cómo pagó?</span>
    <div class="pagos"><button class="pago ef" data-p="ef">Efectivo</button><button class="pago nq" data-p="nq">Nequi</button><button class="pago mx" data-p="mx">Las dos</button></div>
    <div class="mixto" id="mixto" hidden>
      <div style="display:flex;flex-direction:column;gap:4px"><label for="efMx">En efectivo</label><input id="efMx" class="inp num" inputmode="numeric" placeholder="$0"></div>
      <div style="display:flex;flex-direction:column;gap:4px"><span class="lnq">Por Nequi</span><span class="fijo num" id="nqMx">$0</span></div>
    </div>
  </div>
  <div class="total-venta"><span>Total de esta venta</span><b class="num" id="total">$0</b></div>
  <p class="aviso pad" id="aviso" role="alert"></p>
  <div class="pie"><button class="btn" id="guardar">Guardar venta</button></div>`;

  const total = () => s.cant * s.unit;
  function refrescar() {
    $('#cant').textContent = s.cant;
    $('#total').textContent = fmt(total());
    app.querySelectorAll('.pago').forEach(b => b.classList.toggle('si', b.dataset.p === s.pago));
    $('#mixto').hidden = s.pago !== 'mx';
    $('#nqMx').textContent = fmt(Math.max(0, total() - s.efMx));
    if (s.unit && document.activeElement !== $('#unit')) $('#unit').value = fmt(s.unit);
    app.querySelectorAll('.chip').forEach(c => c.classList.toggle('si', top[c.dataset.i] && norm(top[c.dataset.i].nombre) === norm(s.modelo)));
  }
  function pistaPrecio() {
    const p = ultimoPrecio(s.modelo);
    $('#pista').textContent = p ? `La última vez lo dejaste a ${fmt(p)}. Si hoy es otro precio, cámbialo.` : 'Puedes escribir «25» y queda $25.000.';
  }
  $('#volver').onclick = () => history.back();
  $('#vMic').onclick = () => empezarDictado(true);
  $('#modelo').oninput = e => {
    s.modelo = e.target.value;
    const p = ultimoPrecio(s.modelo);
    if (p && !s.precioTocado) { s.unit = p; $('#unit').value = fmt(p); }
    pistaPrecio(); refrescar();
  };
  app.querySelectorAll('.chip').forEach(c => c.onclick = () => {
    const m = top[c.dataset.i];
    s.modelo = m.nombre; s.unit = m.valor; s.precioTocado = false;
    $('#modelo').value = m.nombre; $('#unit').value = fmt(m.valor);
    pistaPrecio(); refrescar();
  });
  $('#menos').onclick = () => { s.cant = Math.max(1, s.cant - 1); refrescar(); };
  $('#masC').onclick = () => { s.cant = Math.min(99, s.cant + 1); refrescar(); };
  $('#unit').oninput = e => { s.unit = pesos(e.target.value); s.precioTocado = true; refrescar(); };
  $('#unit').onblur = e => { if (s.unit) e.target.value = fmt(s.unit); };
  $('#unit').onfocus = e => { if (s.unit) e.target.value = String(s.unit); };
  app.querySelectorAll('.pago').forEach(b => b.onclick = () => { s.pago = b.dataset.p; refrescar(); if (s.pago === 'mx') $('#efMx').focus(); });
  $('#efMx').oninput = e => { s.efMx = pesos(e.target.value); refrescar(); };
  $('#efMx').onblur = e => { if (s.efMx) e.target.value = fmt(s.efMx); };
  $('#guardar').onclick = () => {
    const aviso = $('#aviso');
    const t = total();
    if (!s.modelo.trim()) { aviso.textContent = 'Escribe qué vendiste.'; $('#modelo').focus(); return; }
    if (!s.unit) { aviso.textContent = 'Falta el precio.'; $('#unit').focus(); return; }
    if (!s.pago) { aviso.textContent = 'Elige si fue en efectivo, Nequi o las dos.'; return; }
    if (s.pago === 'mx' && (s.efMx <= 0 || s.efMx >= t)) { aviso.textContent = `Lo de efectivo debe ser menos que ${fmt(t)}.`; $('#efMx').focus(); return; }
    const v = crearVenta(s);
    db.ventas.push(v); guardar();
    volverCon(() => toast(`Guardada: ${esc(v.modelo)} ${fmt(t)}`, () => { db.ventas = db.ventas.filter(x => x.id !== v.id); guardar(); pintar(); }));
  };
}

function crearVenta(s) {
  return { id: nuevoId(), fecha: hoy(), ts: Date.now(), modelo: nombreConocido(s.modelo, db.ventas, 'modelo'), cant: s.cant, unit: s.unit, ...montos(s) };
}

/* ---------- Dictar ventas ---------- */
let dict = null;        // { estado: 'escuchando'|'listo'|'error', texto, items, err }
let cuenta = null;      // cuenta regresiva para guardar sola
function pararCuenta() { if (cuenta) { clearInterval(cuenta.t); cuenta = null; } }
const completa = it => it.modelo && it.unit > 0 && it.pago && (it.pago !== 'mx' || (it.efMx > 0 && it.efMx < it.cant * it.unit));
function oirDictado() {
  pararCuenta();
  dict.estado = 'escuchando'; dict.err = '';
  escuchar({
    parcial: t => { dict.texto = t; const e = $('#dTexto'); if (e) e.textContent = `«${t}»`; },
    final: t => entenderDictado(t, true),
    error: (c, t) => { if (t) { entenderDictado(t, true); return; } dict.estado = 'error'; dict.err = mensajeError(c); if (vista.v === 'dictado') pintar(); },
  });
}
function empezarDictado(reemplazar) {
  dict = { estado: 'escuchando', texto: '', items: [], err: '' };
  if (!hayVoz()) { dict.estado = 'error'; dict.err = mensajeError('sin-voz'); }
  else oirDictado();                        // se arranca aquí, dentro del toque (el iPhone lo exige)
  ir('dictado', {}, reemplazar);
}
function entenderDictado(texto, conCuenta) {
  dict.texto = texto;
  const nuevos = entenderVentas(texto);
  dict.items = dict.items.concat(nuevos);
  dict.estado = nuevos.length ? 'listo' : 'error';
  dict.err = nuevos.length ? '' : `No entendí una venta en «${texto}». Di el modelo, el precio y cómo pagó.`;
  if (vista.v !== 'dictado') return;
  pintar();
  if (conCuenta && dict.items.length && dict.items.every(completa)) arrancarCuenta();
}
function arrancarCuenta() {
  pararCuenta();
  const dur = 3000, fin = Date.now() + dur;
  cuenta = { t: setInterval(() => {
    const falta = fin - Date.now();
    const b = $('#dBarra'), x = $('#dCuenta');
    if (b) b.style.width = `${Math.max(0, 100 - (falta / dur) * 100)}%`;
    if (x) x.textContent = `Se guarda sola en ${Math.max(1, Math.ceil(falta / 1000))} ${Math.ceil(falta / 1000) === 1 ? 'segundo' : 'segundos'}`;
    if (falta <= 0) { pararCuenta(); guardarDictado(); }
  }, 100) };
  const z = $('#dCuentaZona'); if (z) z.hidden = false;
}
function guardarDictado() {
  const listas = dict.items.filter(completa);
  if (!listas.length) return;
  const nuevas = listas.map((it, i) => ({ ...crearVenta(it), ts: Date.now() + i }));
  db.ventas.push(...nuevas); guardar();
  const ids = new Set(nuevas.map(v => v.id));
  const msg = nuevas.length === 1 ? `Guardada: ${esc(nuevas[0].modelo)} ${fmt(nuevas[0].total)}` : `Guardadas ${nuevas.length} ventas · ${fmt(nuevas.reduce((a, v) => a + v.total, 0))}`;
  dict = null;
  volverCon(() => toast(msg, () => { db.ventas = db.ventas.filter(x => !ids.has(x.id)); guardar(); pintar(); }));
}
function vDictado(app) {
  if (!dict) { ir('hoy', {}, true); return; }
  const esc2 = esc;
  const oyendo = dict.estado === 'escuchando';
  const todas = dict.items.length && dict.items.every(completa);
  const falta = it => !it.unit ? 'Falta el precio' : !it.pago ? 'Falta cómo pagó' : it.pago === 'mx' && !completa(it) ? 'Falta cuánto fue en efectivo' : '';
  app.innerHTML = `
  <div class="barra"><button class="redondo" id="dCerrar" aria-label="Cerrar">${I.cerrar}</button><h1>Dictar venta</h1></div>
  <div class="oido">
    <button class="microfono ${oyendo ? 'oyendo' : ''}" id="dMic" aria-label="${oyendo ? 'Escuchando' : 'Tocar para dictar'}"><span class="onda" aria-hidden="true"></span><span class="bola">${I.mic('#fff').replace(/width="26" height="26"/, 'width="44" height="44"')}</span></button>
    <span class="nota" style="font-weight:800">${oyendo ? 'Te escucho… di la venta' : dict.estado === 'error' ? '' : dict.items.length ? 'Te escuché:' : 'Toca el micrófono y di la venta'}</span>
    <p class="dicho" id="dTexto">${dict.texto ? `«${esc2(dict.texto)}»` : oyendo ? '' : 'Ej.: «dos Lili a 25 en efectivo y un crop top por Nequi»'}</p>
    ${oyendo ? '<button class="btn claro" id="dListo" style="width:auto;padding:0 26px;height:46px">Ya terminé</button>' : ''}
    ${dict.err ? `<p class="aviso" style="text-align:center;margin:0 18px">${esc2(dict.err)}</p>` : ''}
  </div>
  ${dict.items.length ? `<span class="nota" style="margin:20px 20px 8px;font-weight:800">Así lo anoté · toca una para cambiarla</span>
  <div class="lista">${dict.items.map((it, i) => `<button class="fila${falta(it) ? ' incompleta' : ''}" data-i="${i}">
      <span class="m">${esc2(it.modelo)}${it.cant > 1 ? `<span class="x">×${it.cant}</span>` : ''}${falta(it) ? `<small class="mal-t" style="display:block;font-size:13px">${falta(it)}</small>` : it.nota ? `<small style="display:block;font-size:13px;color:var(--suave);font-weight:700">${it.nota}</small>` : ''}</span>
      ${it.pago ? tagPago({ ef: it.pago !== 'nq', nq: it.pago !== 'ef' }) : ''}<span class="v num">${it.unit ? fmt(it.cant * it.unit) : '—'}</span></button>`).join('')}</div>` : ''}
  <form class="escribir" id="dForm">
    <label for="dEscrito" class="nota" style="font-weight:800">O escríbela (también puedes usar el micrófono del teclado)</label>
    <div style="display:flex;gap:8px"><input id="dEscrito" class="inp" style="flex:1;font-size:17px" autocomplete="off" autocapitalize="sentences" placeholder="Ej.: lili 25 nequi"><button class="btn" style="width:auto;padding:0 18px;height:56px;font-size:17px">Anotar</button></div>
  </form>
  <div style="flex-grow:1"></div>
  ${dict.items.length ? `<div class="pie">
    <div id="dCuentaZona" ${todas && cuenta ? '' : 'hidden'} style="margin-bottom:10px">
      <div id="dCuenta" style="font-size:16px;font-weight:900;text-align:center">Se guarda sola en 3 segundos</div>
      <div class="barrita" aria-hidden="true"><div id="dBarra"></div></div>
    </div>
    ${todas ? '' : '<p class="nota" style="text-align:center;margin:0 0 10px">Completa la venta marcada para poder guardar.</p>'}
    <div class="dos"><button class="btn claro" id="dNo" style="height:60px">No guardar</button><button class="btn" id="dSi" style="height:60px;font-size:18px" ${todas ? '' : 'disabled'}>${dict.items.length > 1 ? 'Guardar las ' + dict.items.length : 'Guardar ya'}</button></div>
  </div>` : ''}`;
  $('#dCerrar').onclick = () => { pararCuenta(); dict = null; history.back(); };
  $('#dMic').onclick = () => { if (dict.estado !== 'escuchando') { oirDictado(); pintar(); } };
  const l = $('#dListo'); if (l) l.onclick = () => { if (escuchaActual) try { escuchaActual.stop(); } catch (e) {} };
  $('#dForm').onsubmit = e => {
    e.preventDefault();
    const t = $('#dEscrito').value.trim(); if (!t) return;
    entenderDictado(t, true);
  };
  app.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    pararCuenta(); const z = $('#dCuentaZona'); if (z) z.hidden = true;
    const i = +b.dataset.i, it = dict.items[i];
    hojaEditar(it, {
      titulo: 'Revisa esta venta', guardarTxt: 'Listo',
      onGuardar: s => { dict.items[i] = { ...it, ...s, nota: '' }; pintar(); },
      borrarTxt: 'Quitar de la lista', confirmarTxt: `¿Quitar «${esc(it.modelo)}» de la lista?`,
      onBorrar: () => { dict.items.splice(i, 1); pintar(); },
    });
  });
  const no = $('#dNo'); if (no) no.onclick = () => { pararCuenta(); dict = null; history.back(); };
  const si = $('#dSi'); if (si) si.onclick = () => { pararCuenta(); guardarDictado(); };
}

/* ---------- Revisar la foto del cuaderno ---------- */
function vFoto(app) {
  if (!hoja) { ir('hoy', {}, true); return; }
  const h = hoja;
  const barra = `<div class="barra"><button class="redondo" id="fVolver" aria-label="Volver">${I.atras}</button><h1>${h.estado === 'lista' ? 'Revisa tu hoja' : 'Foto de la hoja'}</h1></div>`;
  const mini = h.imagen ? `<img src="${h.imagen}" alt="Tu foto" class="mini-foto">` : '<div class="mini-foto"></div>';
  if (h.estado !== 'lista') {
    app.innerHTML = `${barra}
    <section class="tarjeta" style="display:flex;gap:14px;align-items:center">${mini}
      <div style="display:flex;flex-direction:column;gap:4px">
        ${h.estado === 'leyendo' ? `<b style="font-size:18px">${h.otraVez ? 'Revisando otra vez…' : 'Leyendo tu hoja…'}</b><span class="nota">${h.otraVez ? 'Algo no cuadraba: la estoy leyendo con más cuidado.' : 'Tarda unos segundos.'}</span><div class="barrita cargando" aria-hidden="true"><div></div></div>`
        : h.estado === 'espera' ? '<b style="font-size:18px">Sin internet</b><span class="nota">Guardé la foto. La leo sola cuando vuelva la señal y te aviso.</span>'
        : `<b style="font-size:18px">No se pudo</b><span class="nota">${esc(h.err)}</span>`}
      </div></section>
    ${h.estado === 'leyendo' ? '' : '<div class="acciones"><button class="btn" id="fOtra">Tomar otra foto</button><button class="btn claro" id="fSalir">Volver al inicio</button></div>'}`;
    $('#fVolver').onclick = () => { hoja = null; history.back(); };
    const o = $('#fOtra'); if (o) o.onclick = () => { hoja = null; history.back(); setTimeout(tomarFoto, 50); };
    const s = $('#fSalir'); if (s) s.onclick = () => { hoja = null; history.back(); };
    return;
  }
  const falta = it => !it.modelo ? 'Falta el modelo' : !it.unit ? 'Falta el precio' : !it.pago ? 'Falta cómo pagó' : '';
  const dudosas = h.items.map((it, i) => ({ it, i })).filter(x => falta(x.it) || x.it.duda);
  const listas = h.items.filter(completa);
  const ef = listas.reduce((a, it) => a + montos(it).ef, 0), nq = listas.reduce((a, it) => a + montos(it).nq, 0);
  const todas = h.items.length && listas.length === h.items.length;
  const repetida = yaPasada(h.items, h.fecha);
  const fila = (it, i) => `<button class="fila${falta(it) || it.duda ? ' incompleta' : ''}" data-i="${i}"><span class="n">${i + 1}</span>
      <span class="m">${esc(it.modelo || '¿?')}${it.cant > 1 ? `<span class="x">×${it.cant}</span>` : ''}${falta(it) ? `<small class="mal-t" style="display:block;font-size:13px">${falta(it)}</small>` : it.duda ? `<small class="mal-t" style="display:block;font-size:13px">${esc(it.duda)}</small>` : ''}</span>
      ${it.pago ? tagPago({ ef: it.pago !== 'nq', nq: it.pago !== 'ef' }) : ''}<span class="v num">${it.unit ? fmt(it.cant * it.unit) : '—'}</span></button>`;
  app.innerHTML = `${barra}
  <section class="tarjeta" style="display:flex;gap:14px;align-items:center">${mini}
    <div style="display:flex;flex-direction:column;gap:3px"><b style="font-size:18px">Leí ${h.items.length} ${h.items.length === 1 ? 'venta' : 'ventas'}</b>
    ${h.fechaHoja ? `<span class="nota">Hoja del ${fechaCorta(h.fechaHoja)}</span>` : ''}<span class="nota ok-t" style="font-weight:800">Lista en ${h.segundos} ${h.segundos === 1 ? 'segundo' : 'segundos'}</span></div>
  </section>
  ${h.fechaHoja && h.fechaHoja !== hoy() ? `<div class="campo"><span class="lb">¿En qué día la guardo?</span><div class="chips">
    <button class="chip ${h.fecha === h.fechaHoja ? 'si' : ''}" data-fe="${h.fechaHoja}">${fechaLarga(h.fechaHoja)} (la de la hoja)</button>
    <button class="chip ${h.fecha === hoy() ? 'si' : ''}" data-fe="${hoy()}">Hoy</button></div></div>` : ''}
  ${repetida ? `<div class="alerta">Parece que esta hoja ya la pasaste: ese día ya están casi todas estas ventas. Si la guardas, quedarían repetidas.</div>` : ''}
  ${dudosas.length ? `<div class="alerta">Mira ${dudosas.length === 1 ? 'esta' : `estas ${dudosas.length}`} primero: tócala${dudosas.length === 1 ? '' : 's'} para revisar.</div>
    <div class="lista" style="margin-top:10px">${dudosas.map(x => fila(x.it, x.i)).join('')}</div>` : ''}
  <div class="titulo2"><h2>Todas las ventas</h2></div>
  <div class="lista">${h.items.map(fila).join('') || '<div class="vacio">No encontré ventas en la foto.</div>'}</div>
  <p class="nota pad">Toca cualquier línea para cambiarla o quitarla.</p>
  <div class="pie">
    <div class="tres" style="margin-bottom:10px"><div class="caja c-ef"><b>Efectivo</b><span class="num">${fmt(ef)}</span></div><div class="caja c-nq"><b>Nequi</b><span class="num">${fmt(nq)}</span></div><div class="caja c-ro"><b>Total</b><span class="num">${fmt(ef + nq)}</span></div></div>
    ${todas ? '' : '<p class="nota" style="text-align:center;margin:0 0 10px">Completa las líneas marcadas para poder guardar.</p>'}
    <button class="btn" id="fGuardar" ${todas ? '' : 'disabled'}>Guardar ${h.items.length === 1 ? 'la venta' : `las ${h.items.length} ventas`}</button>
  </div>`;
  $('#fVolver').onclick = () => { hoja = null; history.back(); };
  app.querySelectorAll('[data-fe]').forEach(b => b.onclick = () => { h.fecha = b.dataset.fe; pintar(); });
  app.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i, it = h.items[i];
    hojaEditar(it, {
      titulo: `Línea ${i + 1} de la hoja`, sub: it.duda ? esc(it.duda) : '', guardarTxt: 'Listo',
      onGuardar: s => { h.items[i] = { ...it, ...s, duda: '' }; pintar(); },
      borrarTxt: 'Quitar esta línea', confirmarTxt: `¿Quitar «${esc(it.modelo || 'esta línea')}» de la lista?`,
      onBorrar: () => { h.items.splice(i, 1); pintar(); },
    });
  });
  $('#fGuardar').onclick = () => {
    const base = h.fecha === hoy() ? Date.now() : aFecha(h.fecha).getTime() + 12 * 3600e3;
    const nuevas = h.items.map((it, i) => ({ ...crearVenta(it), fecha: h.fecha, ts: base + i }));
    db.ventas.push(...nuevas); guardar();
    const ids = new Set(nuevas.map(v => v.id)), f = h.fecha;
    hoja = null;
    volverCon(() => {
      toast(`Guardadas ${nuevas.length} ventas · ${fmt(nuevas.reduce((a, v) => a + v.total, 0))}${f !== hoy() ? ' (' + fechaCorta(f) + ')' : ''}`, () => { db.ventas = db.ventas.filter(x => !ids.has(x.id)); guardar(); pintar(); });
      setTimeout(revisarPendientes, 800);
    });
  };
}

/* ---------- Ajustes: botón de la tuerca en el inicio ---------- */
function vAjustes(app) {
  const s = saldoGuardado();
  app.innerHTML = `
  <div class="barra"><button class="redondo" id="aVolver" aria-label="Volver">${I.atras}</button><h1>Ajustes</h1></div>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:10px">
    <label for="clave" class="paso-t">Clave de la tienda</label>
    <input id="clave" class="inp" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" value="${esc(claveTienda())}">
    <button class="btn" id="aProbar" style="height:52px;font-size:17px">Guardar y probar</button>
    <p class="nota" id="aEstado">${claveTienda() ? 'Hay una clave guardada.' : 'Sin clave, la foto del cuaderno no funciona.'}</p>
  </section>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:10px">
    <span class="paso-t">Saldo para leer fotos</span>
    <div id="aSaldo" class="nota">${s ? textoSaldo(s) : 'Toca «Guardar y probar» para verlo.'}</div>
    <label for="recarga" style="font-size:15px;font-weight:800">Recargué para Kamila (US$)</label>
    <div style="display:flex;gap:8px"><input id="recarga" class="inp num" inputmode="decimal" placeholder="Ej.: 10" style="flex:1"><button class="btn claro" id="aRecarga" style="width:auto;padding:0 18px;height:56px">Sumar</button></div>
    <p class="nota">Cuando queden menos de US$${POCO_SALDO_USD} (≈ $5.000), a Kamila le sale «avísale a Jacobo».</p>
  </section>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:6px">
    <span class="paso-t">Este celular</span>
    <span class="nota">${db.ventas.length} ventas y ${db.gastos.length} gastos guardados.</span>
    <span class="nota nube-estado">${textoNube()}</span>
    <button class="btn claro" id="aSubir" style="height:52px;font-size:17px">Guardar copia ahora</button>
  </section>`;
  $('#aVolver').onclick = () => history.back();
  $('#aSubir').onclick = async () => { localStorage.setItem('kamila-nube-pend', '1'); await nubeRevisar(); await nubeSubir(); toast(textoNube() || 'Primero pon la clave de la tienda.'); };
  $('#aProbar').onclick = async () => {
    localStorage.setItem(CLAVE_TIENDA, $('#clave').value.trim().toUpperCase());
    $('#aEstado').textContent = 'Probando…';
    try { const r = await pedir('/saldo'); guardarSaldo(r); $('#aEstado').textContent = 'Clave correcta. La foto del cuaderno y la copia en la nube quedaron activadas.'; nubeRevisar(); $('#aSaldo').textContent = textoSaldo(r); }
    catch (e) { $('#aEstado').textContent = e.codigo === 'clave' ? 'Esa clave no es. Revísala.' : 'No hay conexión con el servidor. Revisa el internet.'; }
  };
  $('#aRecarga').onclick = async () => {
    const usd = parseFloat(String($('#recarga').value).replace(',', '.'));
    if (!(usd > 0)) return;
    try {
      const act = await pedir('/saldo');
      const r = await pedir('/saldo', { method: 'POST', body: JSON.stringify({ asignado: Math.round((act.restante + usd) * 100) / 100, reiniciar: true }) });
      guardarSaldo(r); $('#aSaldo').textContent = textoSaldo(r); $('#recarga').value = ''; toast(`Listo: quedan US$${r.restante.toFixed(2)} para fotos`);
    } catch (e) { toast('No se pudo guardar la recarga.'); }
  };
}
function textoSaldo(s) {
  return `Quedan US$${s.restante.toFixed(2)} de US$${s.asignado.toFixed(2)} · ${s.fotos} ${s.fotos === 1 ? 'foto leída' : 'fotos leídas'} (US$${s.gastado.toFixed(3)} gastados).`;
}

/* ---------- Anotar gasto ---------- */
function vGasto(app) {
  const s = { concepto: '', valor: 0, tocado: false };
  const top = gastosTop();
  const d = delDia(hoy());
  app.innerHTML = `<div class="gs-form">
  <div class="barra"><button class="redondo" id="volver" aria-label="Volver">${I.atras}</button><h1>Anotar un gasto</h1></div>
  <button class="dictar gs" id="gMic"><span class="bola">${I.mic('#fff')}</span><span><b id="gMicT">Toca y díctalo</b><small id="gMicS">Ej.: «carguero diez mil»</small></span></button>
  <div class="campo">
    <label for="concepto">¿En qué gastaste?</label>
    <input id="concepto" class="inp" autocomplete="off" autocapitalize="sentences" placeholder="Ej.: Carguero">
    ${top.length ? `<span class="nota" style="font-weight:700">Tus gastos de siempre</span><div class="chips">${top.map((g, i) => `<button class="chip" data-i="${i}">${esc(g.nombre)} · ${corto(g.valor)}</button>`).join('')}</div>` : ''}
  </div>
  <div class="campo">
    <label for="valor">¿Cuánto sacaste de la caja?</label>
    <input id="valor" class="inp precio num" inputmode="numeric" placeholder="$0" autocomplete="off" style="color:var(--gs-osc)">
    <span class="nota">Se resta solo del efectivo y aparece en el cierre de caja.</span>
  </div>
  <p class="aviso pad" id="aviso" role="alert"></p>
  <div class="pie"><button class="btn gs" id="guardar">Guardar gasto</button></div>
  <div class="titulo2"><h2>Gastos de hoy</h2></div>
  <div class="lista">${d.gastos.length ? d.gastos.map(g => `<button class="fila gasto" data-g="${g.id}"><span class="m">${esc(g.concepto)}</span><span class="v num">${fmt(-g.valor)}</span></button>`).join('') + `<div class="fila" style="background:#FFF9F4"><span class="m" style="font-weight:900">Total</span><span class="v num" style="color:var(--gs-osc)">${fmt(-d.gs)}</span></div>` : '<div class="vacio">Hoy no has sacado plata de la caja.</div>'}</div>
  </div>`;
  const refrescarChips = () => app.querySelectorAll('.chip').forEach(c => c.classList.toggle('si', norm(top[c.dataset.i].nombre) === norm(s.concepto)));
  $('#volver').onclick = () => history.back();
  $('#concepto').oninput = e => {
    s.concepto = e.target.value;
    const p = ultimoGasto(s.concepto);
    if (p && !s.tocado) { s.valor = p; $('#valor').value = fmt(p); }
    refrescarChips();
  };
  app.querySelectorAll('.chip').forEach(c => c.onclick = () => {
    const g = top[c.dataset.i]; s.concepto = g.nombre; s.valor = g.valor; s.tocado = false;
    $('#concepto').value = g.nombre; $('#valor').value = fmt(g.valor); refrescarChips();
  });
  $('#valor').oninput = e => { s.valor = pesos(e.target.value); s.tocado = true; };
  $('#valor').onblur = e => { if (s.valor) e.target.value = fmt(s.valor); };
  $('#valor').onfocus = e => { if (s.valor) e.target.value = String(s.valor); };
  app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => hojaGasto(b.dataset.g));
  $('#gMic').onclick = () => {
    const mic = $('#gMic');
    mic.classList.add('oyendo'); $('#gMicT').textContent = 'Te escucho…'; $('#gMicS').textContent = 'Di en qué y cuánto';
    escuchar({
      parcial: t => { $('#gMicS').textContent = `«${t}»`; },
      final: t => {
        mic.classList.remove('oyendo');
        const g = entenderGasto(t);
        if (g.concepto) { s.concepto = g.concepto; $('#concepto').value = g.concepto; }
        if (g.valor) { s.valor = g.valor; s.tocado = true; $('#valor').value = fmt(g.valor); }
        else if (g.concepto) { const p = ultimoGasto(g.concepto); if (p) { s.valor = p; $('#valor').value = fmt(p); } }
        refrescarChips();
        $('#gMicT').textContent = 'Toca para dictar otra vez';
        $('#gMicS').textContent = g.concepto ? `Entendí: ${g.concepto}${s.valor ? ' · ' + fmt(s.valor) : ''}. Revisa y guarda.` : `No entendí «${t}». Escríbelo abajo.`;
      },
      error: (c, t) => { mic.classList.remove('oyendo'); $('#gMicT').textContent = 'Toca y díctalo'; $('#gMicS').textContent = mensajeError(c); },
    });
  };
  $('#guardar').onclick = () => {
    if (!s.concepto.trim()) { $('#aviso').textContent = 'Escribe en qué gastaste.'; $('#concepto').focus(); return; }
    if (!s.valor) { $('#aviso').textContent = 'Falta cuánto sacaste.'; $('#valor').focus(); return; }
    const g = { id: nuevoId(), fecha: hoy(), ts: Date.now(), concepto: nombreConocido(s.concepto, db.gastos, 'concepto'), valor: s.valor };
    db.gastos.push(g); guardar();
    volverCon(() => toast(`Gasto guardado: ${esc(g.concepto)} ${fmt(g.valor)}`, () => { db.gastos = db.gastos.filter(x => x.id !== g.id); guardar(); pintar(); }));
  };
}

/* ---------- Hojas de cambiar / borrar ---------- */
function cerrarHoja() { document.querySelectorAll('.velo').forEach(v => v.remove()); }
function abrirHoja(html) {
  cerrarHoja(); quitarAvisos();
  const velo = document.createElement('div');
  velo.className = 'velo';
  velo.innerHTML = `<div class="hoja" role="dialog" aria-modal="true">${html}</div>`;
  velo.addEventListener('click', e => { if (e.target === velo) cerrarHoja(); });
  document.body.appendChild(velo);
  return velo;
}
/* Hoja para cambiar una venta: sirve para las guardadas y para las que vienen del dictado */
function hojaEditar(datos, op) {
  const s = { modelo: datos.modelo || '', cant: datos.cant || 1, unit: datos.unit || 0, pago: datos.pago || '', efMx: datos.efMx || 0 };
  const h = abrirHoja(`
    <span class="agarre" aria-hidden="true"></span>
    <div><h2>${op.titulo}</h2>${op.sub ? `<span class="nota">${op.sub}</span>` : ''}</div>
    <div class="campo"><label for="hM">Modelo</label><input id="hM" class="inp" value="${esc(s.modelo)}" autocapitalize="sentences"></div>
    <div class="dos">
      <div style="display:flex;flex-direction:column;gap:6px"><span style="font-size:15px;font-weight:800">Cantidad</span><div class="paso"><button id="hMenos" aria-label="Una menos">−</button><span id="hCant">${s.cant}</span><button id="hMas" aria-label="Una más">+</button></div></div>
      <div style="display:flex;flex-direction:column;gap:6px"><label for="hP" style="font-size:15px;font-weight:800">Precio c/u</label><input id="hP" class="inp precio num" inputmode="numeric" value="${s.unit ? fmt(s.unit) : ''}" placeholder="$0"></div>
    </div>
    <div class="pagos"><button class="pago ef" data-p="ef">Efectivo</button><button class="pago nq" data-p="nq">Nequi</button><button class="pago mx" data-p="mx">Las dos</button></div>
    <div class="mixto" id="hMx" hidden>
      <div style="display:flex;flex-direction:column;gap:4px"><label for="hEf">En efectivo</label><input id="hEf" class="inp num" inputmode="numeric" value="${s.efMx ? fmt(s.efMx) : ''}" placeholder="$0"></div>
      <div style="display:flex;flex-direction:column;gap:4px"><span class="lnq">Por Nequi</span><span class="fijo num" id="hNq"></span></div>
    </div>
    <div class="renglon"><span style="color:var(--suave);font-weight:800">Total</span><b class="num" id="hT" style="font-size:24px"></b></div>
    <p class="aviso" id="hAviso" role="alert"></p>
    <button class="btn" id="hGuardar" style="height:58px;font-size:18px">${op.guardarTxt || 'Guardar cambios'}</button>
    ${op.onBorrar ? `<div id="hBorrarZona"><button class="link-rojo" id="hBorrar" style="width:100%">${op.borrarTxt || 'Borrar esta venta'}</button></div>` : ''}`);
  const tot = () => s.cant * s.unit;
  const ref = () => {
    $('#hCant', h).textContent = s.cant; $('#hT', h).textContent = fmt(tot());
    h.querySelectorAll('.pago').forEach(b => b.classList.toggle('si', b.dataset.p === s.pago));
    $('#hMx', h).hidden = s.pago !== 'mx'; $('#hNq', h).textContent = fmt(Math.max(0, tot() - s.efMx));
  };
  ref();
  $('#hM', h).oninput = e => { s.modelo = e.target.value; };
  $('#hMenos', h).onclick = () => { s.cant = Math.max(1, s.cant - 1); ref(); };
  $('#hMas', h).onclick = () => { s.cant = Math.min(99, s.cant + 1); ref(); };
  $('#hP', h).oninput = e => { s.unit = pesos(e.target.value); ref(); };
  $('#hP', h).onblur = e => { if (s.unit) e.target.value = fmt(s.unit); };
  $('#hEf', h).oninput = e => { s.efMx = pesos(e.target.value); ref(); };
  h.querySelectorAll('.pago').forEach(b => b.onclick = () => { s.pago = b.dataset.p; ref(); });
  $('#hGuardar', h).onclick = () => {
    const t = tot(), av = $('#hAviso', h);
    if (!s.modelo.trim()) { av.textContent = 'Escribe el modelo.'; return; }
    if (!s.unit) { av.textContent = 'Falta el precio.'; return; }
    if (!s.pago) { av.textContent = 'Elige si fue en efectivo, Nequi o las dos.'; return; }
    if (s.pago === 'mx' && (s.efMx <= 0 || s.efMx >= t)) { av.textContent = `Lo de efectivo debe ser menos que ${fmt(t)}.`; return; }
    cerrarHoja();
    op.onGuardar({ ...s, modelo: s.modelo.trim() });
  };
  if (op.onBorrar) $('#hBorrar', h).onclick = () => {
    $('#hBorrarZona', h).innerHTML = `<div class="confirmar"><p>${op.confirmarTxt}</p>
      <div class="dos"><button class="btn claro" id="hNo" style="height:48px">No</button><button class="btn rojo" id="hSi" style="height:48px;font-size:17px">Sí, borrar</button></div></div>`;
    $('#hNo', h).onclick = () => cerrarHoja();
    $('#hSi', h).onclick = () => { cerrarHoja(); op.onBorrar(); };
  };
}
const pagoDe = v => v.ef && v.nq ? 'mx' : v.nq ? 'nq' : 'ef';
function montos(s) {          // de lo que hay en el formulario a total / efectivo / Nequi
  const total = s.cant * s.unit;
  const ef = s.pago === 'ef' ? total : s.pago === 'mx' ? s.efMx : 0;
  return { total, ef, nq: total - ef };
}
function hojaVenta(id) {
  const v = db.ventas.find(x => x.id === id);
  if (!v) return;
  const n = db.ventas.filter(x => x.fecha === v.fecha).sort((a, b) => a.ts - b.ts).indexOf(v) + 1;
  hojaEditar({ modelo: v.modelo, cant: v.cant, unit: v.unit, pago: pagoDe(v), efMx: v.ef && v.nq ? v.ef : 0 }, {
    titulo: `Venta ${n} · ${esc(v.modelo)}`, sub: `Anotada a las ${hora(v.ts)}`,
    onGuardar: s => { Object.assign(v, { modelo: nombreConocido(s.modelo, db.ventas.filter(x => x !== v), 'modelo'), cant: s.cant, unit: s.unit }, montos(s)); guardar(); pintar(); toast('Cambios guardados'); },
    confirmarTxt: `¿Borrar «${esc(v.modelo)} · ${fmt(v.total)} · ${v.ef && v.nq ? 'las dos' : v.nq ? 'Nequi' : 'efectivo'}»? Se quita de las cuentas del día.`,
    onBorrar: () => {
      const copia = { ...v };
      db.ventas = db.ventas.filter(x => x.id !== v.id); guardar(); pintar();
      toast('Venta borrada', () => { db.ventas.push(copia); guardar(); pintar(); });
    },
  });
}
function hojaGasto(id) {
  const g = db.gastos.find(x => x.id === id);
  if (!g) return;
  const s = { concepto: g.concepto, valor: g.valor };
  const h = abrirHoja(`
    <span class="agarre" aria-hidden="true"></span>
    <div><h2>Gasto · ${esc(g.concepto)}</h2><span class="nota">Anotado a las ${hora(g.ts)}</span></div>
    <div class="campo"><label for="gC">En qué</label><input id="gC" class="inp" value="${esc(g.concepto)}"></div>
    <div class="campo"><label for="gV">Cuánto</label><input id="gV" class="inp precio num" inputmode="numeric" value="${fmt(g.valor)}"></div>
    <p class="aviso" id="gAviso" role="alert"></p>
    <button class="btn gs" id="gGuardar" style="height:58px;font-size:18px">Guardar cambios</button>
    <div id="gBorrarZona"><button class="link-rojo" id="gBorrar" style="width:100%">Borrar este gasto</button></div>`);
  $('#gC', h).oninput = e => { s.concepto = e.target.value; };
  $('#gV', h).oninput = e => { s.valor = pesos(e.target.value); };
  $('#gV', h).onblur = e => { if (s.valor) e.target.value = fmt(s.valor); };
  $('#gGuardar', h).onclick = () => {
    if (!s.concepto.trim() || !s.valor) { $('#gAviso', h).textContent = 'Escribe en qué y cuánto.'; return; }
    Object.assign(g, { concepto: s.concepto.trim(), valor: s.valor }); guardar(); cerrarHoja(); pintar(); toast('Cambios guardados');
  };
  $('#gBorrar', h).onclick = () => {
    $('#gBorrarZona', h).innerHTML = `<div class="confirmar"><p>¿Borrar el gasto «${esc(g.concepto)} · ${fmt(g.valor)}»?</p>
      <div class="dos"><button class="btn claro" id="gNo" style="height:48px">No</button><button class="btn rojo" id="gSi" style="height:48px;font-size:17px">Sí, borrar</button></div></div>`;
    $('#gNo', h).onclick = () => cerrarHoja();
    $('#gSi', h).onclick = () => {
      const copia = { ...g };
      db.gastos = db.gastos.filter(x => x.id !== g.id); guardar(); cerrarHoja(); pintar();
      toast('Gasto borrado', () => { db.gastos.push(copia); guardar(); pintar(); });
    };
  };
}

/* ---------- Cierre de caja ---------- */
function vCierre(app) {
  const f = vista.f || hoy(), d = delDia(f), c = db.cierres[f], q = cuentaEfectivo(d);
  const esHoy = f === hoy();
  let contado = c ? c.contado : 0;
  app.innerHTML = `
  <div class="barra">${esHoy ? '' : `<button class="redondo" id="volver" aria-label="Volver">${I.atras}</button>`}<div><h1>Cierre de caja</h1><div class="sub">${fechaLarga(f)}</div></div></div>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:10px">
    <span class="paso-t">1 · Lo que vendiste</span>
    <div class="renglon"><span>Ventas en efectivo</span><b class="num" style="color:var(--ef-osc)">${fmt(d.ef)}</b></div>
    <div class="renglon"><span>Ventas por Nequi</span><b class="num" style="color:var(--nq-osc)">${fmt(d.nq)}</b></div>
  </section>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:10px">
    <span class="paso-t">2 · Lo que sacaste de la caja</span>
    ${d.gastos.length ? d.gastos.map(g => `<div class="renglon"><span>${esc(g.concepto)}</span><b class="num" style="color:var(--gs)">${fmt(-g.valor)}</b></div>`).join('') : '<span class="nota">No anotaste gastos este día.</span>'}
    ${esHoy ? '<button class="btn claro" id="otroGasto" style="height:44px;font-size:15px;border-style:dashed">+ Anotar otro gasto</button>' : ''}
  </section>
  <section class="tarjeta debe" style="display:flex;flex-direction:column;gap:12px">
    <span class="paso-t">3 · Lo que debes tener</span>
    <div class="tengo t-ef"><div><b>Efectivo</b><p>${q.explica}${q.consignar ? ' <strong>Esto es lo que consignas.</strong>' : ''}</p></div><span class="num">${fmt(q.consignar)}</span></div>
    <div class="tengo t-nq"><div><b>Nequi</b><p>Está en Nequi, no en la caja.</p></div><span class="num">${fmt(d.nq)}</span></div>
    <div class="tengo t-ba"><div><b>Base de la caja</b><p>${q.explicaBase}</p></div><span class="num">${fmt(q.base)}</span></div>
  </section>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:10px">
    <label class="paso-t" for="contado">4 · Cuenta todos los billetes de la caja</label>
    <p class="nota" style="margin:0;font-size:16px">El efectivo y la base juntos deben dar <b class="num">${fmt(d.debe)}</b>.</p>
    <input id="contado" class="inp precio num" inputmode="numeric" placeholder="Escribe lo que contaste" value="${c ? fmt(c.contado) : ''}" style="border:2px solid var(--rosa);padding:0 15px;height:58px;font-size:24px">
    <div id="resultado"></div>
    <label class="check"><input type="checkbox" id="nqOk" ${c && c.nequiOk ? 'checked' : ''}> Revisé Nequi y me llegaron ${fmt(d.nq)}</label>
  </section>
  <p class="aviso pad" id="aviso" role="alert"></p>
  <div class="pie"><button class="btn" id="cerrar">${c ? 'Guardar de nuevo' : 'Cerrar el día'}</button></div>
  ${c ? `<p class="nota pad" style="text-align:center">Ya cerraste este día a las ${hora(c.ts)}. Si cambias algo, vuelve a guardar.</p>
  <div class="pad" style="padding-top:0"><button class="btn claro" id="reabrirC">Reabrir caja · ${fechaLarga(f)}</button></div>` : ''}`;
  function resultado() {
    const r = $('#resultado');
    if (!contado) { r.innerHTML = ''; return; }
    const dif = contado - d.debe;
    if (dif === 0) r.innerHTML = `<div class="resultado ok">${I.ok}<div><strong>¡Cuadra perfecto!</strong>Deja ${fmt(q.base)} en la caja${q.consignar ? ` y consigna <b class="num">${fmt(q.consignar)}</b>` : '. No hay nada para consignar'}.</div></div>`;
    else r.innerHTML = `<div class="resultado mal">${I.ojo}<div><strong>${dif < 0 ? `Faltan ${fmt(-dif)}` : `Sobran ${fmt(dif)}`}</strong>${dif < 0 ? 'Revisa si falta anotar un gasto o si una venta quedó como efectivo y era Nequi.' : 'Revisa si falta anotar una venta o si una venta quedó como Nequi y era efectivo.'}</div></div>`;
  }
  resultado();
  const vol = $('#volver'); if (vol) vol.onclick = () => history.back();
  const og = $('#otroGasto'); if (og) og.onclick = () => ir('gasto');
  const rc = $('#reabrirC'); if (rc) rc.onclick = () => hojaReabrir(f);
  $('#contado').oninput = e => { contado = pesos(e.target.value); resultado(); };
  $('#contado').onblur = e => { if (contado) e.target.value = fmt(contado); };
  $('#contado').onfocus = e => { if (contado) e.target.value = String(contado); };
  $('#cerrar').onclick = () => {
    if (!contado) { $('#aviso').textContent = 'Escribe cuánto contaste en la caja.'; $('#contado').focus(); return; }
    db.cierres[f] = { contado, nequiOk: $('#nqOk').checked, ts: Date.now() };
    guardar();
    const e = textoEstado(estadoCierre(f));
    ir('dia', { f }, !esHoy);
    toast(`Día cerrado: ${e.t.toLowerCase()}`);
  };
}

/* ---------- Informe del día ---------- */
function vDia(app) {
  const f = vista.f || hoy(), d = delDia(f), e = textoEstado(estadoCierre(f)), q = cuentaEfectivo(d);
  const top = aprendidos(d.ventas, 'modelo', 'unit', 1)[0];
  app.innerHTML = `
  <div class="barra"><button class="redondo" id="volver" aria-label="Volver">${I.atras}</button><div><h1>${fechaLarga(f)}</h1><div class="sub ${e.cl}">${db.cierres[f] ? `Caja cerrada · ${e.t.toLowerCase()}` : 'Caja sin cerrar'}</div></div></div>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:12px">
    <div class="renglon"><span class="etq" style="font-size:16px">Vendido</span><b class="num" style="font-size:32px">${fmt(d.total)}</b></div>
    <div class="tres"><div class="caja c-ef"><b>Efectivo</b><span class="num">${fmt(d.ef)}</span></div><div class="caja c-nq"><b>Nequi</b><span class="num">${fmt(d.nq)}</span></div><div class="caja c-gs"><b>Gastos</b><span class="num">${fmt(d.gs)}</span></div></div>
    <div class="tener"><b>Efectivo para consignar</b><span class="num">${fmt(q.consignar)}</span><p>${q.explica}</p></div>
    <span class="nota">${d.prendas} ${d.prendas === 1 ? 'prenda' : 'prendas'} en ${d.ventas.length} ${d.ventas.length === 1 ? 'venta' : 'ventas'}${top ? ` · la que más salió: ${esc(top.nombre)} (${top.n})` : ''}</span>
  </section>
  <div class="titulo2" style="margin-bottom:2px"><h2>Lo que se vendió</h2></div>
  <p class="nota" style="margin:0 20px 8px">Toca una venta para cambiarla o borrarla.</p>
  <div class="lista">${d.ventas.length ? d.ventas.map((v, i) => `<button class="fila" data-v="${v.id}"><span class="n">${i + 1}</span><span class="m">${nombreVenta(v)}</span>${tagPago(v)}<span class="v num">${fmt(v.total)}</span></button>`).join('') : '<div class="vacio">No hay ventas este día.</div>'}</div>
  <div class="titulo2"><h2>Gastos</h2></div>
  <div class="lista">${d.gastos.length ? d.gastos.map(g => `<button class="fila gasto" data-g="${g.id}"><span class="m">${esc(g.concepto)}</span><span class="v num">${fmt(-g.valor)}</span></button>`).join('') : '<div class="vacio">Sin gastos.</div>'}</div>
  <div class="acciones">
    ${facEntrada(f)}
    <button class="btn claro" id="irCierre">${db.cierres[f] ? 'Ver el cierre de caja' : 'Hacer el cierre de caja'}</button>
    <button class="btn" id="compartir" style="height:58px;font-size:18px">Compartir este informe</button>
    <button class="btn claro borrar-dia" id="borrarDia">Eliminar este día</button>
  </div>`;
  $('#volver').onclick = () => history.back();
  app.querySelectorAll('[data-v]').forEach(b => b.onclick = () => hojaVenta(b.dataset.v));
  app.querySelectorAll('[data-g]').forEach(b => b.onclick = () => hojaGasto(b.dataset.g));
  const fa = $('#aFac'); if (fa) fa.onclick = () => facEntrar(f);
  $('#irCierre').onclick = () => ir('cierre', { f });
  $('#compartir').onclick = () => compartirTexto(textoInforme(f));
  $('#borrarDia').onclick = () => hojaEliminarDia(f, true);
}

/* ---------- Reabrir la caja: quita el cierre, las ventas no se tocan ---------- */
function hojaReabrir(f) {
  const esHoy = f === hoy(), nombre = `${esHoy ? 'de hoy, ' : 'del '}${fechaLarga(f).toLowerCase()}`;
  const h = abrirHoja(`
    <span class="agarre" aria-hidden="true"></span>
    <div><h2>¿Reabrir la caja ${nombre}?</h2><span class="nota">Se quita el cierre y deja de salir si sobra o falta plata. Todas las ventas y los gastos de ${esHoy ? 'hoy' : 'ese día'} siguen ahí y cuentan completos cuando vuelvas a cerrar: las de antes y las de después.</span></div>
    <div class="dos"><button class="btn claro" id="rNo">Cancelar</button><button class="btn" id="rSi" style="height:52px;font-size:17px">Sí, reabrir</button></div>`);
  $('#rNo', h).onclick = () => cerrarHoja();
  $('#rSi', h).onclick = () => {
    const antes = db.cierres[f];
    delete db.cierres[f]; guardar(); cerrarHoja(); pintar();
    toast(`Caja reabierta: ${fechaLarga(f)}`, () => { db.cierres[f] = antes; guardar(); pintar(); });
  };
}

/* ---------- Eliminar un día completo (con dos confirmaciones y Deshacer) ---------- */
function hojaEliminarDia(f, volver) {
  const d = delDia(f), cierre = db.cierres[f];
  const partes = [];
  if (d.ventas.length) partes.push(`${d.ventas.length} ${d.ventas.length === 1 ? 'venta' : 'ventas'} (${fmt(d.total)})`);
  if (d.gastos.length) partes.push(`${d.gastos.length} ${d.gastos.length === 1 ? 'gasto' : 'gastos'} (${fmt(d.gs)})`);
  if (cierre) partes.push('el cierre de caja');
  const lista = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0] || 'nada';
  const h = abrirHoja(`
    <span class="agarre" aria-hidden="true"></span>
    <div><h2>¿Eliminar el ${fechaLarga(f).toLowerCase()}?</h2><span class="nota">Se borra todo lo de ese día: ${lista}.</span></div>
    <div id="eZona"><div class="dos"><button class="btn claro" id="eNo">Cancelar</button><button class="btn rojo" id="eSi" style="height:52px;font-size:17px">Sí, eliminar</button></div></div>`);
  $('#eNo', h).onclick = () => cerrarHoja();
  $('#eSi', h).onclick = () => {
    // segunda confirmación: los botones cambian de lugar para que un doble toque no borre
    $('#eZona', h).innerHTML = `<div class="confirmar"><p>¿Estás segura? Vas a borrar ${lista} del ${fechaLarga(f).toLowerCase()}.</p>
      <div class="dos"><button class="btn rojo" id="eConfirmo" style="height:52px;font-size:16px" disabled>Confirmo, eliminar</button><button class="btn claro" id="eNo2" style="height:52px">No, déjalo</button></div></div>`;
    const c = $('#eConfirmo', h);
    setTimeout(() => { c.disabled = false; }, 900);
    $('#eNo2', h).onclick = () => cerrarHoja();
    c.onclick = () => {
      const quitadas = { ventas: d.ventas, gastos: d.gastos, cierre };
      db.ventas = db.ventas.filter(v => v.fecha !== f);
      db.gastos = db.gastos.filter(g => g.fecha !== f);
      delete db.cierres[f];
      guardar(); cerrarHoja();
      const aviso = () => toast(`Día eliminado: ${fechaCorta(f)}`, () => {
        db.ventas.push(...quitadas.ventas); db.gastos.push(...quitadas.gastos);
        if (quitadas.cierre) db.cierres[f] = quitadas.cierre;
        db.ventas.sort((a, b) => a.ts - b.ts); db.gastos.sort((a, b) => a.ts - b.ts);
        guardar(); pintar();
      });
      if (volver) volverCon(aviso); else { pintar(); aviso(); }
    };
  };
}
function textoInforme(f) {
  const d = delDia(f), e = textoEstado(estadoCierre(f)), q = cuentaEfectivo(d);
  const l = [`Ventas ${fechaLarga(f)}`, ''];
  d.ventas.forEach((v, i) => l.push(`${i + 1}. ${v.cant > 1 ? v.cant + ' ' : ''}${v.modelo} — ${fmt(v.total)} (${v.ef && v.nq ? `efectivo ${fmt(v.ef)} + Nequi ${fmt(v.nq)}` : v.nq ? 'Nequi' : 'efectivo'})`));
  l.push('', `Efectivo: ${fmt(d.ef)}`, `Nequi: ${fmt(d.nq)}`);
  if (d.gastos.length) { l.push('', 'Gastos:'); d.gastos.forEach(g => l.push(`- ${g.concepto}: ${fmt(g.valor)}`)); }
  l.push('', `TOTAL VENDIDO: ${fmt(d.total)} (${d.prendas} prendas)`, `EFECTIVO PARA CONSIGNAR: ${fmt(q.consignar)}${d.gs && q.consignar ? ` (${fmt(d.ef)} − ${fmt(d.gs)} de gastos)` : ''}`, `Base que queda en la caja: ${fmt(q.base)}`);
  if (db.cierres[f]) l.push(`Cierre: ${e.t}`);
  return l.join('\n');
}
async function compartirTexto(t) {
  try {
    if (navigator.share) { await navigator.share({ text: t }); return; }
    await navigator.clipboard.writeText(t); toast('Copiado. Pégalo en WhatsApp.');
  } catch (e) { if (e && e.name !== 'AbortError') toast('No se pudo compartir.'); }
}

/* ---------- Historial ---------- */
let rango = null;
function rangoDe(tipo) {
  const h = new Date(), f = fechaDe;
  if (tipo === 'semana') { const l = new Date(h); l.setDate(h.getDate() - ((h.getDay() + 6) % 7)); return { tipo, desde: f(l), hasta: f(h) }; }
  if (tipo === 'mes') return { tipo, desde: f(new Date(h.getFullYear(), h.getMonth(), 1)), hasta: f(h) };
  if (tipo === 'pasado') return { tipo, desde: f(new Date(h.getFullYear(), h.getMonth() - 1, 1)), hasta: f(new Date(h.getFullYear(), h.getMonth(), 0)) };
  return null;
}
function vHistorial(app) {
  if (!rango) rango = rangoDe('mes');
  const mesAct = cap(MESES[new Date().getMonth()]), mesAnt = cap(MESES[(new Date().getMonth() + 11) % 12]);
  const ventas = db.ventas.filter(v => v.fecha >= rango.desde && v.fecha <= rango.hasta);
  const gastos = db.gastos.filter(g => g.fecha >= rango.desde && g.fecha <= rango.hasta);
  const dias = [...new Set([...ventas.map(v => v.fecha), ...gastos.map(g => g.fecha)])].sort().reverse();
  const ef = ventas.reduce((s, v) => s + v.ef, 0), nq = ventas.reduce((s, v) => s + v.nq, 0);
  const prendas = ventas.reduce((s, v) => s + v.cant, 0), gs = gastos.reduce((s, g) => s + g.valor, 0);
  const conVentas = new Set(ventas.map(v => v.fecha)).size;
  const titulo = rango.desde === rango.hasta ? fechaLarga(rango.desde) : `Del ${fechaCorta(rango.desde)} al ${fechaCorta(rango.hasta)}`;
  app.innerHTML = `
  <div class="top"><h1>Historial</h1></div>
  <div class="chips" style="margin:8px 16px 0">
    <button class="chip ${rango.tipo === 'semana' ? 'si' : ''}" data-r="semana">Esta semana</button>
    <button class="chip ${rango.tipo === 'mes' ? 'si' : ''}" data-r="mes">${mesAct}</button>
    <button class="chip ${rango.tipo === 'pasado' ? 'si' : ''}" data-r="pasado">${mesAnt}</button>
  </div>
  <div class="fechas">
    <label><span>DESDE</span><input type="date" id="desde" value="${rango.desde}" max="${hoy()}"></label>
    <label><span>HASTA</span><input type="date" id="hasta" value="${rango.hasta}" max="${hoy()}"></label>
  </div>
  <section class="tarjeta" style="display:flex;flex-direction:column;gap:14px">
    <div><div class="etq">Vendido · ${titulo}</div><div class="grande num" style="font-size:40px">${fmt(ef + nq)}</div>
      <div class="etq" style="font-weight:600">${prendas} prendas · ${conVentas} ${conVentas === 1 ? 'día' : 'días'}${conVentas ? ` · promedio ${fmt((ef + nq) / conVentas)} por día` : ''}</div></div>
    <div class="dos"><div class="caja c-ef"><b>Efectivo</b><span class="num">${fmt(ef)}</span></div><div class="caja c-nq"><b>Nequi</b><span class="num">${fmt(nq)}</span></div></div>
    ${gs ? `<div class="renglon" style="font-size:16px"><span>Gastos de la caja</span><b class="num" style="color:var(--gs)">${fmt(-gs)}</b></div>` : ''}
  </section>
  <div class="titulo2"><h2>Día por día</h2></div>
  <div class="dias">${dias.length ? dias.map(f => { const d = delDia(f), e = textoEstado(estadoCierre(f)); return `<article class="dia-tarjeta">
      <div class="dia-cab"><div><b>${fechaLarga(f)}</b><small class="${e.cl}">${e.t}</small></div><span class="num">${fmt(d.total)}</span></div>
      <div class="dia-datos">
        <span>${d.prendas} ${d.prendas === 1 ? 'prenda' : 'prendas'} · ${d.ventas.length} ${d.ventas.length === 1 ? 'venta' : 'ventas'}</span>
        <span class="ok-ef">Efectivo ${fmt(d.ef)}</span><span class="ok-nq">Nequi ${fmt(d.nq)}</span>
        ${d.gs ? `<span class="ok-gs">Gastos ${fmt(d.gs)}</span>` : ''}
      </div>
      <div class="dia-botones"><button class="btn claro" data-f="${f}">Ver detalle</button><button class="btn claro borrar-dia" data-borrar="${f}">Eliminar día</button></div>
      ${facEntrada(f, true)}
    </article>`; }).join('') : '<div class="vacio">No hay ventas en estas fechas.</div>'}</div>
  ${ventas.length || gastos.length ? '<div class="pie"><button class="btn claro" id="excel">Bajar Excel de estas fechas</button></div>' : ''}
  ${claveTienda() ? `<p class="nota pad nube-estado" style="text-align:center">${textoNube()}</p>` : ''}`;
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rango = rangoDe(b.dataset.r); pintar(); });
  const cambio = () => {
    let a = $('#desde').value, b = $('#hasta').value;
    if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    rango = { tipo: 'libre', desde: a, hasta: b }; pintar();
  };
  $('#desde').onchange = cambio; $('#hasta').onchange = cambio;
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => ir('dia', { f: b.dataset.f }));
  app.querySelectorAll('[data-fac]').forEach(b => b.onclick = () => facEntrar(b.dataset.fac));
  app.querySelectorAll('[data-borrar]').forEach(b => b.onclick = () => hojaEliminarDia(b.dataset.borrar, false));
  const ex = $('#excel'); if (ex) ex.onclick = () => bajarExcel(ventas, gastos);
}
async function bajarExcel(ventas, gastos) {
  const q = s => `"${String(s).replace(/"/g, '""')}"`;
  const filas = [['Fecha', 'Tipo', 'Producto', 'Cantidad', 'Precio c/u', 'Total', 'Pago', 'Efectivo', 'Nequi'].join(';')];   // sin la hora
  const todo = [...ventas.map(v => ({ ...v, tipo: 'Venta' })), ...gastos.map(g => ({ ...g, tipo: 'Gasto' }))].sort((a, b) => a.ts - b.ts);
  for (const x of todo) {
    if (x.tipo === 'Venta') filas.push([x.fecha, 'Venta', q(x.modelo), x.cant, x.unit, x.total, x.ef && x.nq ? 'Efectivo y Nequi' : x.nq ? 'Nequi' : 'Efectivo', x.ef, x.nq].join(';'));
    else filas.push([x.fecha, 'Gasto', q(x.concepto), '', '', -x.valor, 'Sale de la caja', -x.valor, ''].join(';'));
  }
  const nombre = `ventas-kamila-${rango.desde}-a-${rango.hasta}.csv`;
  const blob = new Blob(['\ufeff' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  try {
    const file = new File([blob], nombre, { type: 'text/csv' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nombre }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- Arranque ---------- */
history.replaceState(vista, '');
pintar();
setTimeout(revisarPendientes, 2000);
setTimeout(nubeRevisar, 1200);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
