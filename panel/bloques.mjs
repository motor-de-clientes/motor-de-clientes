// Bloques de los pasos que tienen algo más que texto: los tres embudos, la tabla comparativa, la recomendación,
// la elección del embudo y los botones «Abrir en Claude / Codex» de cada prompt.
import { PASOS } from './pasos.mjs'
import { h, pill, api, ESTATICO, MSG_DEMO } from './util.mjs'
import { S, hooks } from './estado.mjs'

const EMBUDOS = PASOS.find((p) => p.id === 'embudo').bloques.find((b) => b.tipo === 'embudos').items
export const embudoElegido = () => EMBUDOS.find((e) => e.id === S.progreso.embudo) || null

export function bloqueEmbudos(b) {
  return h('div', { class: 'embudos' }, b.items.map((e) => {
    const elegido = S.progreso.embudo === e.id
    return h('article', { class: `embudo-card${elegido ? ' elegido' : ''}`, 'aria-label': `Embudo ${e.id}: ${e.nombre}` },
      h('div', { class: 'embudo-cab' }, h('span', { class: 'embudo-letra', 'aria-hidden': 'true' }, e.id), h('h3', null, e.nombre), elegido ? pill('Tu elección', 'vivo') : null),
      h('ol', { class: 'flujo flujo-chico', 'aria-label': 'Camino del embudo' }, e.pasos.map((t) => h('li', null, h('span', { class: 'ficha' }, t)))),
      h('dl', { class: 'embudo-datos' },
        h('dt', null, 'Cuándo usarlo'), h('dd', null, e.cuando),
        h('dt', null, 'Qué recibe Meta'), h('dd', null, e.meta),
        h('dt', null, 'Ojo'), h('dd', null, e.ojo)))
  }))
}

export function bloqueTabla(b) {
  return h('section', { class: 'apilado' },
    b.titulo ? h('h2', { class: 'subt' }, b.titulo) : null,
    h('div', { class: 'tabla-wrap', tabindex: '0', role: 'region', 'aria-label': b.titulo || 'Tabla' }, h('table', { class: 'tabla-comparar' },
      h('thead', null, h('tr', null, b.columnas.map((c) => h('th', { scope: 'col' }, c)))),
      h('tbody', null, b.filas.map((f) => h('tr', null, f.map((celda, i) => (i === 0 ? h('th', { scope: 'row' }, celda) : h('td', null, celda)))))))))
}

export const bloqueRecomendacion = (b) => h('aside', { class: 'recomendacion' }, h('div', { class: 'rotulo-mono' }, 'Recomendación'), b.titulo ? h('h3', null, b.titulo) : null, h('p', null, b.texto))

// Tres botones A, B y C. El elegido queda marcado y se guarda en datos/progreso.json (también lo ve tu Claude).
export function accionElegirEmbudo() {
  const aviso = h('p', { class: 'nota', role: 'status' }, ESTATICO ? MSG_DEMO : '')
  const elegir = async (id) => {
    if (ESTATICO) return
    S.progreso.embudo = S.progreso.embudo === id ? undefined : id
    if (!S.progreso.embudo) delete S.progreso.embudo
    await hooks.guardarProgreso()
    hooks.paso(); hooks.refrescar()
  }
  return h('div', { class: 'card apilado elegir-embudo' },
    h('h3', null, 'Elige tu embudo'),
    h('p', { class: 'nota' }, 'Es la decisión de esta semana. Puedes cambiarla, pero no lo hagas antes de 3 semanas: cada cambio reinicia lo que aprendió Meta.'),
    h('div', { class: 'fila' }, EMBUDOS.map((e) => {
      const marcado = S.progreso.embudo === e.id
      return h('button', { type: 'button', class: `btn${marcado ? ' marcado' : ''}`, 'aria-pressed': String(marcado), disabled: ESTATICO, onclick: () => elegir(e.id) }, `${e.id} · ${e.nombre}`)
    })),
    S.progreso.embudo ? h('p', { class: 'texto-bloque' }, `Elegiste el embudo ${S.progreso.embudo}: ${embudoElegido().nombre}. Tu Claude lo sabe y lo usa en los pasos siguientes.`) : h('p', { class: 'nota' }, 'Todavía no elegiste.'),
    aviso)
}

// Franja de la pestaña Implementación: qué embudo elegiste (o cómo elegirlo).
export function franjaEmbudo(irAlPaso) {
  const e = embudoElegido()
  return h('div', { class: `franja-embudo${e ? ' hay' : ''}`, role: 'note' },
    e ? [h('span', { class: 'rotulo-mono' }, 'Tu embudo'), h('strong', null, `${e.id} · ${e.nombre}`), h('ol', { class: 'flujo flujo-chico', 'aria-label': 'Camino' }, e.pasos.map((t) => h('li', null, h('span', { class: 'ficha' }, t)))),
      h('button', { type: 'button', class: 'btn chico', onclick: () => irAlPaso('embudo') }, 'Cambiar')]
      : [h('span', { class: 'rotulo-mono' }, 'Tu embudo'), h('span', null, 'Todavía no elegiste el embudo de tu campaña.'), h('button', { type: 'button', class: 'btn chico', onclick: () => irAlPaso('embudo') }, 'Elegir ahora')])
}

// «Abrir en Claude» / «Abrir en Codex»: el panel solo manda el paso y el número de bloque; el texto lo busca el servidor.
export function botonesAgente(pasoId, indiceBloque, estado) {
  if (ESTATICO) return []
  const abrir = async (agente, boton) => {
    boton.disabled = true; estado.textContent = 'Abriendo la terminal…'; estado.className = 'nota'
    const j = await api('/api/abrir-agente', { agente, pasoId, indiceBloque })
    boton.disabled = false
    estado.textContent = j.ok ? j.mensaje : j.error
    estado.className = `nota ${j.ok ? 'ok-txt' : 'error-txt'}`
  }
  return ['claude', 'codex'].map((agente) => {
    const boton = h('button', { type: 'button', class: 'btn chico', onclick: () => abrir(agente, boton) }, agente === 'claude' ? 'Abrir en Claude' : 'Abrir en Codex')
    return boton
  })
}

// Paso 7: los guiones que tu Claude guarda en negocio/anuncios/guiones-para-grabar.md, en letra grande para leerlos al grabar.
export function accionGuiones() {
  const zona = h('div', { class: 'card guiones' }, h('p', { class: 'nota' }, 'Cargando tus guiones…'))
  api('/api/guiones').then((r) => {
    if (!r.ok || !r.texto) return zona.replaceChildren(h('h3', null, 'Tus guiones para grabar'), h('p', { class: 'nota' }, 'Todavía no hay guiones. Pídele a tu Claude que los guarde en negocio/anuncios/guiones-para-grabar.md: solo lo que dices, con Gancho, Problema, Prueba y Llamado.'))
    zona.replaceChildren(h('h3', null, 'Tus guiones para grabar'), ...guionesDe(r.texto))
  })
  return zona
}

function guionesDe(md) {
  const out = []
  let actual = null
  for (const linea of md.split('\n')) {
    const t = linea.trim()
    if (!t || t.startsWith('# ') || t.startsWith('>')) continue
    if (t.startsWith('## ')) { actual = h('section', { class: 'guion' }, h('h4', null, t.slice(3))); out.push(actual); continue }
    if (!actual) { actual = h('section', { class: 'guion' }); out.push(actual) }
    const etiqueta = t.match(/^\*\*(.+?)\*\*:?$/)
    actual.append(etiqueta ? h('div', { class: 'eti' }, etiqueta[1]) : h('p', null, t.replace(/\*\*/g, '')))
  }
  return out
}
