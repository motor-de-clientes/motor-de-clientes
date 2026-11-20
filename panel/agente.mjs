// «Abrir en Claude» / «Abrir en Codex»: abre una terminal nueva en la carpeta del curso con el agente interactivo y el prompt ya puesto.
// El texto NUNCA viene del navegador: el panel recibe solo (agente, paso, bloque) y busca el prompt en panel/pasos.mjs.
import { writeFileSync, mkdirSync, chmodSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import * as crm from '../scripts/crm-lib.mjs'
import { mal } from './datos.mjs'
import { textoDePrompt } from './nucleo.mjs'

const AGENTES = { claude: 'Claude Code', codex: 'Codex' }
const comillasSh = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`

function existeComando(nombre) {
  try {
    const r = process.platform === 'win32' ? spawnSync('where', [nombre], { stdio: 'ignore' }) : spawnSync('sh', ['-c', 'command -v "$1"', 'sh', nombre], { stdio: 'ignore' })
    return r.status === 0
  } catch { return false }
}

function lanzar(cmd, args) {
  const p = spawn(cmd, args, { stdio: 'ignore', detached: true })
  p.on('error', () => {})
  p.unref()
}

export function abrirAgente({ agente, pasoId, indiceBloque }) {
  if (!Object.hasOwn(AGENTES, agente)) throw mal('Ese agente no existe. Usa «claude» o «codex».')
  const texto = textoDePrompt(pasoId, indiceBloque)
  if (!existeComando(agente)) throw mal(`No encontré ${AGENTES[agente]} instalado; copia el prompt y pégalo en tu agente.`)
  const dir = resolve(crm.RAIZ, 'datos')
  mkdirSync(dir, { recursive: true })
  writeFileSync(resolve(dir, '.prompt-actual.txt'), texto.endsWith('\n') ? texto : `${texto}\n`)
  const ok = { ok: true, agente, mensaje: `Abrí una terminal nueva con ${AGENTES[agente]} y tu prompt. Mira esa ventana.` }

  if (process.platform === 'win32') {
    // Mejor esfuerzo: PowerShell lee el prompt entero (con sus saltos de línea) desde el archivo.
    const bat = resolve(dir, '.abrir-agente.bat')
    writeFileSync(bat, `@echo off\r\ncd /d "${crm.RAIZ}"\r\nstart "Motor de Clientes" powershell -NoExit -NoProfile -Command "& ${agente} (Get-Content -Raw -Encoding UTF8 'datos\\.prompt-actual.txt')"\r\n`)
    if (process.env.MDC_SIN_TERMINAL !== '1') lanzar('cmd', ['/c', 'start', '', bat])
    return ok
  }
  const sh = resolve(dir, '.abrir-agente.command')
  writeFileSync(sh, `#!/bin/bash\ncd ${comillasSh(crm.RAIZ)} || exit 1\n${agente} "$(cat datos/.prompt-actual.txt)"\n`)
  chmodSync(sh, 0o755)
  if (process.env.MDC_SIN_TERMINAL === '1') return ok // solo para pruebas automáticas: prepara los archivos y no abre ninguna ventana
  if (process.platform === 'darwin') lanzar('open', [sh])
  else if (existeComando('x-terminal-emulator')) lanzar('x-terminal-emulator', ['-e', 'bash', sh])
  else throw mal('No encontré una terminal para abrir desde aquí; copia el prompt y pégalo en tu agente.')
  return ok
}
