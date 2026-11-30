// La cabina: barra superior, pestañas fijas, KPI, y la pestaña Implementación (los pasos de pasos.mjs).
import { PASOS } from './pasos.mjs'
import { h, pill, api, $, iconoCheck, ESTATICO, MSG_DEMO } from './util.mjs'
import { S, IDS, firma, progresoLimpio, aplicarEstado, hooks, q } from './estado.mjs'
import { ACCIONES, recargarTodo } from './widgets.mjs'
ACCIONES['elegir-embudo'] = accionElegirEmbudo
ACCIONES['guiones'] = accionGuiones
import { barraKpis, vistaHoy, vistaMarketing, vistaEmbudo, vistaLlamadas, hayEditorAbierto } from './vistas.mjs'
import { vistaConfig } from './config.mjs'
import { bloqueEmbudos, bloqueTabla, bloqueRecomendacion, accionElegirEmbudo, accionGuiones, franjaEmbudo, botonesAgente } from './bloques.mjs'

const PESTANAS = [['hoy', 'Hoy'], ['marketing', 'Marketing'], ['embudo', 'Embudo'], ['llamadas', 'Llamadas'], ['config', 'Configuración'], ['impl', 'Implementación']]
const CON_DATOS = ['hoy', 'marketing', 'embudo', 'llamadas']
const CON_KPI = ['hoy', 'marketing', 'embudo']
const CARGA_PANEL = [...CON_DATOS, 'config'] // Configuración también lee el panel (puntaje de salud)
const VISTAS = { hoy: vistaHoy, marketing: vistaMarketing, embudo: vistaEmbudo, llamadas: vistaLlamadas }
const guardado = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v) } catch { return null } }

// ---------- Guardar progreso (de a uno, en orden) ----------
let colaGuardado = Promise.resolve(), guardando = 0
function guardarProgreso() {
  if (ESTATICO) return Promise.resolve() // la demo no guarda nada
  const copia = progresoLimpio(JSON.parse(firma(S.progreso)))
  // Valores explícitos: null borra lo que ya no está elegido o definido (si falta la clave, el servidor conserva lo guardado).
  copia.embudo ??= null; copia.cpl_max ??= null
  guardando++
  colaGuardado = colaGuardado.then(async () => {
    const j = await api('/api/progreso', copia)
    if (j.ok) S.sigProg = firma(progresoLimpio(j.progreso))
    guardando--
  })
  return colaGuardado
}

// ---------- Barra superior ----------
function pintarControles() {
  const vivo = !!S.estado?.env.CAPI_LIVE
  const m = $('modo'); m.textContent = vivo ? 'En vivo' : 'Simulación'; m.className = `pill ${vivo ? 'vivo' : ''}`.trim()
  m.title = vivo ? 'Cada aviso se manda de verdad a Meta' : 'No se manda nada a Meta, solo se muestra lo que se mandaría'
  $('rango').replaceChildren(...[7, 30, 90].map((d) => h('button', { type: 'button', class: `seg${S.dias === d ? ' activo' : ''}`, 'aria-pressed': String(S.dias === d), onclick: () => cambiarRango(d) }, `${d} días`)))
  $('datos').replaceChildren(
    h('button', { type: 'button', class: `seg${S.ejemplo ? ' activo' : ''}`, 'aria-pressed': String(S.ejemplo), onclick: () => cambiarDatos(true) }, 'Datos de ejemplo'),
    h('button', { type: 'button', class: `seg${!S.ejemplo ? ' activo' : ''}`, 'aria-pressed': String(!S.ejemplo), disabled: ESTATICO, title: ESTATICO ? MSG_DEMO : null, onclick: () => cambiarDatos(false) }, 'Mis datos'))
  const f = $('franja-ejemplo'); f.hidden = !S.ejemplo
  if (S.ejemplo) f.replaceChildren(h('strong', null, ESTATICO ? 'DEMOSTRACIÓN · DATOS DE EJEMPLO' : 'DATOS DE EJEMPLO'),
    h('span', null, ESTATICO ? ` · ${MSG_DEMO} Los nombres y las cifras son inventados.` : ' · así se verá tu panel cuando conectes todo. Los nombres y las cifras son inventados.'),
    ESTATICO ? null : h('span', { class: 'franja-acc' }, h('button', { type: 'button', class: 'btn chico', onclick: () => irPestana('impl') }, 'Empezar la implementación'), h('button', { type: 'button', class: 'btn chico', onclick: () => cambiarDatos(false) }, 'Ver mis datos')))
}

