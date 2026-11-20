// Cálculos de la cabina: reciben leads, datos de Meta y llamadas ya leídos y devuelven lo que dibuja cada pestaña.
// Regla de oro: TODO sale de los mismos leads del período (cohorte = leads que llegaron en esos días), así los KPI,
// el embudo y la tabla por anuncio siempre cuadran entre sí.
import { ORDEN } from '../scripts/crm-lib.mjs'

const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA

export function parseFecha(s) {
  if (!s) return null
  const t = String(s).trim()
  let d = new Date(t)
  if (!isNaN(d)) return d.getTime()
  const m = t.match(/^(.*[+-]\d{2})(\d{2})$/) // 2026-11-20T09:12:00-0300
  if (m) { d = new Date(`${m[1]}:${m[2]}`); if (!isNaN(d)) return d.getTime() }
  return null
}
// «AAAA-MM-DD» sin hora vale hasta el final de ese día; con hora, esa hora (hora local de quien mira el panel).
export function parseCita(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{1,2}):(\d{2}))?$/)
  if (!m) return null
  const [, a, me, d, hh, mm] = m
  return new Date(+a, +me - 1, +d, hh === undefined ? 23 : +hh, hh === undefined ? 59 : +mm).getTime()
}
const pad = (n) => String(n).padStart(2, '0')
export const diaLocal = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const numDia = (str) => { const [a, m, d] = str.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, d) / DIA) }

// Un período son `dias` días terminando hoy (k=0) o el período anterior (k=1). Devuelve los días (texto) desde y hasta.
export function periodo(ahora, dias, k = 0) {
  return { desde: diaLocal(ahora - (k * dias + dias - 1) * DIA), hasta: diaLocal(ahora - k * dias * DIA) }
}
const enPeriodo = (dia, p) => dia >= p.desde && dia <= p.hasta

const ts = (l) => parseFecha(l.fecha)
const nombreDe = (l) => l.nombre || l.email || l.lead_id || '(sin nombre)'

// ---------- Agregados del CRM ----------
export function agregar(ls, ahora) {
  const r = { leads: ls.length, calificados: 0, agendas: 0, asistieron: 0, noShow: 0, pendientes: 0, ventas: 0, monto: 0, descartados: 0 }
  for (const l of ls) {
    const e = l.etapa || 'nuevo'
    if (e === 'descartado') r.descartados++
    const i = ORDEN.indexOf(e)
    if (i >= 1) r.calificados++
    if (i >= 2) {
      r.agendas++
      if (e === 'venta') { r.ventas++; r.monto += Number(l.valor) || 0; r.asistieron++ }
      else if (l.no_show === 'sí') r.noShow++
      else if (l.cita && (parseCita(l.cita) ?? 0) > ahora) r.pendientes++
      else r.asistieron++
    }
  }
  return r
}
const div = (a, b) => (b > 0 ? a / b : null)
const pctNoShow = (a) => div(a.noShow, a.agendas - a.pendientes)

// ---------- Meta: junta datos por anuncio ----------
const clave = (s) => String(s ?? '').trim().toLowerCase()

function filasMarketing(cohorte, meta, ahora) {
  const grupos = new Map()
  for (const l of cohorte) {
    const k = clave(l.anuncio) || '(sin anuncio)'
    if (!grupos.has(k)) grupos.set(k, { anuncio: l.anuncio || '(sin anuncio)', ls: [] })
    grupos.get(k).ls.push(l)
  }
  const usados = new Set()
  const filas = []
  const buscarMeta = (nombre) => (meta?.ads || []).find((a) => clave(a.nombre) === clave(nombre) || clave(a.id) === clave(nombre))
  for (const [, g] of grupos) {
    const m = buscarMeta(g.anuncio)
    if (m) usados.add(m)
    filas.push(fila(m?.nombre || g.anuncio, m, g.ls, ahora))
  }
  for (const m of meta?.ads || []) if (!usados.has(m)) filas.push(fila(m.nombre, m, [], ahora))
  filas.sort((a, b) => (b.gasto ?? 0) - (a.gasto ?? 0) || b.leads - a.leads)
  // Marca un solo anuncio: el que más gasta y no trae ningún calificado.
  const mala = filas.filter((f) => f.gasto > 0 && f.calificados === 0).sort((a, b) => b.gasto - a.gasto)[0]
  if (mala) mala.alerta = true
  return filas
}
function fila(nombre, m, ls, ahora) {
  const a = agregar(ls, ahora)
  const gasto = m ? m.gasto : null
  return {
    anuncio: nombre, gasto, impresiones: m ? m.impresiones : null, cpm: m ? m.cpm : null, frecuencia: m ? m.frecuencia : null, leadsMeta: m ? m.leads : null,
    leads: a.leads, calificados: a.calificados, agendas: a.agendas, ventas: a.ventas, monto: a.monto,
    costoCalificado: gasto ? div(gasto, a.calificados) : null, roas: gasto ? a.monto / gasto : null, alerta: false,
  }
}

