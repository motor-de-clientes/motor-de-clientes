#!/usr/bin/env node
// Mini-CRM del Motor de Clientes: una planilla (datos/leads.csv) + eventos a Meta por la API de conversiones.
// Sin dependencias: Node 18 o más nuevo. Uso: node scripts/crm.mjs <comando>  (o `node scripts/crm.mjs ayuda`).
//
// Seguro por defecto: si CAPI_LIVE no es "true", NUNCA se manda nada a Meta; solo se muestra lo que se mandaría.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ARCHIVO = resolve(RAIZ, 'datos/leads.csv')
const COLUMNAS = ['lead_id', 'fecha', 'nombre', 'email', 'telefono', 'origen', 'anuncio', 'campana', 'respuestas', 'fbc', 'etapa', 'valor', 'nota', 'actualizado']

// Etapas del embudo y el nombre del evento que recibe Meta. El orden importa: solo se avanza, no se retrocede.
const ETAPAS = {
  nuevo: { evento: 'Lead', web: 'Lead' },
  calificado: { evento: 'lead_calificado', web: 'CompleteRegistration' },
  agendado: { evento: 'llamada_agendada', web: 'Schedule' },
  venta: { evento: 'venta', web: 'Purchase' },
}
const ORDEN = ['nuevo', 'calificado', 'agendado', 'venta']

// ---------- .env sin dependencias ----------
function cargarEnv() {
  const ruta = resolve(RAIZ, '.env')
  if (!existsSync(ruta)) return
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
cargarEnv()
const env = (k, def = '') => (process.env[k] ?? def).trim()
const VERSION = env('META_API_VERSION', 'v26.0')
const EN_VIVO = env('CAPI_LIVE') === 'true'

// ---------- CSV ----------
function leerTexto(ruta) {
  const buf = readFileSync(ruta)
  // Las descargas de Meta vienen en UTF-16 con tabulaciones; las planillas normales en UTF-8 con comas.
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.toString('utf16le').slice(1)
  const txt = buf.toString('utf8')
  return txt.charCodeAt(0) === 0xfeff ? txt.slice(1) : txt
}

function parsearCsv(texto) {
  const sep = (texto.split('\n')[0].match(/\t/g) || []).length > (texto.split('\n')[0].match(/,/g) || []).length ? '\t' : ','
  const filas = []
  let fila = [], campo = '', comillas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++ } else if (c === '"') comillas = false
      else campo += c
    } else if (c === '"') comillas = true
    else if (c === sep) { fila.push(campo); campo = '' }
    else if (c === '\n') { fila.push(campo.replace(/\r$/, '')); filas.push(fila); fila = []; campo = '' }
    else campo += c
  }
  if (campo || fila.length) { fila.push(campo.replace(/\r$/, '')); filas.push(fila) }
  const [cab, ...resto] = filas.filter((f) => f.some((v) => v.trim()))
  if (!cab) return []
  return resto.map((f) => Object.fromEntries(cab.map((k, i) => [k.trim(), (f[i] ?? '').trim()])))
}

const celda = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''))

function leerLeads() {
  return existsSync(ARCHIVO) ? parsearCsv(leerTexto(ARCHIVO)) : []
}

function guardarLeads(leads) {
  mkdirSync(dirname(ARCHIVO), { recursive: true })
  const lineas = [COLUMNAS.join(','), ...leads.map((l) => COLUMNAS.map((k) => celda(l[k])).join(','))]
  writeFileSync(ARCHIVO, lineas.join('\n') + '\n')
}

// ---------- Normalización y hash (lo que Meta pide) ----------
const sha = (v) => createHash('sha256').update(v).digest('hex')
const limpiarId = (v) => String(v || '').replace(/^l:/, '').trim()
const normEmail = (v) => String(v || '').trim().toLowerCase()
const normTel = (v) => String(v || '').replace(/\D/g, '')

