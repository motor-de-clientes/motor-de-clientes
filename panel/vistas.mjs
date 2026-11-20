// Pestañas de datos de la cabina: Hoy, Marketing, Embudo y Llamadas. Solo dibujan lo que calcula el servidor (S.panel).
import { h, pill, fmtN, fmtD, fmtUsd, fmtPct, fmtDuracion, hace, fmtFechaHora, fmtCita } from './util.mjs'
import { S, ETIQUETA, hooks } from './estado.mjs'
import { avisoEtapa, llamarEtapa, avisoEjemplo } from './widgets.mjs'

// ---------- Barra de KPI ----------
export function barraKpis(panel) {
  return h('div', { class: 'kpis', role: 'list' }, panel.kpis.map((k) => {
    const valor = k.formato === 'x' ? (k.valor == null ? '—' : `${fmtD(k.valor, 1)}x`) : k.formato === 'pct' ? fmtPct(k.valor) : k.formato === 'usd' ? fmtUsd(k.valor) : fmtN(k.valor)
    const v = k.variacion
    const flecha = v ? (v.delta > 0.05 ? '▲' : v.delta < -0.05 ? '▼' : '■') : ''
    const txtVar = v ? `${flecha} ${v.delta > 0 ? '+' : ''}${fmtD(v.delta, Math.abs(v.delta) < 10 ? 1 : 0)}${v.unidad === 'pp' ? ' pp' : ' %'} vs período anterior` : 'sin dato previo'
    return h('div', { class: 'kpi', role: 'listitem' },
      h('div', { class: 'kpi-t' }, k.titulo),
      h('div', { class: 'kpi-v' }, valor),
      h('div', { class: `kpi-var ${v ? v.tono : 'nada'}` }, txtVar),
      k.nota ? h('div', { class: 'kpi-nota' }, typeof k.nota === 'string' ? k.nota : `${fmtUsd(k.nota.monto)} vendidos`) : null)
  }))
}

// ---------- Salud de la cuenta ----------
const ETIQUETA_SALUD = { ok: 'Sana', alerta: 'Con fallas', error: 'En riesgo', neutro: 'Sin evaluar' }
export const ESTADO_CHEQUEO = { ok: ['OK', 'ok'], alerta: ['Alerta', 'alerta'], falla: ['Falla', 'error'], sin_dato: ['Sin dato', ''] }

export function tarjetaSalud(panel) {
  const s = panel.salud
  const cabeza = s.puntaje == null
    ? h('p', { class: 'nota' }, 'Todavía no hay nada que evaluar. Conecta tu medición y tus anuncios y aquí verás qué tan sana está tu cuenta.')
    : h('div', { class: 'salud-num' },
      h('div', { class: `salud-puntaje ${s.tono}` }, h('b', null, String(s.puntaje)), h('span', null, ' / 100')),
      h('div', { class: 'salud-barra', role: 'img', 'aria-label': `Puntaje de salud ${s.puntaje} de 100` }, h('i', { class: s.tono, style: `width:${s.puntaje}%` })),
      pill(ETIQUETA_SALUD[s.tono], s.tono === 'neutro' ? '' : s.tono))
  return h('section', { class: 'card salud' },
    h('div', { class: 'fila entre' }, h('div', { class: 'rotulo-mono' }, 'Salud de tu cuenta'), h('button', { type: 'button', class: 'btn chico', onclick: () => hooks.irPestana('config') }, 'Ver el detalle')),
    cabeza,
    s.mejorar.length ? h('div', null, h('div', { class: 'nota' }, 'Lo que más puntos te devuelve:'), h('ul', { class: 'mejorar' }, s.mejorar.map((m) => h('li', null, h('strong', null, `${m.titulo}. `), m.detalle)))) : null,
    s.puntaje != null ? h('p', { class: 'nota' }, `Se evaluaron ${s.evaluados} de ${s.chequeos} chequeos (${s.pesoEvaluado} de 100 puntos posibles). Lo que no tiene dato no suma ni resta.`) : null)
}