// ---------- Serie semanal (gasto y ventas) ----------
function serie(cohorte, meta, ahora, dias) {
  const tam = dias === 7 ? 1 : 7, n = Math.ceil(dias / tam), hoyN = numDia(diaLocal(ahora))
  const b = Array.from({ length: n }, () => ({ gasto: 0, monto: 0, ventas: 0 }))
  const celda = (offset) => (offset >= 0 && offset < dias ? b[n - 1 - Math.floor(offset / tam)] : null)
  for (const d of meta?.diario || []) { const c = celda(hoyN - numDia(d.fecha)); if (c) c.gasto += d.gasto }
  for (const l of cohorte) {
    const t = ts(l); if (t == null) continue
    const c = celda(hoyN - numDia(diaLocal(t)))
    if (c && l.etapa === 'venta') { c.ventas++; c.monto += Number(l.valor) || 0 }
  }
  return b.map((c, i) => {
    const inicio = new Date(ahora - Math.min((n - 1 - i) * tam + (tam - 1), dias - 1) * DIA)
    return { etiqueta: `${pad(inicio.getDate())}/${pad(inicio.getMonth() + 1)}`, ...c }
  })
}

// ---------- Embudo ----------
const PASOS_EMBUDO = [
  { de: 1, a: 2, texto: (p, a, b) => `De ${a} leads solo ${b} califican (${p} %). Tus anuncios traen gente que no encaja: revisa el gancho y las preguntas filtro del formulario.` },
  { de: 2, a: 3, texto: (p, a, b) => `De ${a} calificados solo ${b} llegan a la agenda (${p} %). Contacta más rápido y ofrece 2 horarios concretos en vez de preguntar «¿cuándo puedes?».` },
  { de: 3, a: 4, texto: (p, a, b) => `De ${a} citas que ya pasaron solo ${b} asistieron (${p} %). Se te caen citas: confirma por WhatsApp 24 horas y 2 horas antes.` },
  { de: 4, a: 5, texto: (p, a, b) => `De ${a} que asisten solo ${b} compran (${p} %). Llegan pero no compran: revisa las llamadas (pestaña Llamadas), el precio y las objeciones.` },
]
function embudo(a, meta) {
  const gasto = meta?.total?.gasto || null
  const vals = [meta ? meta.total.impresiones : null, a.leads, a.calificados, a.agendas, a.asistieron, a.ventas]
  const nombres = ['Impresiones', 'Leads', 'Calificados', 'Agendas', 'Asistieron', 'Ventas']
  const etapas = vals.map((v, i) => ({
    id: ['impresiones', 'leads', 'calificados', 'agendas', 'asistieron', 'ventas'][i], nombre: nombres[i], valor: v,
    paso: i === 0 || v == null || !(i === 4 ? vals[3] - a.pendientes : vals[i - 1]) ? null : v / (i === 4 ? vals[3] - a.pendientes : vals[i - 1]),
    costo: gasto && v ? gasto / v : null, cuello: false,
  }))
  let cuello = null
  for (const p of PASOS_EMBUDO) {
    // Las citas que todavía no llegan no cuentan como faltas: el paso de agenda a asistencia mira solo las ya vencidas.
    const prev = p.de === 3 ? vals[3] - a.pendientes : vals[p.de], act = vals[p.a]
    if (!prev) continue
    const pct = act / prev
    if (!cuello || pct < cuello.pct) cuello = { ...p, pct, prev, act }
  }
  let texto = 'Aún no hay leads en este período: cuando lleguen, aquí verás dónde se pierde la gente.'
  if (cuello) { etapas[cuello.a].cuello = true; texto = `Tu cuello está en el paso de ${nombres[cuello.de].toLowerCase()} a ${nombres[cuello.a].toLowerCase()}. ${cuello.texto(String(Math.round(cuello.pct * 1000) / 10).replace('.', ','), cuello.prev, cuello.act)}` }
  return { etapas, cuello: cuello ? { desde: nombres[cuello.de], hasta: nombres[cuello.a], pct: cuello.pct } : null, texto, conMeta: !!meta }
}