async function cambiarRango(d) {
  if (d === S.dias) return
  S.dias = d; guardado('mdc.dias', String(d)); pintarControles()
  await cargarPanel(); pintarVista()
}
async function cambiarDatos(ejemplo) {
  if (ejemplo === S.ejemplo) return
  S.ejemplo = ejemplo; guardado('mdc.datos', ejemplo ? 'ejemplo' : 'mios')
  S.leads = null; S.aviso = null; S.editando = null
  await Promise.all([cargarPanel(), recargarTodo()])
  pintarControles(); pintarVista()
}

// ---------- Pestañas ----------
function pintarPestanas() {
  const nav = $('pestanas')
  nav.replaceChildren(...PESTANAS.map(([id, txt]) => h('button', { type: 'button', role: 'tab', id: `tab-${id}`, class: `pestana${S.pestana === id ? ' activa' : ''}`, 'aria-selected': String(S.pestana === id), tabindex: S.pestana === id ? '0' : '-1', 'aria-controls': 'vista', onclick: () => irPestana(id) }, txt)))
  nav.querySelector('.activa')?.scrollIntoView({ inline: 'center', block: 'nearest' })
}
$('pestanas').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  const i = PESTANAS.findIndex(([id]) => id === S.pestana)
  const n = PESTANAS[(i + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length][0]
  irPestana(n).then(() => $(`tab-${n}`)?.focus())
})

async function irPestana(id) {
  if (id === S.pestana && S.panel) return
  S.pestana = id; S.aviso = null; S.editando = null; S.msgSubida = null; S.confirmandoVivo = false
  history.replaceState(null, '', `#${id}`)
  pintarPestanas()
  if (CARGA_PANEL.includes(id)) await cargarPanel()
  pintarVista()
  window.scrollTo({ top: 0 })
}

async function cargarPanel() {
  const j = await api(`/api/panel${q(`dias=${S.dias}`)}`)
  if (j.ok) S.panel = j
  return j
}

function pintarVista() {
  S.vivos = []
  const vista = $('vista'), kp = $('kpis')
  if (CON_DATOS.includes(S.pestana)) {
    if (!S.panel) { vista.replaceChildren(h('p', { class: 'nota' }, 'Cargando…')); kp.replaceChildren(); return }
    kp.hidden = !CON_KPI.includes(S.pestana)
    kp.replaceChildren(kp.hidden ? '' : barraKpis(S.panel))
    vista.replaceChildren(VISTAS[S.pestana](S.panel))
  } else {
    kp.hidden = true; kp.replaceChildren()
    vista.replaceChildren(S.pestana === 'config' ? vistaConfig(S.panel) : implementacion())
  }
}

hooks.refrescar = () => { pintarControles(); pintarProgreso(); pintarLateral(); S.vivos.forEach((f) => f()) }
hooks.vista = pintarVista
hooks.recargar = async () => { await Promise.all([cargarPanel(), recargarTodo()]); pintarControles(); pintarVista() }
hooks.irPestana = irPestana
hooks.guardarProgreso = guardarProgreso
hooks.paso = () => pintarPaso()
hooks.irAlPaso = (id) => irAlPaso(id)

// ---------- Implementación (pasos) ----------
let olPasos = null, mainPaso = null, franja = null
const irAlPaso = (id) => irA(Math.max(0, IDS.indexOf(id)))

function implementacion() {
  olPasos = h('ol', { id: 'pasos' })
  mainPaso = h('div', { id: 'principal', tabindex: '-1' })
  const progreso = h('div', { class: 'progreso' },
    h('div', { class: 'progreso-txt', id: 'progreso-txt' }),
    h('div', { class: 'barra', id: 'barra', role: 'progressbar', 'aria-label': 'Progreso del curso', 'aria-valuemin': '0' }, h('i')))
  franja = h('div', { id: 'franja-embudo-impl' })
  const cont = h('div', { class: 'apilado' }, franja, h('div', { class: 'layout-impl' }, h('nav', { class: 'lateral', 'aria-label': 'Pasos del curso' }, progreso, olPasos), mainPaso))
  queueMicrotask(() => { pintarProgreso(); pintarLateral(); pintarPaso() })
  return cont
}