function desdeMeta(r) {
  const buscar = (...claves) => {
    for (const k of Object.keys(r)) if (claves.some((c) => k.toLowerCase() === c)) return r[k]
    return ''
  }
  const fijas = new Set(['id', 'created_time', 'ad_id', 'ad_name', 'adset_id', 'adset_name', 'campaign_id', 'campaign_name', 'form_id', 'form_name', 'is_organic', 'platform', 'full_name', 'email', 'phone_number', 'lead_status'])
  const respuestas = Object.entries(r).filter(([k, v]) => !fijas.has(k.toLowerCase()) && v).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`).join(' | ')
  return {
    lead_id: limpiarId(buscar('id', 'lead_id')),
    fecha: buscar('created_time', 'fecha'),
    nombre: buscar('full_name', 'nombre'),
    email: normEmail(buscar('email', 'correo')),
    telefono: normTel(buscar('phone_number', 'telefono')),
    origen: 'formulario-meta',
    anuncio: buscar('ad_name') || buscar('ad_id'),
    campana: buscar('campaign_name') || buscar('campaign_id'),
    respuestas,
    etapa: 'nuevo',
  }
}

function sumar(nuevos) {
  const leads = leerLeads()
  const ya = new Set(leads.map((l) => l.lead_id || l.email))
  let agregados = 0
  for (const n of nuevos) {
    const clave = n.lead_id || n.email
    if (!clave || ya.has(clave)) continue
    leads.push({ ...n, actualizado: new Date().toISOString() })
    ya.add(clave)
    agregados++
  }
  guardarLeads(leads)
  return { agregados, total: leads.length }
}

// ---------- Evento para Meta ----------
function armarEvento(lead, etapa, valor) {
  const def = ETAPAS[etapa]
  const ahora = Math.floor(Date.now() / 1000)
  const eventId = `${lead.lead_id || normEmail(lead.email) || normTel(lead.telefono)}-${etapa}`
  if (lead.lead_id) {
    // Formulario instantáneo de Meta: formato «Conversion Leads» (CAPI para CRM). Meta exige estos tres campos.
    return {
      event_name: def.evento,
      event_time: ahora,
      event_id: eventId,
      action_source: 'system_generated',
      user_data: {
        lead_id: String(lead.lead_id),
        ...(lead.email ? { em: [sha(normEmail(lead.email))] } : {}),
        ...(lead.telefono ? { ph: [sha(normTel(lead.telefono))] } : {}),
      },
      custom_data: {
        event_source: 'crm',
        lead_event_source: env('CRM_NOMBRE', 'Motor de Clientes'),
        ...(valor ? { value: Number(valor), currency: env('MONEDA', 'USD') } : {}),
      },
    }
  }
  // Web + agenda: evento estándar con el fbc (clic del anuncio) y los datos de la persona hasheados.
  if (!lead.email && !lead.telefono && !lead.fbc) throw new Error('Este lead no tiene lead_id, correo, teléfono ni fbc: Meta no puede saber quién es.')
  return {
    event_name: def.web,
    event_time: ahora,
    event_id: eventId,
    action_source: 'website',
    ...(env('URL_SITIO') ? { event_source_url: env('URL_SITIO') } : {}),
    user_data: {
      ...(lead.email ? { em: [sha(normEmail(lead.email))] } : {}),
      ...(lead.telefono ? { ph: [sha(normTel(lead.telefono))] } : {}),
      ...(lead.fbc ? { fbc: lead.fbc } : {}),
    },
    custom_data: valor ? { value: Number(valor), currency: env('MONEDA', 'USD') } : {},
  }
}

async function enviar(evento) {
  const pixel = env('META_PIXEL_ID'), token = env('META_CAPI_TOKEN'), prueba = env('META_TEST_EVENT_CODE')
  const cuerpo = { data: [evento], ...(prueba ? { test_event_code: prueba } : {}) }
  if (!EN_VIVO) return { modo: 'simulacion', se_mandaria: cuerpo }
  // El lead_id es un entero de hasta 17 dígitos: va sin comillas y sin pasar por Number (perdería precisión).
  const json = JSON.stringify(cuerpo).replace(/"lead_id":"(\d+)"/g, '"lead_id":$1')
  if (!pixel || !token) throw new Error('CAPI_LIVE=true pero falta META_PIXEL_ID o META_CAPI_TOKEN en .env')
  const r = await fetch(`https://graph.facebook.com/${VERSION}/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: json,
  })
  const resp = await r.json()
  if (!r.ok) throw new Error(`Meta respondió ${r.status}: ${resp?.error?.message || JSON.stringify(resp)}`)
  return { modo: prueba ? 'prueba (Probar eventos)' : 'en vivo', respuesta: resp }
}