// ---------- KPI ----------
function variacion(act, prev, unidad, mejor) {
  if (act == null || prev == null || (unidad === 'pct' && prev === 0)) return null
  const delta = unidad === 'pp' ? (act - prev) * 100 : ((act - prev) / prev) * 100
  const sube = Math.abs(delta) < 0.05 ? null : delta > 0
  const tono = sube === null ? 'neutro' : (sube === (mejor === 'sube') ? 'ok' : 'error')
  return { delta, unidad, tono }
}
function kpis(act, prev, mAct, mPrev) {
  const gA = mAct?.total?.gasto || null, gP = mPrev?.gasto || null
  const roasA = gA ? act.monto / gA : null, roasP = gP ? prev.monto / gP : null
  const cvA = gA ? div(gA, act.ventas) : null, cvP = gP ? div(gP, prev.ventas) : null
  const nsA = pctNoShow(act), nsP = pctNoShow(prev)
  return [
    { id: 'roas', titulo: 'ROAS', valor: roasA, formato: 'x', variacion: variacion(roasA, roasP, 'pct', 'sube'), nota: gA ? null : 'Conecta Meta' },
    { id: 'leads', titulo: 'Leads', valor: act.leads, formato: 'n', variacion: variacion(act.leads, prev.leads, 'pct', 'sube') },
    { id: 'agendas', titulo: 'Agendas', valor: act.agendas, formato: 'n', variacion: variacion(act.agendas, prev.agendas, 'pct', 'sube') },
    { id: 'noshow', titulo: 'No-show', valor: nsA, formato: 'pct', variacion: variacion(nsA, nsP, 'pp', 'baja'), nota: nsA == null ? 'Sin citas' : null },
    { id: 'ventas', titulo: 'Ventas', valor: act.ventas, formato: 'n', variacion: variacion(act.ventas, prev.ventas, 'pct', 'sube'), nota: act.monto ? { monto: act.monto } : null },
    { id: 'costoVenta', titulo: 'Costo por venta', valor: cvA, formato: 'usd', variacion: variacion(cvA, cvP, 'pct', 'baja'), nota: gA ? null : 'Conecta Meta' },
  ]
}