const vacioCrm = () => h('div', { class: 'card' }, h('h3', null, 'Todavía no hay leads en este período'), h('p', { class: 'nota' }, 'Sube la descarga de Meta en la pestaña Implementación (paso «Tus leads») o pídele a tu Claude que importe tus leads. Para ver cómo se verá tu panel, cambia a «Datos de ejemplo» arriba.'))

// ---------- Hoy ----------
let edHoy = null // { clave, tipo, valor, enfocar }
let verTodos = false
let avisoHoy = null
export const hayEditorAbierto = () => !!edHoy

function tarjetaLead(l, tipoLista) {
  const botones = []
  const b = (texto, fn, tipo = '') => h('button', { type: 'button', class: `btn chico ${tipo}`.trim(), disabled: S.ejemplo || S.ocupado, onclick: fn }, texto)
  const abrir = (tipo) => { edHoy = { clave: l.clave, tipo, valor: '', enfocar: true }; hooks.vista() }
  if (l.etapa === 'nuevo') botones.push(b('Calificó', () => mover(l, 'calificado')))
  if (l.etapa === 'nuevo' || l.etapa === 'calificado') botones.push(b('Agendó', () => abrir('agendado')))
  botones.push(b('Vendió', () => abrir('venta')))
  if (l.etapa === 'agendado') botones.push(b('No asistió', () => mover(l, 'no_show')))
  botones.push(b('Descartar', () => abrir('descartado')))
  const ed = edHoy?.clave === l.clave ? editorHoy(l) : null
  const respuestas = l.respuestas ? l.respuestas.split(' | ') : []
  return h('article', { class: `lead-card${l.sinContactar ? ' urgente' : ''}` },
    h('div', { class: 'lead-cab' },
      h('div', null, h('strong', { class: 'lead-nombre' }, l.nombre), h('div', { class: 'contacto' }, [l.telefono, l.email].filter(Boolean).join(' · '))),
      h('div', { class: 'lead-pills' },
        pill(ETIQUETA[l.etapa] || l.etapa, l.etapa === 'agendado' ? 'vivo' : ''),
        l.sinContactar ? pill('Sin contactar', 'error') : null, l.sinAgenda ? pill('Sin agenda', 'alerta') : null,
        tipoLista === 'agenda' ? pill(l.tag === 'proxima' ? `Cita ${fmtCita(l.cita, l.citaMs)}` : `Cita pasada ${fmtCita(l.cita, l.citaMs)}`, l.tag === 'proxima' ? 'vivo' : 'alerta') : null)),
    h('div', { class: 'lead-meta' }, l.anuncio ? h('span', { class: 'chip-mono' }, l.anuncio) : null, l.haceMs != null ? h('span', { class: 'nota' }, `llegó ${hace(l.haceMs)}`) : null),
    respuestas.length ? h('ul', { class: 'respuestas' }, respuestas.map((r) => h('li', null, r))) : null,
    h('div', { class: 'acciones' }, botones), ed)
}