function pintarProgreso() {
  const t = $('progreso-txt'), barra = $('barra')
  if (!t || !barra) return
  const total = IDS.length, hechos = S.progreso.completados.length
  t.textContent = `Paso ${S.idx + 1} de ${total} · ${hechos} ${hechos === 1 ? 'completado' : 'completados'}`
  barra.setAttribute('aria-valuemax', total); barra.setAttribute('aria-valuenow', hechos)
  barra.firstElementChild.style.width = `${(hechos / total) * 100}%`
}

function pintarLateral() {
  if (!olPasos || !olPasos.isConnected) return
  olPasos.replaceChildren()
  PASOS.forEach((p, i) => {
    const hecho = S.progreso.completados.includes(p.id)
    olPasos.append(h('li', null, h('button', { type: 'button', class: `paso-btn${hecho ? ' hecho' : ''}${i === S.idx ? ' actual' : ''}`, 'aria-current': i === S.idx ? 'step' : null, onclick: () => irA(i) },
      h('span', { class: 'num' }, hecho ? iconoCheck() : String(i + 1)),
      h('span', null, p.titulo, hecho ? h('span', { class: 'solo-lectores' }, ' (completado)') : null))))
  })
  const act = olPasos.querySelector('.actual')
  if (act && olPasos.scrollWidth > olPasos.clientWidth) olPasos.scrollTo({ left: act.parentElement.offsetLeft - 16, behavior: 'auto' })
}

function irA(i, enfocar = true) {
  S.idx = Math.max(0, Math.min(PASOS.length - 1, i))
  if (S.progreso.pasoActual !== IDS[S.idx]) { S.progreso.pasoActual = IDS[S.idx]; guardarProgreso() }
  S.aviso = null; S.editando = null; S.msgSubida = null; S.confirmandoVivo = false
  pintarProgreso(); pintarLateral(); pintarPaso()
  if (enfocar) { window.scrollTo({ top: 0 }); mainPaso.focus({ preventScroll: true }) }
}

async function marcarListo() {
  const id = IDS[S.idx]
  if (!S.progreso.completados.includes(id)) S.progreso.completados.push(id)
  if (S.idx < PASOS.length - 1) { S.progreso.pasoActual = IDS[S.idx + 1]; await guardarProgreso(); irA(S.idx + 1) }
  else { await guardarProgreso(); pintarProgreso(); pintarLateral(); pintarPaso() }
}
async function desmarcar() {
  S.progreso.completados = S.progreso.completados.filter((x) => x !== IDS[S.idx])
  await guardarProgreso(); pintarProgreso(); pintarLateral(); pintarPaso()
}

function pintarPaso() {
  if (!mainPaso || !mainPaso.isConnected) return
  S.vivos = []
  if (franja) franja.replaceChildren(franjaEmbudo(irAlPaso))
  const paso = PASOS[S.idx]
  const hecho = S.progreso.completados.includes(paso.id)
  let base = 0
  const bloques = paso.bloques.map((b, i) => { const el = dibujarBloque(b, paso, base, i); if (b.tipo === 'checklist') base += b.items.length; return el })
  const ultimo = S.idx === PASOS.length - 1
  mainPaso.replaceChildren(
    h('div', { class: 'cabecera-paso' },
      h('div', { class: 'rotulo' }, `Paso ${S.idx + 1}`, hecho ? pill('Listo', 'ok') : null),
      h('h1', null, paso.titulo),
      h('p', { class: 'resumen' }, paso.resumen)),
    h('div', { class: 'bloques' }, bloques),
    h('div', { class: 'pie' },
      h('button', { type: 'button', class: 'btn primario', disabled: ESTATICO, title: ESTATICO ? MSG_DEMO : null, onclick: marcarListo }, ultimo ? 'Marcar paso como listo' : 'Marcar paso como listo y seguir'),
      ultimo && hecho ? h('p', { class: 'texto-bloque', role: 'status' }, 'Terminaste el recorrido. Desde aquí, la rutina es la revisión semanal.') : null,
      h('div', { class: 'nav' },
        S.idx > 0 ? h('button', { type: 'button', class: 'btn', onclick: () => irA(S.idx - 1) }, 'Anterior') : null,
        !ultimo ? h('button', { type: 'button', class: 'btn', onclick: () => irA(S.idx + 1) }, 'Siguiente') : null,
        hecho && !ESTATICO ? h('button', { type: 'button', class: 'btn enlace', onclick: desmarcar }, 'Desmarcar como listo') : null)))
}