// ---------- Hoy ----------
function itemLead(l, ahora) {
  const t = ts(l)
  return {
    clave: l.lead_id || l.email || l.telefono || '', nombre: nombreDe(l), email: l.email || '', telefono: l.telefono || '', anuncio: l.anuncio || '',
    respuestas: l.respuestas || '', etapa: l.etapa || 'nuevo', haceMs: t == null ? null : Math.max(0, ahora - t), contactado: !!l.primer_contacto,
    cita: l.cita || '', citaMs: l.cita ? parseCita(l.cita) : null,
  }
}
function hoy(todos, cohorte, ahora) {
  const recientes = todos.filter((l) => { const t = ts(l); return t != null && ahora - t <= 14 * DIA })
  const sinContactar = recientes.filter((l) => (l.etapa || 'nuevo') === 'nuevo' && !l.primer_contacto && ahora - ts(l) > 60 * MIN)
  const sinAgenda = recientes.filter((l) => l.etapa === 'calificado' && ahora - (parseFecha(l.actualizado) ?? ts(l)) > 48 * HORA)
  const conCita = todos.filter((l) => l.etapa === 'agendado' && l.no_show !== 'sí')
  const proximas = conCita.filter((l) => { const c = l.cita ? parseCita(l.cita) : null; return c != null && c >= ahora && c <= ahora + 48 * HORA })
    .sort((a, b) => parseCita(a.cita) - parseCita(b.cita))
  const porResolver = conCita.filter((l) => { const c = l.cita ? parseCita(l.cita) : null; return c != null && c < ahora && ahora - c <= 7 * DIA })
    .sort((a, b) => parseCita(b.cita) - parseCita(a.cita))
  const alertas = [
    { id: 'sinContactar', titulo: 'Leads sin contactar', cantidad: sinContactar.length, tono: sinContactar.length ? 'error' : 'ok',
      detalle: sinContactar.length ? `Llevan más de 60 minutos esperando. Entre más tardas, menos contestan.` : 'Todos los leads recientes tienen un primer contacto.' },
    { id: 'sinAgenda', titulo: 'Calificados sin agenda', cantidad: sinAgenda.length, tono: sinAgenda.length ? 'alerta' : 'ok',
      detalle: sinAgenda.length ? 'Calificaron hace más de 48 horas y no tienen cita. Reactívalos antes de que se enfríen.' : 'No hay calificados esperando agenda.' },
    { id: 'agendasProximas', titulo: 'Agendas próximas', cantidad: proximas.length, tono: proximas.length ? 'vivo' : 'neutro',
      detalle: proximas.length ? 'Citas en las próximas 48 horas. Confirma por WhatsApp para que no se caigan.' : 'No hay citas en las próximas 48 horas.' },
  ]
  const llamar = todos.filter((l) => ['nuevo', 'calificado'].includes(l.etapa || 'nuevo') && ts(l) != null && ahora - ts(l) <= 30 * DIA)
    .sort((a, b) => ts(b) - ts(a)).slice(0, 12).map((l) => ({ ...itemLead(l, ahora), sinContactar: sinContactar.includes(l), sinAgenda: sinAgenda.includes(l) }))
  const agendas = [...proximas.map((l) => ({ ...itemLead(l, ahora), tag: 'proxima' })), ...porResolver.map((l) => ({ ...itemLead(l, ahora), tag: 'porResolver' }))].slice(0, 8)
  // Velocidad de primer contacto de los leads del período.
  const conPC = cohorte.map((l) => ({ t: ts(l), pc: parseFecha(l.primer_contacto) })).filter((x) => x.t != null && x.pc != null && x.pc >= x.t)
  const esperas = conPC.map((x) => x.pc - x.t)
  const velocidad = {
    contactados: conPC.length, sinContacto: cohorte.filter((l) => (l.etapa || 'nuevo') === 'nuevo' && !l.primer_contacto).length,
    promedioMin: esperas.length ? esperas.reduce((s, x) => s + x, 0) / esperas.length / MIN : null,
    pctEn60: esperas.length ? esperas.filter((x) => x <= 60 * MIN).length / esperas.length : null,
  }
  const prioridad = sinContactar.length ? `Lo primero: llama a los ${sinContactar.length} ${sinContactar.length === 1 ? 'lead' : 'leads'} que llevan más de una hora sin respuesta.`
    : sinAgenda.length ? `Lo primero: reactiva a los ${sinAgenda.length} calificados que no tienen agenda.`
    : proximas.length ? `Lo primero: confirma las ${proximas.length} ${proximas.length === 1 ? 'cita' : 'citas'} de las próximas 48 horas.` : 'Todo al día. Aprovecha para revisar tus anuncios.'
  return { alertas, prioridad, llamar, agendas, velocidad }
}

