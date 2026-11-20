#!/usr/bin/env node
// Mini-CRM del Motor de Clientes: una planilla (datos/leads.csv) + eventos a Meta por la API de conversiones.
// Sin dependencias: Node 18 o más nuevo. Uso: node scripts/crm.mjs <comando>  (o `node scripts/crm.mjs ayuda`).
// La lógica vive en scripts/crm-lib.mjs (la comparte con el panel); este archivo solo lee los comandos.
//
// Seguro por defecto: si CAPI_LIVE no es "true", NUNCA se manda nada a Meta; solo se muestra lo que se mandaría.

import { resolve } from 'node:path'
import { estado, sumar, parsearCsv, leerTexto, desdeMeta, traerDeMeta, nuevoLead, descartar, moverEtapa, marcarNoShow, resumen } from './crm-lib.mjs'

const AYUDA = `Motor de Clientes · mini-CRM
  node scripts/crm.mjs estado                         qué está configurado y en qué modo
  node scripts/crm.mjs importar <archivo.csv>         suma los leads de una descarga de Meta (o tu planilla)
  node scripts/crm.mjs traer                          trae los leads del formulario por API
  node scripts/crm.mjs nuevo "<nombre>" <correo> [tel] [fbc]   lead que llegó por la web o la agenda
  node scripts/crm.mjs etapa <lead> <calificado|agendado|venta|descartado> [monto] [nota]
  node scripts/crm.mjs etapa <lead> agendado [AAAA-MM-DD [HH:MM]] [nota]   con la fecha de la cita (opcional)
  node scripts/crm.mjs etapa <lead> no_show [nota]    no asistió a la cita (queda anotado; a Meta no se le avisa)
  node scripts/crm.mjs resumen                        embudo completo y por anuncio
<lead> = lead_id, correo, teléfono o parte del nombre.`

const [cmd, ...args] = process.argv.slice(2)
try {
  let out
  if (cmd === 'estado') out = estado()
  else if (cmd === 'importar') out = sumar(parsearCsv(leerTexto(resolve(args[0]))).map(desdeMeta))
  else if (cmd === 'traer') out = await traerDeMeta()
  else if (cmd === 'nuevo') out = await nuevoLead(...args.slice(0, 4))
  else if (cmd === 'etapa' && args[1] === 'descartado') out = descartar(args[0], args.slice(2).join(' '))
  else if (cmd === 'etapa' && /^no[_-]?show$/i.test(args[1] || '')) out = marcarNoShow(args[0], args.slice(2).join(' '))
  else if (cmd === 'etapa' && args[1] === 'agendado' && /^\d{4}-\d{2}-\d{2}/.test(args[2] || '')) {
    // La cita puede venir entre comillas («2026-12-03 15:30») o en dos palabras (2026-12-03 15:30).
    const dosPalabras = /^\d{4}-\d{2}-\d{2}$/.test(args[2]) && /^\d{1,2}:\d{2}$/.test(args[3] || '')
    const cita = dosPalabras ? `${args[2]} ${args[3]}` : args[2]
    out = await moverEtapa(args[0], 'agendado', undefined, args.slice(dosPalabras ? 4 : 3).join(' '), { cita })
  }
  else if (cmd === 'etapa') out = await moverEtapa(args[0], args[1], args[2], args.slice(3).join(' '))
  else if (cmd === 'resumen') out = resumen()
  else { console.log(AYUDA); process.exit(cmd && cmd !== 'ayuda' ? 1 : 0) }
  console.log(JSON.stringify(out, null, 2))
} catch (e) {
  console.error(`✗ ${e.message}`)
  process.exit(1)
}