function editorHoy(l) {
  const cfg = {
    venta: { et: `Monto de la venta (${S.estado?.moneda || 'USD'})`, ok: 'Confirmar venta', attrs: { type: 'number', min: '0', step: 'any', inputmode: 'decimal', placeholder: 'Por ejemplo 1500' }, ir: (v) => mover(l, 'venta', { monto: v }) },
    agendado: { et: 'Fecha y hora de la cita (opcional)', ok: 'Confirmar agenda', attrs: { type: 'datetime-local' }, ir: (v) => mover(l, 'agendado', v ? { cita: v } : {}) },
    descartado: { et: 'Motivo (opcional)', ok: 'Confirmar descarte', attrs: { type: 'text', maxlength: '200', placeholder: 'Por ejemplo: sin presupuesto' }, ir: (v) => mover(l, 'descartado', { nota: v.trim() }) },
  }[edHoy.tipo]
  const id = `hoy-ed-${edHoy.tipo}`
  const entrada = h('input', { id, ...cfg.attrs, value: edHoy.valor || '' })
  entrada.addEventListener('input', () => { edHoy.valor = entrada.value })
  entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cfg.ir(entrada.value) } if (e.key === 'Escape') { edHoy = null; hooks.vista() } })
  if (edHoy.enfocar) { edHoy.enfocar = false; setTimeout(() => entrada.focus(), 0) }
  return h('div', { class: 'editor-inline form' },
    h('div', { class: 'campo' }, h('label', { class: 'et', for: id }, cfg.et), entrada),
    h('div', { class: 'fila' }, h('button', { type: 'button', class: 'btn primario', onclick: () => cfg.ir(entrada.value) }, cfg.ok), h('button', { type: 'button', class: 'btn', onclick: () => { edHoy = null; hooks.vista() } }, 'Cancelar')))
}

async function mover(l, etapa, extra = {}) {
  S.ocupado = true; hooks.vista()
  const j = await llamarEtapa(l.clave, etapa, extra)
  S.ocupado = false
  if (j.ok) edHoy = null
  avisoHoy = { nombre: l.nombre, j }
  await hooks.recargar()
}

export function vistaHoy(panel) {
  const hoy = panel.hoy
  const sinDatos = panel.resumenCrm.leads === 0 && hoy.llamar.length === 0 && hoy.agendas.length === 0
  const v = hoy.velocidad
  return h('div', { class: 'apilado' },
    tarjetaSalud(panel),
    h('section', { class: 'card accion-dia' },
      h('div', { class: 'rotulo-mono' }, 'Acción del día'),
      h('h2', null, hoy.prioridad),
      h('div', { class: 'alertas' }, hoy.alertas.map((a) => h('div', { class: `alerta-card ${a.tono}` },
        h('div', { class: 'alerta-n' }, a.cantidad), h('div', null, h('strong', null, a.titulo), h('p', { class: 'nota' }, a.detalle)))))),
    avisoHoy ? h('div', { role: 'status', 'aria-live': 'polite' }, avisoEtapa(avisoHoy, () => { avisoHoy = null; hooks.vista() })) : null,
    S.ejemplo ? avisoEjemplo() : null,
    h('section', { class: 'apilado' },
      h('h2', { class: 'subt' }, 'A quién llamar hoy'),
      hoy.llamar.length ? [h('div', { class: 'lista-leads' }, (verTodos ? hoy.llamar : hoy.llamar.slice(0, 6)).map((l) => tarjetaLead(l, 'llamar'))),
        hoy.llamar.length > 6 ? h('div', { class: 'fila' }, h('button', { type: 'button', class: 'btn', onclick: () => { verTodos = !verTodos; hooks.vista() } }, verTodos ? 'Ver menos' : `Ver los ${hoy.llamar.length - 6} restantes`)) : null]
        : h('div', { class: 'card' }, h('p', { class: 'nota' }, sinDatos ? 'No hay leads nuevos ni calificados todavía.' : 'No tienes leads nuevos ni calificados pendientes. Buen trabajo.'))),
    hoy.agendas.length ? h('section', { class: 'apilado' },
      h('h2', { class: 'subt' }, 'Agendas: próximas y por resolver'),
      h('div', { class: 'lista-leads' }, hoy.agendas.map((l) => tarjetaLead(l, 'agenda')))) : null,
    h('section', { class: 'card' },
      h('div', { class: 'rotulo-mono' }, 'Velocidad de primer contacto'),
      v.promedioMin == null ? h('p', { class: 'nota' }, 'Todavía no hay leads contactados en este período.')
        : h('div', { class: 'velocidad' },
          h('div', null, h('div', { class: 'kpi-v' }, fmtDuracion(v.promedioMin)), h('div', { class: 'nota' }, 'promedio entre que llega el lead y lo contactas')),
          h('div', null, h('div', { class: 'kpi-v' }, fmtPct(v.pctEn60)), h('div', { class: 'nota' }, 'contactados en la primera hora')),
          h('div', null, h('div', { class: 'kpi-v' }, fmtN(v.sinContacto)), h('div', { class: 'nota' }, 'siguen sin primer contacto'))),
      h('p', { class: 'nota' }, 'Lo ideal es contestar en menos de 5 minutos: cada minuto extra baja la probabilidad de que el lead conteste.')))
}