// ---------- Comandos ----------
async function traerDeMeta() {
  const form = env('META_FORM_ID'), token = env('META_PAGE_TOKEN')
  if (!form || !token) throw new Error('Para traer leads por API necesitas META_FORM_ID y META_PAGE_TOKEN (token de la página con permiso leads_retrieval). Alternativa: descarga el CSV desde Meta y usa `importar`.')
  const nuevos = []
  let url = `https://graph.facebook.com/${VERSION}/${form}/leads?fields=id,created_time,ad_name,campaign_name,field_data&limit=100&access_token=${encodeURIComponent(token)}`
  for (let pagina = 0; url && pagina < 20; pagina++) {
    const r = await fetch(url)
    const json = await r.json()
    if (!r.ok) throw new Error(`Meta respondió ${r.status}: ${json?.error?.message}`)
    for (const l of json.data || []) {
      const campos = Object.fromEntries((l.field_data || []).map((f) => [f.name, (f.values || []).join(', ')]))
      nuevos.push(desdeMeta({ id: l.id, created_time: l.created_time, ad_name: l.ad_name, campaign_name: l.campaign_name, ...campos }))
    }
    url = json.paging?.next
  }
  return sumar(nuevos)
}

function buscarLead(leads, q) {
  const t = String(q || '').toLowerCase()
  const exactos = leads.filter((l) => [l.lead_id, l.email, l.telefono].some((v) => v && v.toLowerCase() === t))
  if (exactos.length) return exactos
  return leads.filter((l) => (l.nombre || '').toLowerCase().includes(t))
}

async function moverEtapa(q, etapa, valor, nota) {
  if (!ETAPAS[etapa]) throw new Error(`Etapa desconocida «${etapa}». Usa: ${ORDEN.join(', ')} o descartado.`)
  const leads = leerLeads()
  const hallados = buscarLead(leads, q)
  if (hallados.length !== 1) throw new Error(hallados.length ? `«${q}» calza con ${hallados.length} leads; usa el lead_id o el correo.` : `No encontré «${q}».`)
  const lead = hallados[0]
  if (ORDEN.indexOf(etapa) <= ORDEN.indexOf(lead.etapa)) throw new Error(`${lead.nombre || lead.lead_id} ya está en «${lead.etapa}»; no se reenvía (Meta contaría dos veces).`)
  if (etapa === 'venta' && !valor) throw new Error('Una venta lleva su monto: node scripts/crm.mjs etapa <lead> venta <monto>')
  const resultado = await enviar(armarEvento(lead, etapa, valor))
  Object.assign(lead, { etapa, valor: valor || lead.valor, nota: nota || lead.nota, actualizado: new Date().toISOString() })
  guardarLeads(leads)
  return { lead: lead.nombre || lead.lead_id, etapa, ...resultado }
}

