// Utilidades compartidas por todas las pantallas del panel.
export function h(tag, props, ...hijos) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'checked' || k === 'value' || k === 'disabled' || k === 'hidden') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const c of hijos.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c))
  return el
}
export const iconoCheck = () => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', 'M3.5 8.5l3 3 6-7'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '2.2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round')
  s.append(p); return s
}
// replaceChildren convertiría un null en el texto «null»: aquí se descartan.
const _llenar = Element.prototype.replaceChildren
Element.prototype.replaceChildren = function (...n) { return _llenar.apply(this, n.flat(Infinity).filter((c) => c != null && c !== false)) }
export const pill = (texto, tipo = '') => h('span', { class: `pill ${tipo}`.trim() }, texto)
export const detalle = (j) => ('codigo' in j || /^Meta respondió/.test(j.error) ? 'Meta dice: ' : '') + String(j.error).replace(/^Meta respondió \d+: /, '')
export const $ = (id) => document.getElementById(id)

// En la demo publicada (window.MDC_ESTATICO) no hay servidor: se leen archivos JSON ya calculados y nada se guarda.
export const ESTATICO = typeof window !== 'undefined' && window.MDC_ESTATICO === true
export const MSG_DEMO = 'Esta es una demostración. Descarga el kit para usarlo con tus datos.'
async function apiEstatica(ruta, cuerpo) {
  if (cuerpo !== undefined) return { ok: false, error: MSG_DEMO, demo: true }
  const u = new URL(ruta, 'http://demo.local')
  const nombre = u.pathname.replace(/^\/api\//, '')
  const dias = u.searchParams.get('dias')
  try {
    const r = await fetch(new URL(`./api/${nombre}${dias ? `-${dias}` : ''}.json`, import.meta.url))
    if (!r.ok) return { ok: false, error: 'Esa pantalla no está en la demostración.' }
    return await r.json()
  } catch { return { ok: false, error: 'No pude cargar la demostración.' } }
}

export async function api(ruta, cuerpo) {
  if (ESTATICO) return apiEstatica(ruta, cuerpo)
  try {
    const r = await fetch(ruta, cuerpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
    $('red').hidden = true
    return await r.json().catch(() => ({ ok: false, error: 'El panel respondió algo que no entiendo.' }))
  } catch {
    $('red').hidden = false
    return { ok: false, error: 'No pude hablar con el panel. ¿Sigue abierto?' }
  }
}


// ---------- Formatos ----------
export const fmtN = (n) => (n == null ? '—' : Number(n).toLocaleString('es-CL', { maximumFractionDigits: 0 }))
export const fmtD = (n, d = 1) => (n == null ? '—' : Number(n).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }))
export const fmtUsd = (n, d = 0) => (n == null ? '—' : `USD ${Number(n).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d })}`)
export const fmtPct = (f, d = 0) => (f == null ? '—' : `${(f * 100).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d })} %`)
export function fmtDuracion(min) {
  if (min == null) return '—'
  if (min < 1) return 'menos de 1 min'
  if (min < 90) return `${Math.round(min)} min`
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h < 48 ? `${h} h ${m ? `${m} min` : ''}`.trim() : `${Math.round(h / 24)} días`
}
export const hace = (ms) => (ms == null ? '' : `hace ${fmtDuracion(ms / 60000)}`)
export function fmtFechaHora(iso) {
  const d = new Date(iso)
  if (isNaN(d)) return String(iso || '—')
  const dia = d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '')
  return `${dia} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export function fmtCita(texto, ms) { // «2026-11-20 10:00» → «vie 20 nov, 10:00»
  if (!texto) return 'sin fecha'
  const d = new Date(ms ?? NaN)
  if (isNaN(d)) return texto
  const dia = d.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })
  return /\d:\d/.test(texto) ? `${dia}, ${texto.slice(-5)}` : dia
}
