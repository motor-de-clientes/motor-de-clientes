#!/usr/bin/env node
// Genera los datos FICTICIOS de «Agentia» que usa el panel en modo «Datos de ejemplo» (carpeta datos-ejemplo/).
// Es determinista: la misma semilla produce siempre los mismos archivos. Uso: node scripts/generar-ejemplo.mjs
// Los nombres, correos y teléfonos son inventados; los teléfonos y correos no existen.

import { writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { COLUMNAS, RAIZ } from './crm-lib.mjs'

const SALIDA = resolve(RAIZ, 'datos-ejemplo')
const AHORA = Date.UTC(2026, 10, 19, 21, 0, 0) // 19-nov-2026, 18:00 en Chile
const DIA = 86400000, MIN = 60000, HORA = 3600000

// ---------- Azar con semilla ----------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const azar = mulberry32(20261119)
const entre = (a, b) => a + azar() * (b - a)
const entero = (a, b) => Math.floor(entre(a, b + 1))
const elegir = (xs) => xs[Math.floor(azar() * xs.length)]
const barajar = (xs) => { const r = [...xs]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] } return r }

// ---------- Fechas en hora de Chile (UTC-3, verano) ----------
const chile = (ms) => new Date(ms - 3 * HORA)
const p2 = (n) => String(n).padStart(2, '0')
const diaChile = (ms) => { const d = chile(ms); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}` }
const citaTexto = (ms) => { const d = chile(ms); return `${diaChile(ms)} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}` }
const iso = (ms) => new Date(ms).toISOString()
const aHoraCita = (ms) => { const d = chile(ms); return ms - (d.getUTCHours() * HORA + d.getUTCMinutes() * MIN) + entero(9, 17) * HORA + elegir([0, 30]) * MIN } // 9:00-17:30

// ---------- Anuncios ----------
const ADS = [
  { id: 'A1', nombre: 'A1 leads de noche', n: 25, gasto: 3.6, cpm: 9.2, frec: 1.6, calidad: 0.6, noche: true, meta: '120260000000001' },
  { id: 'A2', nombre: 'A2 demo', n: 22, gasto: 3.4, cpm: 7.1, frec: 1.3, calidad: 0.7, meta: '120260000000002' },
  { id: 'A3', nombre: 'A3 vendedores ocupados', n: 18, gasto: 2.4, cpm: 8.4, frec: 1.9, calidad: 0.55, meta: '120260000000003' },
  { id: 'A4', nombre: 'A4 para quién no es', n: 13, gasto: 1.6, cpm: 12.8, frec: 2.4, calidad: 0.75, meta: '120260000000004' },
  // El anuncio malo: gasta mucho, trae leads baratos y ninguno califica.
  { id: 'A5', nombre: 'A5 oferta genérica', n: 12, gasto: 3.4, cpm: 6.2, frec: 1.2, calidad: 0, meta: '120260000000005' },
]

const NOMBRES = ['Rodrigo', 'Carla', 'Matías', 'Valentina', 'Sebastián', 'Francisca', 'Ignacio', 'Daniela', 'Felipe', 'Constanza', 'Tomás', 'Antonia', 'Joaquín', 'Camila', 'Cristóbal', 'Javiera', 'Nicolás', 'Fernanda', 'Gonzalo', 'Paula', 'Andrés', 'Marcela', 'Pablo', 'Sofía', 'Diego', 'Catalina', 'Martín', 'Isidora', 'Álvaro', 'Renata']
const APELLIDOS = ['Fuentes', 'Vidal', 'Rojas', 'Morales', 'Salinas', 'Pizarro', 'Cárdenas', 'Bravo', 'Soto', 'Araya', 'Muñoz', 'Tapia', 'Reyes', 'Campos', 'Vera', 'Lagos', 'Navarro', 'Ibáñez', 'Maldonado', 'Cortés', 'Figueroa', 'Orellana', 'Silva', 'Sandoval', 'Henríquez', 'Valdés', 'Carrasco', 'Espinoza', 'Godoy', 'Parra']
const sinTilde = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const todosNombres = barajar(NOMBRES.flatMap((n) => APELLIDOS.map((a) => [n, a]))).slice(0, 90)

// ---------- Leads: fechas y anuncios ----------
const ESPECIALES = [ // los que llegaron «hoy» y siguen sin contactar (alimentan las alertas de Hoy)
  { edad: 20 * MIN, ad: 'A2' },
  { edad: 95 * MIN, ad: 'A1' },
  { edad: 26 * HORA, ad: 'A3' },
  { edad: 3 * DIA + 2 * HORA, ad: 'A4' },
]
const bolsa = barajar(ADS.flatMap((a) => Array(a.n - (ESPECIALES.some((e) => e.ad === a.id) ? 1 : 0)).fill(a.id)))
const N = 90, normales = N - ESPECIALES.length
const leads = []
for (let i = 0; i < normales; i++) {
  const u = (i + azar()) / normales
  const edad = Math.max(1.2 * DIA, 89.4 * DIA * Math.pow(u, 1.25))
  leads.push({ edad, ad: bolsa[i] })
}
for (const e of ESPECIALES) leads.push({ edad: e.edad, ad: e.ad, especial: true })
leads.sort((a, b) => b.edad - a.edad) // del más viejo al más nuevo

leads.forEach((l, i) => {
  const ad = ADS.find((a) => a.id === l.ad)
  let ms = AHORA - l.edad
  if (!l.especial) { // hora del día: A1 llega de noche, el resto en horario normal
    const base = ms - ((chile(ms).getUTCHours()) * HORA + chile(ms).getUTCMinutes() * MIN)
    ms = base + (ad.noche ? entre(20, 23.9) : entre(9, 21)) * HORA
    if (ms > AHORA - 6 * HORA) ms = AHORA - 6 * HORA - azar() * 5 * HORA
  }
  l.ms = ms; l.idx = i; l.ad = ad; l.n = todosNombres[i]
})
leads.sort((a, b) => a.ms - b.ms)
leads.forEach((l, i) => { l.idx = i })

// ---------- Resultados ----------
const normalesNoA5 = leads.filter((l) => !l.especial && l.ad.id !== 'A5')
const puntaje = (l) => l.ad.calidad + azar() * 0.5
const calificados = new Set(normalesNoA5.map((l) => [l, puntaje(l)]).sort((a, b) => b[1] - a[1]).slice(0, 54).map(([l]) => l))
const antiguedad = (l) => (AHORA - l.ms) / DIA
const agendables = [...calificados].filter((l) => antiguedad(l) >= 3).map((l) => [l, puntaje(l)]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([l]) => l)
agendables.sort((a, b) => b.ms - a.ms) // del más nuevo al más viejo
const ROLES = ['pendiente', 'pendiente', 'asistio', 'venta', 'noshow', 'asistio', 'noshow', 'venta', 'asistio', 'noshow', 'asistio', 'venta', 'noshow', 'asistio']
agendables.forEach((l, i) => { l.rol = ROLES[i] })

const NOTAS_DESCARTE = ['vende menos de 10 autos al mes', 'solo estaba mirando', 'no usa WhatsApp para vender', 'pedía un bot gratis', 'ya tiene un proveedor']
const NOTAS_NOSHOW = ['no contestó la videollamada', 'avisó que no podía y no reagendó', 'no se conectó, se le escribió por WhatsApp']

function respuestas(l, bueno) {
  const autos = bueno ? elegir(['10 a 30', '10 a 30', 'más de 30']) : elegir(['menos de 10', '10 a 30'])
  const msgs = bueno ? elegir(['10 a 50', 'más de 50']) : elegir(['menos de 10', '10 a 50'])
  const plazo = bueno ? elegir(['este mes', 'este mes', 'en 3 meses']) : elegir(['solo estoy mirando', 'en 3 meses'])
  let a = autos, m = msgs, p = plazo
  if (!bueno && a !== 'menos de 10' && m !== 'menos de 10' && p !== 'solo estoy mirando') p = 'solo estoy mirando'
  return `¿cuántos autos venden al mes?: ${a} | ¿cuántos mensajes de WhatsApp reciben al día?: ${m} | ¿cuándo te gustaría implementarlo?: ${p}`
}
const demora = () => { const r = azar(); return (r < 0.35 ? entre(3, 25) : r < 0.7 ? entre(40, 240) : entre(300, 1800)) * MIN }

const filas = leads.map((l, i) => {
  const [nombre, apellido] = l.n
  const id = String(1209876543210000 + 10001 + i * 7)
  const fila = {
    lead_id: id, fecha: iso(l.ms), nombre: `${nombre} ${apellido} (EJEMPLO)`, email: `${sinTilde(nombre)}.${sinTilde(apellido)}@automotora-ejemplo.cl`,
    telefono: `5691111${String(1000 + i * 3).padStart(4, '0')}`, origen: 'formulario-meta', anuncio: l.ad.nombre, campana: 'Agentia · concesionarias (EJEMPLO)',
    respuestas: '', fbc: '', etapa: 'nuevo', valor: '', nota: '', actualizado: iso(l.ms), primer_contacto: '', cita: '', no_show: '',
  }
  const contactar = () => Math.min(l.ms + demora(), AHORA - 10 * MIN)
  const sigue = (desde, a, b) => Math.min(desde + entre(a, b), AHORA - 5 * MIN)
  if (l.especial) { fila.respuestas = respuestas(l, true); return fila }
  if (l.ad.id === 'A5' || !calificados.has(l)) {
    fila.respuestas = respuestas(l, false)
    const viejo = antiguedad(l) > 25
    if (l.ad.id === 'A5' && viejo && azar() < 0.3) return fila // lead viejo que nunca se contactó
    const pc = contactar(); fila.primer_contacto = iso(pc); fila.etapa = 'descartado'; fila.nota = elegir(NOTAS_DESCARTE); fila.actualizado = iso(sigue(pc, 1 * HORA, 2 * DIA))
    return fila
  }
  fila.respuestas = respuestas(l, true)
  const pc = contactar(); fila.primer_contacto = iso(pc)
  const cal = sigue(pc, 20 * MIN, 3 * HORA)
  fila.etapa = 'calificado'; fila.actualizado = iso(cal)
  if (!l.rol) return fila
  const agenda = sigue(cal, 2 * HORA, 1 * DIA)
  fila.etapa = 'agendado'; fila.actualizado = iso(agenda)
  if (l.rol === 'pendiente') { fila.cita = citaTexto(AHORA + (agendables.indexOf(l) === 0 ? 16 : 40) * HORA); return fila }
  fila.cita = l.rol === 'asistio' && l.idx === agendables[2].idx ? citaTexto(AHORA - 31 * HORA) : citaTexto(Math.min(aHoraCita(agenda + entre(1, 4) * DIA), AHORA - 30 * HORA))
  if (l.rol === 'noshow') { fila.no_show = 'sí'; fila.nota = elegir(NOTAS_NOSHOW); return fila }
  if (l.rol === 'venta') {
    const citaMs = Date.parse(`${fila.cita.replace(' ', 'T')}:00-03:00`)
    fila.etapa = 'venta'; fila.valor = String(entero(24, 30) * 50); fila.nota = 'cerró después de la demo'; fila.actualizado = iso(Math.min(citaMs + entre(2, 26) * HORA, AHORA - 2 * HORA))
  }
  return fila
})

// ---------- Escribir ----------
if (existsSync(SALIDA)) { // solo se borran los archivos que genera este script
  for (const f of ['leads.csv', 'meta.json']) rmSync(resolve(SALIDA, f), { force: true })
  if (existsSync(resolve(SALIDA, 'llamadas'))) for (const f of readdirSync(resolve(SALIDA, 'llamadas'))) if (f.endsWith('.json')) rmSync(resolve(SALIDA, 'llamadas', f))
}
mkdirSync(resolve(SALIDA, 'llamadas'), { recursive: true })
// Mismas columnas que datos/leads.csv.
const celda = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''))
writeFileSync(resolve(SALIDA, 'leads.csv'), [COLUMNAS.join(','), ...filas.map((l) => COLUMNAS.map((k) => celda(l[k])).join(','))].join('\n') + '\n')

// Meta: una fila por día y por anuncio.
const porDia = new Map()
for (const l of filas) { const k = `${diaChile(Date.parse(l.fecha))}|${l.anuncio}`; porDia.set(k, (porDia.get(k) || 0) + 1) }
const diario = []
for (let d = 89; d >= 0; d--) {
  const dia = diaChile(AHORA - d * DIA)
  const finde = [0, 6].includes(new Date(Date.parse(`${dia}T12:00:00Z`)).getUTCDay())
  for (const ad of ADS) {
    const gasto = Math.round(ad.gasto * entre(0.78, 1.22) * (finde ? 0.9 : 1.04) * 100) / 100
    const impresiones = Math.round((gasto / (ad.cpm * entre(0.94, 1.06))) * 1000)
    diario.push({ fecha: dia, ad_id: ad.meta, ad_name: ad.nombre, gasto, impresiones, frecuencia: Math.round(ad.frec * entre(0.92, 1.08) * 100) / 100, leads: porDia.get(`${dia}|${ad.nombre}`) || 0 })
  }
}
const meta = { cuenta: { nombre: 'Agentia · cuenta de ejemplo', moneda: 'USD' }, ahora: iso(AHORA), diario: '__DIARIO__' }
writeFileSync(resolve(SALIDA, 'meta.json'), JSON.stringify(meta, null, 2).replace('"__DIARIO__"', '[\n' + diario.map((r) => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]') + '\n')

// ---------- Llamadas ----------
const CLOSERS = ['Camila Ortega (EJEMPLO)', 'Rafael Peña (EJEMPLO)']
const por = (rol) => agendables.filter((l) => l.rol === rol)
const venta = por('venta'), asistio = por('asistio'), noshow = por('noshow')
const fila_de = (l) => filas[l.idx]
const GANADAS = [
  { score: 91, sub: [24, 23, 19, 13, 12], gatillo: '«Vi tu demo del agente respondiendo a las 11 de la noche y me pasó exactamente eso la semana pasada»', objecion: '«Mis clientes se van a dar cuenta de que es un robot»', como: 'Se le mostró la conversación de la demo sin cortes y se le propuso probarlo 2 semanas con su propio WhatsApp.', rec: 'Cerrar en la misma llamada fue lo correcto. Pedir el pago de implementación antes de colgar.' },
  { score: 84, sub: [21, 22, 16, 13, 12], gatillo: '«Mis vendedores pasan la mañana contestando precios y no cierran nada»', objecion: '«Ya tengo vendedores, no quiero reemplazarlos»', como: 'Se aclaró que el agente les filtra a los curiosos y les pasa solo a quien quiere visitar el local.', rec: 'Dejar por escrito qué hace el agente y qué sigue haciendo el vendedor, para que no lo vea como reemplazo.' },
  { score: 88, sub: [23, 22, 18, 13, 12], gatillo: '«Me escriben a toda hora y perdemos los de la noche y el fin de semana»', objecion: '«No sé si me conviene el precio mensual»', como: 'Se calculó en voz alta cuántos autos extra tendría que vender al mes para pagar el plan.', rec: 'Usar siempre el cálculo de autos extra: funcionó. Agendar el onboarding de inmediato.' },
]
const PERDIDAS = [
  { score: 52, sub: [14, 10, 9, 10, 9], gatillo: '«Quería ver cuánto cuesta, nada más»', objecion: '«Lo veo en unos meses, ahora no tengo plata»', como: 'No se superó: se le dejó la demo grabada pero no se fijó una fecha de seguimiento.', rec: 'Cuando dice «más adelante», agendar el seguimiento en esa misma llamada con fecha y hora.' },
  { score: 61, sub: [17, 12, 10, 11, 11], gatillo: '«Un amigo de otra automotora me comentó de ustedes»', objecion: '«Tengo que consultarlo con mi socio»', como: 'No se superó: el socio no estaba en la llamada.', rec: 'Pedir desde la agenda que asistan todos los que deciden. Sin el socio presente, la llamada no cierra.' },
]
const SEGUIMIENTO = { score: 73, sub: [19, 17, 14, 11, 12], gatillo: '«Me llegó el anuncio de que atienden a quien vende más de 10 autos y justo es mi caso»', objecion: '«Quiero ver cómo se integra con mi sistema actual»', como: 'Se prometió una demo técnica con su sistema; quedó pendiente la fecha.', rec: 'Cerrar la fecha de la demo técnica hoy mismo. Mandar el resumen por WhatsApp antes de 24 horas.' }
const slug = (s) => sinTilde(s.replace(/\s*\(EJEMPLO\)\s*/g, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const llamadas = []
const dims = ['contexto', 'presupuesto', 'timing', 'compromiso', 'fit']
const mk = (l, resultado, plantilla, i) => {
  const f = fila_de(l)
  const citaMs = Date.parse(`${f.cita.replace(' ', 'T')}:00-03:00`)
  const dur = resultado === 'ganada' ? entero(38, 52) : resultado === 'perdida' ? entero(18, 28) : entero(26, 34)
  llamadas.push({
    fecha: iso(citaMs), prospecto: f.nombre, lead: f.email, closer: CLOSERS[i % 2], duracion_min: dur, resultado, score: plantilla.score,
    subscores: Object.fromEntries(dims.map((d, k) => [d, plantilla.sub[k]])), gatillo: plantilla.gatillo, objecion: plantilla.objecion,
    como_se_supero: plantilla.como, recomendacion: plantilla.rec,
  })
}
venta.forEach((l, i) => mk(l, 'ganada', GANADAS[i], i))
asistio.slice(0, 2).forEach((l, i) => mk(l, 'perdida', PERDIDAS[i], i + 1))
mk(asistio[2], 'seguimiento', SEGUIMIENTO, 0)
noshow.slice(0, 2).forEach((l, i) => {
  const f = fila_de(l)
  llamadas.push({
    fecha: iso(Date.parse(`${f.cita.replace(' ', 'T')}:00-03:00`)), prospecto: f.nombre, lead: f.email, closer: CLOSERS[i % 2], duracion_min: 0, resultado: 'no_show', score: 0,
    subscores: Object.fromEntries(dims.map((d) => [d, 0])), gatillo: '«Quiero ver cómo funciona con mi WhatsApp»', objecion: '', como_se_supero: '',
    recomendacion: 'No se conectó. Confirmar por WhatsApp 24 horas y 2 horas antes de la cita, y reagendar el mismo día.',
  })
})
for (const c of llamadas) writeFileSync(resolve(SALIDA, 'llamadas', `${c.fecha.slice(0, 10)}-${slug(c.prospecto)}.json`), JSON.stringify(c, null, 2) + '\n')

const cuenta = (e) => filas.filter((l) => l.etapa === e).length
console.log(`datos-ejemplo/ listo: ${filas.length} leads · ${cuenta('descartado')} descartados · ${filas.filter((l) => l.etapa !== 'nuevo' && l.etapa !== 'descartado').length} calificados o más · ${filas.filter((l) => ['agendado', 'venta'].includes(l.etapa)).length} agendas · ${cuenta('venta')} ventas · ${llamadas.length} llamadas · gasto ${diario.reduce((s, r) => s + r.gasto, 0).toFixed(0)} USD`)