// ---------- Marketing ----------
let filtroMk = 'todos'
function bannerMeta(panel) {
  const m = panel.meta
  if (m.estado === 'ok') return null
  if (m.estado === 'error') return h('div', { class: 'resultado error' }, h('strong', null, m.ayuda || 'No pude leer tu cuenta de Meta.'), h('div', { class: 'pequeno' }, `Meta dice: ${m.error}`),
    h('div', { class: 'fila', style: 'margin-top:10px' }, h('button', { type: 'button', class: 'btn chico', onclick: () => hooks.irPestana('config') }, 'Revisar en Configuración')))
  return h('div', { class: 'resultado alerta' }, h('strong', null, 'Conecta tu cuenta en Configuración'), h('div', { class: 'pequeno' }, 'Mientras tanto ves solo lo que tiene tu CRM: leads, calificados, agendas y ventas por anuncio. Con Meta conectado se suman gasto, CPM, frecuencia, costo por calificado y ROAS.'),
    h('div', { class: 'fila', style: 'margin-top:10px' }, h('button', { type: 'button', class: 'btn chico', onclick: () => hooks.irPestana('config') }, 'Ir a Configuración')))
}

function graficoSemanal(serie, dias) {
  const W = 720, H = 250, ml = 52, mr = 12, mt = 16, mb = 34
  const max = Math.max(1, ...serie.flatMap((s) => [s.gasto, s.monto]))
  const paso = max <= 100 ? 25 : max <= 500 ? 100 : max <= 2000 ? 500 : 1000
  const tope = Math.ceil(max / paso) * paso
  const y = (v) => mt + (H - mt - mb) * (1 - v / tope)
  const gw = (W - ml - mr) / serie.length, bw = Math.min(26, gw / 2.6)
  const ns = 'http://www.w3.org/2000/svg'
  const el = (t, a = {}, ...ch) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); for (const c of ch) e.append(c); return e }
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', class: 'grafico', 'aria-label': `Gasto y ventas por ${dias === 7 ? 'día' : 'semana'}: ${serie.map((s) => `${s.etiqueta} gasto ${Math.round(s.gasto)} dólares, ventas ${Math.round(s.monto)} dólares`).join('; ')}` })
  for (let v = 0; v <= tope; v += paso) {
    svg.append(el('line', { x1: ml, x2: W - mr, y1: y(v), y2: y(v), stroke: '#E2E6EC', 'stroke-width': 1 }))
    const t = el('text', { x: ml - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'g-eje' }); t.textContent = v.toLocaleString('es-CL'); svg.append(t)
  }
  serie.forEach((s, i) => {
    const cx = ml + gw * i + gw / 2
    for (const [off, val, color] of [[-bw / 2 - 1, s.gasto, '#8A94A4'], [bw / 2 + 1, s.monto, '#FF5A1F']]) {
      if (val <= 0) continue
      svg.append(el('rect', { x: cx + off - bw / 2, y: y(val), width: bw, height: y(0) - y(val), fill: color, rx: 3 }))
    }
    const t = el('text', { x: cx, y: H - 12, 'text-anchor': 'middle', class: 'g-eje' }); t.textContent = s.etiqueta; svg.append(t)
  })
  return svg
}

