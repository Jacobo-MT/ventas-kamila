/* Foto del cuaderno: se toma, se achica, se manda al servidor (que tiene la llave de Gemini)
   y vuelve como lista para revisar. Se carga antes de app.js y usa sus funciones al correr. */
'use strict';

const SERVIDOR = 'https://ventas-kamila.tienda-rappi.workers.dev';
const CLAVE_TIENDA = 'kamila-clave';
const PENDIENTES = 'kamila-fotos-pendientes';
const POCO_SALDO_USD = 1.25;          // ≈ $5.000 pesos: ahí sale el aviso "avísale a Jacobo"

const claveTienda = () => localStorage.getItem(CLAVE_TIENDA) || '';
async function pedir(ruta, op = {}) {
  const r = await fetch(SERVIDOR + ruta, { ...op, headers: { 'Content-Type': 'application/json', 'X-Clave': claveTienda(), ...(op.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'servidor'); e.codigo = j.error || 'servidor'; throw e; }
  return j;
}
function guardarSaldo(s) { if (s) localStorage.setItem('kamila-saldo', JSON.stringify({ ...s, ts: Date.now() })); }
function saldoGuardado() { try { return JSON.parse(localStorage.getItem('kamila-saldo')); } catch (e) { return null; } }
const pocoSaldo = () => { const s = saldoGuardado(); return s && s.asignado > 0 && s.restante < POCO_SALDO_USD; };

/* Achicar la foto: el lado largo a 1536 px en JPEG (≈200–300 KB) */
function achicar(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const max = 1536, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('imagen')); };
    img.src = url;
  });
}

/* De lo que leyó Gemini a ventas para revisar */
function aItems(leido) {
  return (leido.lineas || []).map(l => {
    const cant = Math.max(1, parseInt(l.cant, 10) || 1);
    let total = Math.round(+l.total || 0), unit = Math.round(+l.unitario || 0);
    if (unit && unit < 1000) unit *= 1000;
    if (total && total < 1000) total *= 1000;
    if (!unit && total) unit = Math.round(total / cant);
    const p = sinTildes(String(l.pago || ''));
    const pago = /nequi/.test(p) ? 'nq' : /efectivo/.test(p) ? 'ef' : '';
    let duda = String(l.duda || '').trim();
    if (pago === 'ef' && l.resaltado === true) duda = duda || 'Dice efectivo pero está resaltado. ¿Fue Nequi?';
    if (pago === 'nq' && l.resaltado === false) duda = duda || 'Dice Nequi pero no está resaltado. Revisa.';
    if (total && unit && total !== unit * cant) duda = duda || `El total (${fmt(total)}) no da con ${cant} × ${fmt(unit)}.`;
    return { modelo: l.modelo ? buscarModelo(String(l.modelo)) : '', cant, unit, pago, efMx: 0, duda };
  }).filter(it => it.modelo || it.unit);
}
const necesitaFlash = items => !items.length || items.some(it => it.duda || !it.pago || !it.unit || !it.modelo);

/* ---------- Estado de la foto en curso ---------- */
let hoja = null;   // { estado: 'leyendo'|'lista'|'error'|'espera', imagen, items, fecha, fechaHoja, err, segundos }

function tomarFoto() {
  if (!claveTienda()) { toast('La foto aún no está activada. Pídele a Jacobo que la active.'); return; }
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
  inp.style.display = 'none';
  inp.onchange = async () => {
    const f = inp.files && inp.files[0]; inp.remove();
    if (!f) return;
    hoja = { estado: 'leyendo', imagen: '', items: [], err: '' };
    ir('foto');
    try { hoja.imagen = await achicar(f); } catch (e) { hoja.estado = 'error'; hoja.err = 'No pude abrir esa foto. Intenta tomarla otra vez.'; pintar(); return; }
    pintar();
    leerHoja();
  };
  document.body.appendChild(inp);
  inp.click();
}

async function leerHoja() {
  const datos = hoja.imagen.split(',')[1];
  const t0 = Date.now();
  try {
    let r = await pedir('/foto', { method: 'POST', body: JSON.stringify({ imagen: datos, modelo: 'lite' }) });
    let items = aItems(r);
    if (necesitaFlash(items)) {                 // algo no cuadra: se lee otra vez con el modelo más preciso
      if (vista.v === 'foto') { hoja.otraVez = true; pintar(); }
      try {
        const r2 = await pedir('/foto', { method: 'POST', body: JSON.stringify({ imagen: datos, modelo: 'flash' }) });
        const items2 = aItems(r2);
        if (items2.length >= items.length) { r = r2; items = items2; }
      } catch (e) { /* si falla, queda la primera lectura */ }
    }
    guardarSaldo(r.saldo);
    const fh = /^\d{4}-\d{2}-\d{2}$/.test(r.fecha || '') && r.fecha <= hoy() && r.fecha >= '2025-01-01' ? r.fecha : '';
    Object.assign(hoja, { estado: 'lista', items, fechaHoja: fh, fecha: fh || hoy(), segundos: Math.round((Date.now() - t0) / 1000) });
  } catch (e) {
    if (!navigator.onLine || e.name === 'TypeError') {          // sin internet: se guarda y se lee luego
      dejarPendiente(hoja.imagen);
      hoja.estado = 'espera';
    } else {
      hoja.estado = 'error';
      hoja.err = e.codigo === 'sin-saldo' ? 'Se acabó el saldo para leer fotos. Avísale a Jacobo. Mientras, anota a mano o por voz.'
        : e.codigo === 'clave' ? 'La clave de la tienda no es correcta. Pídele a Jacobo que la revise.'
        : 'No pude leer la hoja. Intenta con otra foto, con buena luz y la hoja completa.';
    }
  }
  if (vista.v === 'foto') pintar();
}

/* Fotos tomadas sin internet: se leen cuando vuelve la señal */
function pendientes() { try { return JSON.parse(localStorage.getItem(PENDIENTES)) || []; } catch (e) { return []; } }
function dejarPendiente(img) {
  const p = pendientes(); p.push({ img, ts: Date.now() });
  try { localStorage.setItem(PENDIENTES, JSON.stringify(p.slice(-3))); } catch (e) { /* sin espacio */ }
}
function revisarPendientes() {
  const p = pendientes();
  if (!p.length || !navigator.onLine || hoja || !claveTienda()) return;
  const sig = p.shift(); localStorage.setItem(PENDIENTES, JSON.stringify(p));
  hoja = { estado: 'leyendo', imagen: sig.img, items: [], err: '', deEspera: true };
  leerHoja().then(() => {
    if (hoja && hoja.estado === 'lista' && vista.v !== 'foto') toast('Ya leí la hoja que tomaste sin internet', () => ir('foto'), 'Revisar');
  });
}
window.addEventListener('online', () => setTimeout(revisarPendientes, 1500));

/* ¿Esta hoja ya se pasó? (mismas ventas el mismo día) */
function yaPasada(items, fecha) {
  const delDia = db.ventas.filter(v => v.fecha === fecha).map(v => `${sinTildes(v.modelo)}|${v.total}`);
  if (!delDia.length || items.length < 3) return false;
  let iguales = 0;
  for (const it of items) { const k = `${sinTildes(it.modelo)}|${it.cant * it.unit}`; const i = delDia.indexOf(k); if (i >= 0) { iguales++; delDia.splice(i, 1); } }
  return iguales / items.length >= 0.7;
}