function dibujarBloque(b, paso, base, indice) {
  switch (b.tipo) {
    case 'video': return bloqueVideo(b)
    case 'texto': return h('p', { class: 'texto-bloque' }, b.texto)
    case 'flujo': return h('ol', { class: 'flujo', 'aria-label': 'Secuencia' }, b.pasos.map((t) => h('li', null, h('span', { class: 'ficha' }, t))))
    case 'tarjetas': return h('div', { class: 'tarjetas' }, b.items.map((c) => h('div', { class: 'card' }, h('div', { class: 'k' }, c.k), h('div', { class: 't' }, c.t), h('p', { class: 'p' }, c.p))))
    case 'prompt': return bloqueCopiable(b, 'Copiar para mi Claude', '', { pasoId: paso.id, indice })
    case 'embudos': return bloqueEmbudos(b)
    case 'tabla': return bloqueTabla(b)
    case 'recomendacion': return bloqueRecomendacion(b)
    case 'comandos': return bloqueCopiable(b, 'Copiar comando', 'cmd')
    case 'checklist': return checklist(b, paso, base)
    case 'arbol': return h('pre', { class: 'arbol', tabindex: '0', 'aria-label': 'Estructura' }, b.lineas.join('\n'))
    case 'accion': return ACCIONES[b.accion] ? ACCIONES[b.accion]() : h('p', { class: 'nota' }, `(Esta pantalla no está disponible: ${b.accion})`)
    default: return h('p', { class: 'nota' }, '')
  }
}

// Clase en video de Loom arriba del paso; si la clase cubre varios pasos, parte en el minuto de este.
function bloqueVideo(b) {
  return h('div', { class: 'videos' }, b.clases.map((c) => {
    const t = c.desde ? `?t=${c.desde}` : ''
    const minuto = c.desde ? ` · desde el minuto ${Math.floor(c.desde / 60)}:${String(c.desde % 60).padStart(2, '0')}` : ''
    return h('figure', { class: 'video-clase' },
      h('div', { class: 'marco-video' }, h('iframe', { src: `https://www.loom.com/embed/${c.loom}${t}`, title: c.titulo, loading: 'lazy', allow: 'fullscreen', allowfullscreen: 'true' })),
      h('figcaption', null, h('strong', null, c.titulo), minuto, ' · ', h('a', { href: `https://www.loom.com/share/${c.loom}${t}`, target: '_blank', rel: 'noopener' }, 'Abrir en Loom')))
  }))
}

function bloqueCopiable(b, etiqueta, extra, agente) {
  const boton = h('button', { type: 'button', class: 'btn chico' }, etiqueta)
  const estado = h('span', { class: 'solo-lectores', role: 'status' })
  const estadoAgente = h('p', { class: 'nota', role: 'status' })
  let t
  boton.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.texto) } catch {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = b.texto; document.body.append(ta); ta.select()
      try { document.execCommand('copy') } catch { /* sin portapapeles */ }
      ta.remove()
    }
    boton.textContent = 'Copiado'; estado.textContent = 'Copiado al portapapeles'
    clearTimeout(t); t = setTimeout(() => { boton.textContent = etiqueta; estado.textContent = '' }, 2200)
  })
  const abrir = agente ? botonesAgente(agente.pasoId, agente.indice, estadoAgente) : []
  return h('div', { class: `caja ${extra}`.trim() }, b.titulo ? h('div', { class: 'rotulo' }, b.titulo) : null, h('pre', null, b.texto),
    h('div', { class: 'fila' }, boton, abrir), estado, abrir.length ? estadoAgente : null)
}