const TONO_TRABAJO = { atrae: 'ok', cierra: 'ok', sobra: 'error', observacion: '' }
const TONO_GASTAR = { si: 'ok', no: 'error', justo: 'alerta', sin_max: 'alerta', sin_meta: 'alerta', sin_dato: '' }
function tarjetaGastar(panel) {
  const g = panel.gastar
  return h('section', { class: `card gastar ${TONO_GASTAR[g.estado]}` },
    h('div', { class: 'rotulo-mono' }, '¿Puedo gastar más mañana que ayer?'),
    h('h2', null, g.titulo), h('p', null, g.texto),
    g.estado === 'sin_max' ? h('div', { class: 'fila' }, h('button', { type: 'button', class: 'btn chico', onclick: () => hooks.irPestana('config') }, 'Definir mi máximo')) : null,
    g.costo7 != null ? h('p', { class: 'nota' }, 'Compara el costo por calificado de los últimos 7 días con lo máximo que puedes pagar por un cliente calificado. Con 10 % de margen o más, subir 5 % es seguro; subir más de 20 % de golpe reinicia el aprendizaje de Meta.') : null)
}

export function vistaMarketing(panel) {
  const mk = panel.marketing, conMeta = mk.conMeta
  const filas = mk.filas.filter((f) => filtroMk === 'todos' || (filtroMk === 'con' ? f.ventas > 0 : f.ventas === 0))
  const th = (t, num = true) => h('th', { scope: 'col', class: num ? 'num' : '' }, t)
  const num = (v, f = fmtN) => h('td', { class: 'num' }, f(v))
  const chip = (id, txt) => h('button', { type: 'button', class: `chip${filtroMk === id ? ' activo' : ''}`, 'aria-pressed': String(filtroMk === id), onclick: () => { filtroMk = id; hooks.vista() } }, txt)
  const t = mk.totales
  const usd = (d = 0) => (v) => (v == null ? '—' : fmtD(v, d))
  const alerta = mk.filas.find((f) => f.alerta)
  return h('div', { class: 'apilado' },
    bannerMeta(panel),
    panel.resumenCrm.leads === 0 && !conMeta ? vacioCrm() : null,
    tarjetaGastar(panel),
    alerta ? h('div', { class: 'resultado alerta' }, h('strong', null, `${alerta.anuncio} gasta y no trae calificados`), h('div', { class: 'pequeno' }, `${fmtUsd(alerta.gasto)} gastados y ${alerta.leads} ${alerta.leads === 1 ? 'lead' : 'leads'}, ninguno calificó. Es el primero que revisaría: cambia el gancho o apágalo (con tu OK escrito).`)) : null,
    h('section', { class: 'card apilado' },
      h('div', { class: 'fila entre' }, h('h2', { class: 'subt' }, 'De qué anuncio llegó cada lead'),
        h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtro de anuncios' }, chip('todos', 'Todos'), chip('con', 'Con ventas'), chip('sin', 'Sin ventas'))),
      filas.length ? h('div', { class: 'tabla-wrap' }, h('table', { class: 'tabla-mk' },
        h('thead', null, h('tr', null, th('Anuncio', false), conMeta ? [th('Gasto'), th('Impresiones'), th('CPM'), th('Frec.'), th('Leads Meta')] : null, th('Leads CRM'), th('Calific.'), th('Agendas'), th('Ventas'), th('Monto'), conMeta ? [th('Costo / calific.'), th('ROAS'), th('Trabajo del anuncio', false)] : null)),
        h('tbody', null, filas.map((f) => h('tr', { class: f.alerta ? 'fila-alerta' : '' },
          h('td', null, h('strong', null, f.anuncio), f.alerta ? h('div', null, pill('Gasta y no califica', 'vivo')) : null),
          conMeta ? [num(f.gasto, usd()), num(f.impresiones), num(f.cpm, usd(2)), num(f.frecuencia, (v) => fmtD(v, 1)), num(f.leadsMeta)] : null,
          num(f.leads), num(f.calificados), num(f.agendas), num(f.ventas), num(f.monto, usd()),
          conMeta ? [num(f.costoCalificado, usd(2)), num(f.roas, (v) => (v == null ? '—' : `${fmtD(v, 1)}x`)), h('td', { class: 'nowrap' }, f.trabajo ? h('span', { title: f.trabajo.motivo }, pill(f.trabajo.texto, TONO_TRABAJO[f.trabajo.id])) : '—')] : null))),
        h('tfoot', null, h('tr', null, h('td', null, 'Total'),
          conMeta ? [num(t.gasto, usd()), num(t.impresiones), num(t.cpm, usd(2)), h('td', { class: 'num' }, '—'), num(t.leadsMeta)] : null,
          num(t.leads), num(t.calificados), num(t.agendas), num(t.ventas), num(t.monto, usd()),
          conMeta ? [num(t.costoCalificado, usd(2)), num(t.roas, (v) => (v == null ? '—' : `${fmtD(v, 1)}x`)), h('td', null, '')] : null))))
        : h('p', { class: 'nota' }, 'Ningún anuncio cumple ese filtro en este período.'),
      h('p', { class: 'nota' }, `Montos en ${S.estado?.moneda || 'USD'}. Los leads se cuentan por la fecha en que llegaron. «Leads Meta» es lo que reporta Meta; «Leads CRM», lo que hay en tu planilla.`),
      conMeta ? h('p', { class: 'nota' }, 'Trabajo del anuncio: «Atrae» gasta más que el promedio sin carestía ni cansancio · «Cierra» gasta poco pero el calificado sale barato · «Sobra» gasta sin calificados o sale más de 1,5 veces más caro · «En observación» aún no destaca (pasa el cursor por la etiqueta para ver el porqué).') : null),
    h('section', { class: 'card apilado' },
      h('div', { class: 'fila entre' }, h('h2', { class: 'subt' }, `Gasto y ventas por ${S.dias === 7 ? 'día' : 'semana'}`),
        h('div', { class: 'leyenda' }, h('span', null, h('i', { class: 'punto gris' }), 'Gasto'), h('span', null, h('i', { class: 'punto naranja' }), 'Monto vendido'))),
      mk.serie.some((s) => s.gasto > 0 || s.monto > 0) ? h('div', { class: 'grafico-wrap' }, graficoSemanal(mk.serie, S.dias)) : h('p', { class: 'nota' }, conMeta ? 'Todavía no hay gasto ni ventas en este período.' : 'Conecta Meta para ver el gasto junto a tus ventas.'),
      h('p', { class: 'nota' }, 'Las ventas se asignan a la semana en que llegó el lead, para compararlas con lo que costó traerlo.')))
}

// ---------- Embudo ----------
const SINGULAR = { leads: 'lead', calificados: 'calificado', agendas: 'agenda', asistieron: 'asistente', ventas: 'venta' }
export function vistaEmbudo(panel) {
  const e = panel.embudo
  const anchos = [100, 84, 68, 52, 40, 30]
  const nombrePaso = (et, i) => (i === 0 ? '' : i === 1 ? 'de impresiones a leads' : `de ${e.etapas[i - 1].nombre.toLowerCase()} a ${et.nombre.toLowerCase()}`)
  return h('div', { class: 'apilado' },
    panel.meta.estado !== 'ok' ? bannerMeta(panel) : null,
    h('section', { class: 'card accion-dia' }, h('div', { class: 'rotulo-mono' }, 'Tu cuello de botella'), h('h2', null, e.texto)),
    h('section', { class: 'card apilado' },
      h('h2', { class: 'subt' }, 'De la impresión a la venta'),
      h('div', { class: 'embudo' }, e.etapas.map((et, i) => h('div', { class: `etapa${et.cuello ? ' cuello' : ''}` },
        h('div', { class: 'etapa-barra', style: `width:${anchos[i]}%` }, h('span', { class: 'etapa-nom' }, et.nombre), h('strong', { class: 'etapa-n' }, fmtN(et.valor))),
        h('div', { class: 'etapa-datos' },
          h('span', { class: 'etapa-pct' }, i === 0 ? '100 %' : et.paso == null ? '—' : fmtPct(et.paso, et.paso < 0.01 ? 2 : 1)),
          h('span', { class: 'nota' }, i === 0 ? 'punto de partida' : `pasa ${nombrePaso(et, i)}`),
          h('span', { class: 'etapa-costo' }, i === 0 ? (panel.marketing.totales.cpm != null ? `${fmtUsd(panel.marketing.totales.cpm, 2)} por mil impresiones` : 'costo: conecta Meta') : et.costo != null ? `${fmtUsd(et.costo, et.costo < 100 ? 2 : 0)} por ${SINGULAR[et.id]}` : panel.conMeta ? '' : 'costo: conecta Meta'),
          et.cuello ? pill('cuello', 'vivo') : null)))),
      h('p', { class: 'nota' }, 'Cuenta a los leads que llegaron en el período y hasta dónde llegó cada uno. «Asistieron» no cuenta las citas que todavía no llegan.')))
}

// ---------- Llamadas ----------
let filtroLl = 'todas'
const abiertas = new Set()
const MAX_SUB = { contexto: 25, presupuesto: 25, timing: 20, compromiso: 15, fit: 15 }
const NOMBRE_SUB = { contexto: 'Contexto y dolor', presupuesto: 'Presupuesto', timing: 'Timing', compromiso: 'Compromiso', fit: 'Fit' }
const tonoScore = (s) => (s == null || s === 0 ? '' : s >= 80 ? 'ok' : s >= 60 ? 'alerta' : 'error')
const RESULTADO = { ganada: ['Ganada', 'ok'], perdida: ['Perdida', 'error'], no_show: ['No asistió', 'alerta'], seguimiento: ['Seguimiento', ''] }

export function vistaLlamadas(panel) {
  const L = panel.llamadas, k = L.kpis
  const kpi = (t, v, nota) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-t' }, t), h('div', { class: 'kpi-v' }, v), nota ? h('div', { class: 'kpi-nota' }, nota) : null)
  const lista = L.lista.filter((c) => filtroLl === 'todas' || c.resultado === filtroLl)
  const chip = (id, txt) => h('button', { type: 'button', class: `chip${filtroLl === id ? ' activo' : ''}`, 'aria-pressed': String(filtroLl === id), onclick: () => { filtroLl = id; hooks.vista() } }, txt)
  return h('div', { class: 'apilado' },
    h('div', { class: 'kpis' },
      kpi('Llamadas', fmtN(k.total)), kpi('Ganadas', fmtN(k.ganadas), k.total ? `${fmtPct(k.ganadas / k.total)} del total` : null), kpi('Perdidas', fmtN(k.perdidas)),
      kpi('No-show', fmtN(k.noShow)), kpi('Duración promedio', k.duracionProm == null ? '—' : `${fmtN(k.duracionProm)} min`),
      kpi('Score promedio', k.scoreProm == null ? '—' : fmtN(k.scoreProm), k.scoreVar ? `${k.scoreVar.delta > 0 ? '▲ +' : '▼ '}${fmtD(k.scoreVar.delta, 1)} % vs período anterior` : null)),
    panel.erroresLlamadas ? h('div', { class: 'resultado alerta' }, `${panel.erroresLlamadas} ${panel.erroresLlamadas === 1 ? 'archivo de llamada no se pudo leer' : 'archivos de llamadas no se pudieron leer'}. Pídele a tu Claude que revise la carpeta datos/llamadas/.`) : null,
    h('section', { class: 'card apilado' },
      h('div', { class: 'fila entre' }, h('h2', { class: 'subt' }, 'Todas las llamadas'),
        h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtro por resultado' }, chip('todas', 'Todas'), chip('ganada', 'Ganadas'), chip('perdida', 'Perdidas'), chip('no_show', 'No-show'), chip('seguimiento', 'Seguimiento'))),
      L.lista.length === 0 ? h('div', null, h('p', null, 'Todavía no hay llamadas puntuadas en este período.'), h('p', { class: 'nota' }, 'Pega la transcripción de una llamada (Google Meet, Fathom, lo que uses) en tu Claude y dile «puntúa esta llamada». El agente puntuar-llamada la califica con tus criterios y la deja en datos/llamadas/; aparece aquí sola.'))
        : lista.length === 0 ? h('p', { class: 'nota' }, 'Ninguna llamada con ese resultado.')
        : h('div', { class: 'tabla-wrap' }, h('table', { class: 'tabla-ll' },
          h('thead', null, h('tr', null, ['Score', 'Prospecto', 'Fecha', 'Duración', 'Resultado', 'Gatillo', 'Objeción', ''].map((t, i) => h('th', { scope: 'col', class: i === 3 ? 'num' : '' }, t)))),
          h('tbody', null, lista.flatMap((c, i) => { const key = `${c.fecha}|${c.prospecto}`; return filaLlamada(c, key, abiertas.has(key)) })))),
      h('p', { class: 'nota' }, 'Toca una fila para ver los subscores, cómo se superó la objeción y la recomendación.')))
}

function filaLlamada(c, key, abierta) {
  const [rt, rtono] = RESULTADO[c.resultado]
  const detalle = h('tr', { class: 'detalle', hidden: !abierta },
    h('td', { colspan: '8' }, h('div', { class: 'det-grid' },
      h('div', null, h('div', { class: 'rotulo-mono' }, 'Subscores'), h('div', { class: 'subs' }, Object.entries(c.subscores).map(([k, v]) => {
        const max = MAX_SUB[k] || 25
        return h('div', { class: 'sub' }, h('span', null, NOMBRE_SUB[k] || k), h('div', { class: 'barra-sub', role: 'img', 'aria-label': `${v ?? 0} de ${max}` }, h('i', { style: `width:${Math.min(100, ((v ?? 0) / max) * 100)}%` })), h('span', { class: 'mono' }, `${v ?? 0}/${max}`))
      }))),
      h('div', null, h('div', { class: 'rotulo-mono' }, 'Cómo se superó la objeción'), h('p', null, c.comoSeSupero || '—'), h('div', { class: 'rotulo-mono', style: 'margin-top:12px' }, 'Recomendación'), h('p', null, c.recomendacion || '—')),
      h('div', null, h('div', { class: 'rotulo-mono' }, 'Quién y qué'), h('p', null, [c.closer, c.lead].filter(Boolean).join(' · ') || '—')))))
  const boton = h('button', { type: 'button', class: 'btn chico', 'aria-expanded': String(abierta), onclick: (e) => {
    const abre = detalle.hidden; detalle.hidden = !abre; e.currentTarget.setAttribute('aria-expanded', String(abre)); e.currentTarget.textContent = abre ? 'Cerrar' : 'Ver detalle'
    abre ? abiertas.add(key) : abiertas.delete(key)
  } }, abierta ? 'Cerrar' : 'Ver detalle')
  const fila = h('tr', { class: 'fila-llamada' },
    h('td', null, c.score ? pill(String(c.score), tonoScore(c.score)) : '—'), h('td', null, h('strong', null, c.prospecto)), h('td', { class: 'nowrap' }, fmtFechaHora(c.fecha)),
    h('td', { class: 'num' }, c.duracionMin ? `${fmtN(c.duracionMin)} min` : '—'), h('td', null, pill(rt, rtono)), h('td', { class: 'celda-texto' }, c.gatillo || '—'), h('td', { class: 'celda-texto' }, c.objecion || '—'), h('td', null, boton))
  return [fila, detalle]
}
