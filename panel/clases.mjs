// Pestaña «Clases»: las clases en video en orden, con un solo reproductor y capítulos que llevan al minuto de cada paso.
// Las clases no calzan uno a uno con los pasos (una clase puede cubrir tres), por eso viven aparte y cada paso solo enlaza aquí.
import { PASOS } from './pasos.mjs'
import { h, pill } from './util.mjs'

// loom = id del video; sin loom = clase por grabar. capitulos: [segundo, id del paso].
export const CLASES = [
  { n: 0, titulo: 'Dónde está todo: el repositorio y las clases', loom: 'd07635f50e824dc7a4cb06ecd896609f', capitulos: [] },
  { n: 1, titulo: 'Qué es el Motor de Clientes', loom: '55a7707ea0024024bb56c9e2e4025692', capitulos: [[0, 'inicio']] },
  { n: 2, titulo: 'Cómo controlar Meta Ads con IA', loom: '04fd7d41af4042f0a658ddbfb746d0ef', capitulos: [[0, 'inicio']] },
  { n: 3, titulo: 'Implementación: embudo, conexión con Meta y tu negocio', loom: '545738fa108645dfaec96b54ba110ca9', capitulos: [[740, 'embudo'], [1420, 'conectar'], [2420, 'negocio']] },
  { n: 4, titulo: 'Tu oferta, la teoría y conectar Meta con tus ventas', loom: '702c3296ad7741ecac83e83554bfc1e1', capitulos: [[0, 'negocio'], [270, 'teoria'], [890, 'medicion']] },
  { n: 5, titulo: 'Cómo crear 3 a 5 anuncios ganadores', loom: 'a5e1c06c89334e61904300bd928e7172', capitulos: [[0, 'anuncios']] },
  { n: 6, titulo: 'Tu campaña, en pausa', loom: 'eb5599d1fcbe4413bf5a1913d0546687', capitulos: [[0, 'campana']] },
  { n: 7, titulo: 'Conecta tu formulario de Meta y recibe tus leads', loom: 'b38201455f6643c6936ccec220163d77', capitulos: [[0, 'leads']] },
  { n: 8, titulo: 'Revisión semanal y cierre', loom: null, capitulos: [[0, 'semana']] },
]

const reloj = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const nombrePaso = (id) => { const i = PASOS.findIndex((p) => p.id === id); return `Paso ${i + 1} · ${PASOS[i].titulo}` }
let elegido = { loom: CLASES[0].loom, t: 0 }

// Dónde se explica un paso en video (el primer capítulo que lo nombra), para el enlace chico del paso.
export function claseDelPaso(id) {
  for (const c of CLASES) for (const [t, p] of c.capitulos) if (p === id) return { clase: c, t }
  return null
}
export function elegirClase(loom, t) { elegido = { loom, t } }

export function vistaClases() {
  const marco = h('div', { class: 'marco-video' })
  const pie = h('p', { class: 'nota' })
  const lista = h('ol', { class: 'lista-clases' })
  const reproducir = (c, t) => {
    elegido = { loom: c.loom, t }
    marco.replaceChildren(h('iframe', { src: `https://www.loom.com/embed/${c.loom}${t ? `?t=${t}` : ''}`, title: `Clase ${c.n} · ${c.titulo}`, allow: 'fullscreen', allowfullscreen: 'true' }))
    pie.replaceChildren(h('strong', null, `Clase ${c.n} · ${c.titulo}`), t ? ` · desde el minuto ${reloj(t)}` : '', ' · ',
      h('a', { href: `https://www.loom.com/share/${c.loom}${t ? `?t=${t}` : ''}`, target: '_blank', rel: 'noopener' }, 'Abrir en Loom'))
    lista.querySelectorAll('[aria-current]').forEach((x) => x.removeAttribute('aria-current'))
    lista.querySelector(`[data-loom="${c.loom}"]`)?.setAttribute('aria-current', 'true')
  }
  lista.replaceChildren(...CLASES.map((c) => h('li', { class: `clase${c.loom ? '' : ' pendiente'}`, 'data-loom': c.loom || '' },
    h('div', { class: 'clase-cab' },
      c.loom ? h('button', { type: 'button', class: 'enlace-clase', onclick: () => reproducir(c, 0) }, `Clase ${c.n} · ${c.titulo}`)
        : h('span', null, `Clase ${c.n} · ${c.titulo}`, ' ', pill('Muy pronto', 'alerta'))),
    h('ul', { class: 'capitulos' }, c.capitulos.map(([t, p]) => h('li', null,
      c.loom ? h('button', { type: 'button', class: 'btn enlace', onclick: () => { reproducir(c, t); marco.scrollIntoView({ block: 'nearest' }) } }, `${reloj(t)} · ${nombrePaso(p)}`)
        : nombrePaso(p)))))))
  queueMicrotask(() => reproducir(CLASES.find((c) => c.loom === elegido.loom) || CLASES[0], elegido.t))
  return h('div', { class: 'apilado vista-clases' },
    h('div', { class: 'cabecera-paso' }, h('h1', null, 'Clases en video'),
      h('p', { class: 'resumen' }, 'Mira la clase y después haz el paso en la pestaña Implementación. Cada capítulo te lleva al minuto donde empieza ese paso.')),
    h('div', { class: 'layout-clases' }, h('div', null, marco, pie), lista))
}