// ---------- Llamadas ----------
export function normalizarLlamada(x) {
  const num = (v) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : null)
  const txt = (v) => (v == null ? '' : String(v).trim())
  const resultado = ['ganada', 'perdida', 'no_show', 'seguimiento'].includes(x?.resultado) ? x.resultado : 'seguimiento'
  return {
    fecha: txt(x?.fecha), prospecto: txt(x?.prospecto) || '(sin nombre)', lead: txt(x?.lead), closer: txt(x?.closer), duracionMin: num(x?.duracion_min), resultado,
    score: num(x?.score), subscores: Object.fromEntries(Object.entries(x?.subscores && typeof x.subscores === 'object' ? x.subscores : {}).map(([k, v]) => [k, num(v)])),
    gatillo: txt(x?.gatillo), objecion: txt(x?.objecion), comoSeSupero: txt(x?.como_se_supero), recomendacion: txt(x?.recomendacion),
  }
}
function llamadas(lista, ahora, dias) {
  const pAct = periodo(ahora, dias, 0), pPrev = periodo(ahora, dias, 1)
  const dia = (c) => { const t = parseFecha(c.fecha); return t == null ? (c.fecha || '').slice(0, 10) : diaLocal(t) }
  const act = lista.filter((c) => enPeriodo(dia(c), pAct)), prev = lista.filter((c) => enPeriodo(dia(c), pPrev))
  const prom = (xs, f) => { const v = xs.map(f).filter((n) => n != null && n > 0); return v.length ? v.reduce((s, n) => s + n, 0) / v.length : null }
  const cuenta = (r) => act.filter((c) => c.resultado === r).length
  const scoreA = prom(act, (c) => c.score), scoreP = prom(prev, (c) => c.score)
  return {
    kpis: { total: act.length, ganadas: cuenta('ganada'), perdidas: cuenta('perdida'), noShow: cuenta('no_show'), seguimiento: cuenta('seguimiento'), duracionProm: prom(act, (c) => c.duracionMin), scoreProm: scoreA, scoreVar: variacion(scoreA, scoreP, 'pct', 'sube') },
    lista: act.sort((a, b) => (parseFecha(b.fecha) ?? 0) - (parseFecha(a.fecha) ?? 0)),
  }
}

// ---------- Todo junto ----------
// entrada: { leads, llamadas (ya normalizadas), meta: {actual, anterior} | null, ahora (ms), dias }
export function calcularPanel({ leads, llamadas: lls, meta, ahora, dias }) {
  const pAct = periodo(ahora, dias, 0), pPrev = periodo(ahora, dias, 1)
  const cohorte = (p) => leads.filter((l) => { const t = ts(l); return t != null && enPeriodo(diaLocal(t), p) })
  const cAct = cohorte(pAct), cPrev = cohorte(pPrev)
  const act = agregar(cAct, ahora), prev = agregar(cPrev, ahora)
  const mAct = meta?.actual || null
  const filas = filasMarketing(cAct, mAct, ahora)
  const tot = filas.reduce((s, f) => ({
    gasto: s.gasto + (f.gasto || 0), impresiones: s.impresiones + (f.impresiones || 0), leadsMeta: s.leadsMeta + (f.leadsMeta || 0), leads: s.leads + f.leads,
    calificados: s.calificados + f.calificados, agendas: s.agendas + f.agendas, ventas: s.ventas + f.ventas, monto: s.monto + f.monto,
  }), { gasto: 0, impresiones: 0, leadsMeta: 0, leads: 0, calificados: 0, agendas: 0, ventas: 0, monto: 0 })
  return {
    dias, periodo: pAct, ahora: new Date(ahora).toISOString(), conMeta: !!mAct,
    kpis: kpis(act, prev, mAct, meta?.anterior || null),
    hoy: hoy(leads, cAct, ahora),
    marketing: { filas, totales: { ...tot, cpm: tot.impresiones ? (tot.gasto / tot.impresiones) * 1000 : null, costoCalificado: tot.gasto ? div(tot.gasto, tot.calificados) : null, roas: tot.gasto ? tot.monto / tot.gasto : null }, serie: serie(cAct, mAct, ahora, dias), conMeta: !!mAct },
    embudo: embudo(act, mAct),
    llamadas: llamadas(lls, ahora, dias),
    resumenCrm: act,
  }
}
