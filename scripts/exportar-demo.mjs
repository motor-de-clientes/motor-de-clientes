#!/usr/bin/env node
// Genera dist-demo/: la cabina como página estática con los datos de ejemplo, lista para publicar en cualquier hosting.
//   node scripts/exportar-demo.mjs        (o `npm run demo`)
// No lee tu .env, tus leads ni tu progreso: solo datos-ejemplo/ y el código del panel. Sirve desde cualquier carpeta (rutas relativas).
import { mkdirSync, rmSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as crm from './crm-lib.mjs'
import { MODULOS_CLIENTE, panelCompleto, metricasMeta, listarLeads } from '../panel/nucleo.mjs'
import { leerLeadsDe, leerLlamadas, leerCriterios } from '../panel/datos.mjs'
import { PASOS } from '../panel/pasos.mjs'

const SALIDA = resolve(crm.RAIZ, 'dist-demo')
const escribir = (rel, obj) => writeFileSync(resolve(SALIDA, rel), `${JSON.stringify(obj)}\n`)

rmSync(SALIDA, { recursive: true, force: true })
mkdirSync(resolve(SALIDA, 'api'), { recursive: true })

// Página y módulos del navegador (los mismos que sirve el panel).
const html = readFileSync(resolve(crm.RAIZ, 'panel/index.html'), 'utf8')
  .replace('<script type="module" src="/app.mjs"></script>', '<script>window.MDC_ESTATICO = true</script>\n<script type="module" src="./app.mjs"></script>')
  .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">')
if (!html.includes('MDC_ESTATICO')) throw new Error('No encontré la etiqueta del módulo en panel/index.html.')
writeFileSync(resolve(SALIDA, 'index.html'), html)
for (const m of MODULOS_CLIENTE) copyFileSync(resolve(crm.RAIZ, `panel/${m}.mjs`), resolve(SALIDA, `${m}.mjs`))

// Estado de una alumna inventada que va por el paso «Anuncios». Nada de aquí viene de tu .env.
const hechos = ['inicio', 'embudo', 'conectar', 'negocio', 'teoria', 'medicion']
escribir('api/estado.json', {
  progreso: { pasoActual: 'anuncios', completados: hechos, checks: { medicion: [0, 1, 2] }, embudo: 'A', cpl_max: 30 },
  env: { META_PIXEL_ID: 'falta', META_CAPI_TOKEN: 'falta', META_TEST_EVENT_CODE: 'falta', META_AD_ACCOUNT_ID: 'falta', META_ADS_TOKEN: 'falta', CAPI_LIVE: false },
  moneda: 'USD', negocio: { perfil: { llenos: 0, total: 0 }, oferta: { llenos: 0, total: 0 } },
  leads: crm.resumen(leerLeadsDe(true)), ejemplo: { sugerido: true }, conteos: { leads: 0, llamadas: leerLlamadas(true).lista.length },
})
if (!PASOS.length || !hechos.every((id) => PASOS.some((p) => p.id === id))) throw new Error('Los pasos de la demo no calzan con panel/pasos.mjs.')
escribir('api/leads.json', listarLeads(true))
escribir('api/criterios.json', { ok: true, ...leerCriterios(true) })

for (const dias of [7, 30, 90]) {
  const p = await panelCompleto(dias, true)
  escribir(`api/panel-${dias}.json`, p)
  escribir(`api/llamadas-${dias}.json`, { ok: true, dias, ...p.llamadas })
  escribir(`api/meta-${dias}.json`, await metricasMeta(dias, true))
  escribir(`api/salud-${dias}.json`, { ok: true, dias, salud: p.salud, puedoGastarMas: p.gastar })
}
console.log(`Demo lista en ${SALIDA}\nPublícala como carpeta: abre index.html desde cualquier servidor web (por ejemplo «npx serve dist-demo»; con doble clic no carga porque los navegadores bloquean módulos desde file://).`)