function resumen() {
  const leads = leerLeads()
  const cuenta = Object.fromEntries([...ORDEN, 'descartado'].map((e) => [e, leads.filter((l) => l.etapa === e).length]))
  const ventas = leads.filter((l) => l.etapa === 'venta').reduce((s, l) => s + Number(l.valor || 0), 0)
  const porAnuncio = {}
  for (const l of leads) {
    const a = l.anuncio || '(sin anuncio)'
    porAnuncio[a] ??= { leads: 0, calificados: 0, agendados: 0, ventas: 0 }
    porAnuncio[a].leads++
    if (ORDEN.indexOf(l.etapa) >= 1) porAnuncio[a].calificados++
    if (ORDEN.indexOf(l.etapa) >= 2) porAnuncio[a].agendados++
    if (l.etapa === 'venta') porAnuncio[a].ventas++
  }
  return { total: leads.length, por_etapa: cuenta, monto_vendido: ventas, por_anuncio: porAnuncio }
}

function estado() {
  const ok = (k) => (env(k) ? 'configurado' : 'falta')
  return {
    modo: EN_VIVO ? (env('META_TEST_EVENT_CODE') ? 'EN VIVO con código de prueba' : 'EN VIVO') : 'simulación (no se manda nada)',
    META_PIXEL_ID: ok('META_PIXEL_ID'), META_CAPI_TOKEN: ok('META_CAPI_TOKEN'), META_TEST_EVENT_CODE: ok('META_TEST_EVENT_CODE'),
    META_FORM_ID: ok('META_FORM_ID'), META_PAGE_TOKEN: ok('META_PAGE_TOKEN'), version_api: VERSION, leads_en_planilla: leerLeads().length,
  }
}

const AYUDA = `Motor de Clientes · mini-CRM
  node scripts/crm.mjs estado                         qué está configurado y en qué modo
  node scripts/crm.mjs importar <archivo.csv>         suma los leads de una descarga de Meta (o tu planilla)
  node scripts/crm.mjs traer                          trae los leads del formulario por API
  node scripts/crm.mjs nuevo "<nombre>" <correo> [tel] [fbc]   lead que llegó por la web o la agenda
  node scripts/crm.mjs etapa <lead> <calificado|agendado|venta|descartado> [monto] [nota]
  node scripts/crm.mjs resumen                        embudo completo y por anuncio
<lead> = lead_id, correo, teléfono o parte del nombre.`

const [cmd, ...args] = process.argv.slice(2)
try {
  let out
  if (cmd === 'estado') out = estado()
  else if (cmd === 'importar') out = sumar(parsearCsv(leerTexto(resolve(args[0]))).map(desdeMeta))
  else if (cmd === 'traer') out = await traerDeMeta()
  else if (cmd === 'nuevo') {
    const [nombre, email, telefono, fbc] = args
    const lead = { lead_id: '', fecha: new Date().toISOString(), nombre, email: normEmail(email), telefono: normTel(telefono), origen: 'web', fbc: fbc || '', etapa: 'nuevo' }
    out = { ...sumar([lead]), evento: await enviar(armarEvento(lead, 'nuevo')) }
  } else if (cmd === 'etapa' && args[1] === 'descartado') {
    const leads = leerLeads(); const [l] = buscarLead(leads, args[0])
    if (!l) throw new Error(`No encontré «${args[0]}».`)
    Object.assign(l, { etapa: 'descartado', nota: args.slice(2).join(' ') || l.nota, actualizado: new Date().toISOString() }); guardarLeads(leads)
    out = { lead: l.nombre || l.lead_id, etapa: 'descartado', nota: 'a Meta no se le avisa nada' }
  } else if (cmd === 'etapa') out = await moverEtapa(args[0], args[1], args[2], args.slice(3).join(' '))
  else if (cmd === 'resumen') out = resumen()
  else { console.log(AYUDA); process.exit(cmd && cmd !== 'ayuda' ? 1 : 0) }
  console.log(JSON.stringify(out, null, 2))
} catch (e) {
  console.error(`✗ ${e.message}`)
  process.exit(1)
}
