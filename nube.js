/* Copia de seguridad automática en la nube (servidor de Cloudflare).
   - Cada cambio se sube solo a los 2 s (si no hay internet, cuando vuelva).
   - La primera vez en un celular, se juntan los datos de la nube con los del celular:
     así, si se borra la app o cambia de iPhone, las ventas vuelven al poner la clave.
   Usa pedir() y claveTienda() de foto.js, y db/guardar() de app.js. */
'use strict';

const NUBE_OK = 'kamila-nube-ok';       // este celular ya se juntó con la nube
const NUBE_TS = 'kamila-nube-ts';       // última subida buena
const NUBE_PEND = 'kamila-nube-pend';   // hay cambios sin subir
let nubeT = null, nubeSubiendo = false;

function nubeMarcar() {                 // se llama desde guardar()
  localStorage.setItem(NUBE_PEND, '1');
  clearTimeout(nubeT);
  nubeT = setTimeout(nubeSubir, 2000);
}
async function nubeSubir() {
  if (!claveTienda() || !localStorage.getItem(NUBE_OK) || nubeSubiendo || !navigator.onLine) return;
  if (!localStorage.getItem(NUBE_PEND)) return;
  nubeSubiendo = true;
  try {
    localStorage.removeItem(NUBE_PEND);
    await pedir('/datos', { method: 'PUT', body: JSON.stringify({ ...db, subido: Date.now() }) });
    localStorage.setItem(NUBE_TS, String(Date.now()));
  } catch (e) {
    localStorage.setItem(NUBE_PEND, '1');
  }
  nubeSubiendo = false;
  pintarNube();
}

/* Juntar la nube con este celular (solo la primera vez en el celular) */
async function nubeRevisar() {
  if (!claveTienda() || !navigator.onLine) return;
  if (localStorage.getItem(NUBE_OK)) { nubeSubir(); return; }
  let nube;
  try { nube = await pedir('/datos'); } catch (e) { return; }
  let traidas = 0;
  if (nube && Array.isArray(nube.ventas)) {
    const juntar = (mias, otras) => {
      const ids = new Set(mias.map(x => x.id));
      const nuevas = otras.filter(x => x && x.id && !ids.has(x.id));
      return [mias.concat(nuevas), nuevas.length];
    };
    let n;
    [db.ventas, n] = juntar(db.ventas, nube.ventas); traidas += n;
    [db.gastos, n] = juntar(db.gastos, nube.gastos || []);
    for (const [f, c] of Object.entries(nube.cierres || {})) if (!db.cierres[f] || (c.ts || 0) > (db.cierres[f].ts || 0)) db.cierres[f] = c;
    if (nube.bienvenida) db.bienvenida = true;
    db.ventas.sort((a, b) => a.ts - b.ts); db.gastos.sort((a, b) => a.ts - b.ts);
  }
  localStorage.setItem(NUBE_OK, '1');
  guardar();                // deja marcado para subir lo juntado
  nubeSubir();
  if (traidas) { pintar(); toast(`Recuperé ${traidas} ${traidas === 1 ? 'venta' : 'ventas'} de la copia en la nube`); }
}

function textoNube() {
  if (!claveTienda()) return '';
  const ts = +localStorage.getItem(NUBE_TS) || 0;
  if (localStorage.getItem(NUBE_PEND) && !navigator.onLine) return 'Copia en la nube: pendiente, se guarda cuando haya internet.';
  if (!ts) return 'Copia en la nube: preparando…';
  const d = new Date(ts), h = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  const cuando = d.toDateString() === new Date().toDateString() ? `hoy ${h}` : `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${h}`;
  return `Copia en la nube guardada ${cuando}`.replace(/\.?$/, '.');
}
function pintarNube() { document.querySelectorAll('.nube-estado').forEach(e => { e.textContent = textoNube(); }); }

window.addEventListener('online', () => setTimeout(() => { nubeRevisar(); }, 1000));
document.addEventListener('visibilitychange', () => { if (document.hidden) nubeSubir(); });