function checklist(b, paso, base) {
  return h('div', { class: 'card' }, h('ul', { class: 'checklist' }, b.items.map((txt, i) => {
    const n = base + i
    const marcada = (S.progreso.checks[paso.id] || []).includes(n)
    return h('li', null, h('label', null,
      h('input', { type: 'checkbox', checked: marcada, disabled: ESTATICO, onchange: (e) => {
        const set = new Set(S.progreso.checks[paso.id] || [])
        e.target.checked ? set.add(n) : set.delete(n)
        if (set.size) S.progreso.checks[paso.id] = [...set].sort((x, y) => x - y); else delete S.progreso.checks[paso.id]
        guardarProgreso()
      } }),
      h('span', null, txt)))
  })))
}

// ---------- Actualización automática ----------
const firmaPanel = (p) => firma({ s: p.salud?.puntaje, g: p.gastar?.estado, k: p.kpis, m: p.marketing, e: p.embudo.etapas, l: p.llamadas, me: p.meta, h: [p.hoy.alertas.map((a) => a.cantidad), p.hoy.llamar.map((x) => x.clave + x.etapa), p.hoy.agendas.map((x) => x.clave + x.tag + x.etapa)] })
const escribiendo = () => document.activeElement?.matches('input, textarea, select') || hayEditorAbierto()

async function sondear() {
  if (ESTATICO) return
  if (S.ocupado || guardando || document.visibilityState !== 'visible') return
  const j = await api(`/api/estado${q()}`)
  if (!j.progreso) return
  const antes = firma({ e: S.estado?.env, n: S.estado?.negocio, l: S.estado?.leads, c: S.estado?.conteos })
  const progSrv = firma(progresoLimpio(j.progreso))
  S.estado = j
  let cambio = false
  if (progSrv !== S.sigProg) {
    // Alguien (por ejemplo tu Claude) cambió datos/progreso.json: se adopta, pero sin mover al alumno de paso.
    S.sigProg = progSrv
    S.progreso = { ...progresoLimpio(j.progreso), pasoActual: S.progreso.pasoActual }
    pintarProgreso(); pintarLateral()
    if (S.pestana === 'impl' && !escribiendo()) pintarPaso()
  }
  if (antes !== firma({ e: j.env, n: j.negocio, l: j.leads, c: j.conteos })) { pintarControles(); if (S.pestana === 'impl') S.vivos.forEach((f) => f()); else if (S.pestana === 'config' && !escribiendo()) pintarVista(); cambio = true }
  if (CARGA_PANEL.includes(S.pestana)) {
    const antesP = S.panel ? firmaPanel(S.panel) : ''
    const p = await cargarPanel()
    if (p.ok && firmaPanel(p) !== antesP && !escribiendo()) pintarVista()
  }
  return cambio
}

// ---------- Arranque ----------
const inicial = await api('/api/estado')
if (inicial.progreso) {
  aplicarEstado(inicial)
  S.sigProg = firma(progresoLimpio(inicial.progreso))
  S.idx = Math.max(0, IDS.indexOf(S.progreso.pasoActual))
  const elegido = guardado('mdc.datos')
  S.ejemplo = ESTATICO || (elegido ? elegido === 'ejemplo' : !!inicial.ejemplo?.sugerido)
  const dias = Number(guardado('mdc.dias')); if ([7, 30, 90].includes(dias)) S.dias = dias
  const hash = location.hash.slice(1)
  S.pestana = PESTANAS.some(([id]) => id === hash) ? hash : 'hoy'
  if (S.ejemplo) await recargarTodo()
  pintarControles(); pintarPestanas()
  if (CARGA_PANEL.includes(S.pestana)) await cargarPanel()
  pintarVista()
} else {
  $('vista').replaceChildren(h('p', { class: 'texto-bloque' }, 'No pude cargar el panel. Ciérralo y ábrelo de nuevo.'))
}
if (ESTATICO) document.body.classList.add('estatico')
setInterval(sondear, 5000)
document.addEventListener('visibilitychange', sondear)

// Las pestañas quedan pegadas arriba: lo que se pega debajo de ellas (el menú de pasos en el celular) necesita saber su alto.
const barraPest = document.querySelector('.barra-pest')
const medirPest = () => document.documentElement.style.setProperty('--alto-pest', `${barraPest.offsetHeight}px`)
medirPest()
if ('ResizeObserver' in window) new ResizeObserver(medirPest).observe(barraPest); else addEventListener('resize', medirPest)
