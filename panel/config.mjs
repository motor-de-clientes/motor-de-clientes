// Pestaña Configuración: integraciones con su estado, criterios de puntaje de llamadas y modo en vivo.
import { h, pill, api, detalle, fmtN } from './util.mjs'
import { S, q, hooks } from './estado.mjs'
import { wCredenciales, wModo, wProbar, CAMPOS_EVENTOS, CAMPOS_LECTURA } from './widgets.mjs'
import { ESTADO_CHEQUEO } from './vistas.mjs'
import { embudoElegido } from './bloques.mjs'

// Cuánto puedes pagar por un cliente calificado (cpl_max): lo usan «¿Puedo gastar más?» y el puntaje de salud.
let avisoMax = null
function wMaximo() {
  const entrada = h('input', { id: 'cpl-max', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'Por ejemplo 30', value: S.progreso.cpl_max ? String(S.progreso.cpl_max).replace('.', ',') : '', disabled: S.ejemplo })
  const msg = h('div', { role: 'status', 'aria-live': 'polite' }, avisoMax ? h('div', { class: `resultado ${avisoMax.tipo}` }, avisoMax.texto) : null)
  const guardar = async (e) => {
    e.preventDefault()
    const txt = entrada.value.trim().replace(',', '.')
    if (txt && !(Number(txt) > 0)) { msg.replaceChildren(h('div', { class: 'resultado error' }, 'Escribe un número mayor que 0, por ejemplo 30.')); return }
    if (txt) S.progreso.cpl_max = Number(txt); else delete S.progreso.cpl_max
    await hooks.guardarProgreso()
    avisoMax = { tipo: 'ok', texto: txt ? `Guardado: tu máximo es USD ${fmtN(Number(txt))} por calificado.` : 'Quitaste tu máximo.' }
    await hooks.recargar()
  }
  return h('form', { class: 'card form', novalidate: true, onsubmit: guardar },
    h('div', { class: 'campo' },
      h('label', { class: 'et', for: 'cpl-max' }, 'Cuánto puedes pagar por un cliente calificado', S.progreso.cpl_max ? pill('definido', 'ok') : pill('falta definir', 'alerta')),
      entrada,
      h('small', null, `En ${S.estado?.moneda || 'USD'}. Piensa cuánto te deja un cliente nuevo y cuántos calificados necesitas para cerrar uno. Con este número el panel te dice si conviene subir o bajar el presupuesto.`)),
    h('div', { class: 'fila' }, h('button', { type: 'submit', class: 'btn primario', disabled: S.ejemplo }, 'Guardar')),
    S.ejemplo ? h('p', { class: 'nota' }, 'Con datos de ejemplo se usa un máximo inventado de USD 30. Cambia a «Mis datos» para definir el tuyo.') : null, msg)
}

function wSalud(panel) {
  const s = panel?.salud
  if (!s) return h('p', { class: 'nota' }, 'Cargando…')
  const pos = (c) => (c.estado === 'sin_dato' ? '—' : `${c.puntos} / ${c.peso}`)
  return h('div', { class: 'card apilado' },
    s.puntaje == null ? h('p', { class: 'nota' }, 'Todavía no hay nada que evaluar.')
      : h('p', { class: 'texto-bloque' }, h('strong', null, `${s.puntaje} de 100`), ` · ${s.evaluados} de ${s.chequeos} chequeos evaluados (${s.pesoEvaluado} de 100 puntos posibles). Lo que no tiene dato no suma ni resta.`),
    h('div', { class: 'tabla-wrap', tabindex: '0', role: 'region', 'aria-label': 'Chequeos de salud' }, h('table', { class: 'tabla-salud' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Chequeo'), h('th', { scope: 'col', class: 'num' }, 'Peso'), h('th', { scope: 'col' }, 'Estado'), h('th', { scope: 'col', class: 'num' }, 'Puntos'), h('th', { scope: 'col' }, 'Por qué'))),
      h('tbody', null, s.checks.map((c) => h('tr', null,
        h('th', { scope: 'row' }, c.titulo), h('td', { class: 'num' }, String(c.peso)),
        h('td', { class: 'nowrap' }, pill(...ESTADO_CHEQUEO[c.estado])), h('td', { class: 'num nowrap' }, pos(c)),
        h('td', { class: 'celda-texto' }, c.detalle)))))),
    h('p', { class: 'nota' }, 'OK suma todos los puntos, Alerta suma la mitad (estás cerca del límite) y Falla no suma.'),
    panel.ejemplo ? h('p', { class: 'nota' }, 'Con datos de ejemplo, la medición, el embudo y tu máximo se toman de una situación inventada (embudo A, máximo USD 30), no de lo que guardaste tú.') : null)
}

function wEmbudoElegido() {
  const e = embudoElegido()
  return h('div', { class: 'card apilado' },
    e ? [h('div', { class: 'fila' }, h('strong', null, `Embudo ${e.id} · ${e.nombre}`), pill('elegido', 'ok')), h('ol', { class: 'flujo flujo-chico' }, e.pasos.map((t) => h('li', null, h('span', { class: 'ficha' }, t))))]
      : h('p', { class: 'nota' }, 'Todavía no elegiste tu embudo.'),
    h('div', { class: 'fila' }, h('button', { type: 'button', class: 'btn chico', onclick: async () => { await hooks.irPestana('impl'); hooks.irAlPaso?.('embudo') } }, e ? 'Cambiar en Implementación' : 'Elegirlo en Implementación')))
}

function wProbarLectura() {
  const out = h('div', { role: 'status', 'aria-live': 'polite' })
  const boton = h('button', { type: 'button', class: 'btn', onclick: async () => {
    boton.disabled = true; boton.textContent = 'Probando…'; out.replaceChildren()
    const j = await api('/api/probar-ads', {})
    boton.disabled = false; boton.textContent = 'Probar lectura'
    out.replaceChildren(j.ok
      ? h('div', { class: 'resultado ok' }, h('strong', null, `Conectado: tu cuenta se llama «${j.nombre || 'sin nombre'}»`), h('div', { class: 'pequeno' }, `Moneda: ${j.moneda || '—'}${j.activa ? '' : ' · la cuenta no figura como activa'}`))
      : h('div', { class: 'resultado error' }, h('strong', null, j.ayuda || 'No pude leer tu cuenta de Meta.'), h('div', { class: 'pequeno' }, detalle(j))))
  } }, 'Probar lectura')
  return h('div', { class: 'apilado' }, h('div', { class: 'fila' }, boton, h('span', { class: 'nota' }, 'Solo lee el nombre y la moneda de la cuenta.')), out)
}

function wCriterios() {
  const caja = h('div', { class: 'card apilado' })
  const area = h('textarea', { id: 'criterios', rows: '16', spellcheck: 'false', 'aria-describedby': 'criterios-ayuda' })
  const msg = h('div', { role: 'status', 'aria-live': 'polite' })
  const guardar = h('button', { type: 'button', class: 'btn primario', disabled: true, onclick: async () => {
    const j = await api('/api/criterios', { texto: area.value })
    msg.replaceChildren(h('div', { class: `resultado ${j.ok ? 'ok' : 'error'}` }, j.ok ? 'Guardado. Tu Claude usará estos criterios desde la próxima llamada.' : j.error))
  } }, 'Guardar criterios')
  caja.replaceChildren(
    h('div', null, h('h3', null, 'Cómo se puntúan tus llamadas'), h('p', { class: 'nota', id: 'criterios-ayuda' }, 'Tu Claude lee este texto (archivo datos/criterios-llamadas.md) para dar el score de 0 a 100 y los subscores. Cámbialo cuando cambie tu forma de calificar.')),
    h('label', { class: 'solo-lectores', for: 'criterios' }, 'Criterios de puntaje de llamadas'), area,
    h('div', { class: 'fila' }, guardar), msg)
  api(`/api/criterios${q()}`).then((j) => { if (j.ok) { area.value = j.texto; area.disabled = S.ejemplo; guardar.disabled = S.ejemplo } else msg.replaceChildren(h('div', { class: 'resultado error' }, j.error)) })
  return caja
}

export function vistaConfig(panel) {
  const e = S.estado.env, c = S.estado.conteos
  const eventos = e.META_PIXEL_ID === 'configurado' && e.META_CAPI_TOKEN === 'configurado'
  const lectura = e.META_AD_ACCOUNT_ID === 'configurado' && (e.META_ADS_TOKEN === 'configurado' || e.META_CAPI_TOKEN === 'configurado')
  const estadoPill = (ok, si = 'conectado', no = 'sin conectar') => pill(ok ? si : no, ok ? 'ok' : 'alerta')
  const resumen = (titulo, p, detalleTxt) => h('div', { class: 'integracion' }, h('div', { class: 'integracion-t' }, titulo), p, h('div', { class: 'nota' }, detalleTxt))
  return h('div', { class: 'apilado' },
    S.ejemplo ? h('div', { class: 'resultado alerta' }, 'Estás viendo datos de ejemplo. Esta pantalla muestra tu configuración real, pero nada se guarda hasta que cambies a «Mis datos» arriba.') : null,
    h('section', { class: 'apilado' }, h('h2', { class: 'subt' }, 'Salud de la cuenta'), wSalud(panel)),
    h('section', { class: 'apilado' }, h('h2', { class: 'subt' }, 'Tu embudo y tu máximo'), wEmbudoElegido(), wMaximo()),
    h('section', { class: 'card apilado' },
      h('h2', { class: 'subt' }, 'Integraciones'),
      h('p', { class: 'nota' }, 'El estado de cada conexión que alimenta tu panel. Se revisa cada vez que entras.'),
      h('div', { class: 'integraciones' },
        resumen('Meta · eventos (CAPI)', estadoPill(eventos), eventos ? 'Meta recibe tus calificados, agendas y ventas.' : 'Falta el ID del píxel o la llave.'),
        resumen('Meta · lectura de anuncios', estadoPill(lectura), lectura ? 'El panel lee gasto, CPM y frecuencia.' : 'Sin esto no hay gasto, CPM ni ROAS.'),
        resumen('Planilla de leads', pill(c.leads > 0 ? `${c.leads} ${c.leads === 1 ? 'lead' : 'leads'}` : 'vacía', c.leads > 0 ? 'ok' : 'alerta'), 'datos/leads.csv'),
        resumen('Llamadas', pill(c.llamadas > 0 ? `${c.llamadas} ${c.llamadas === 1 ? 'llamada' : 'llamadas'}` : 'sin llamadas', c.llamadas > 0 ? 'ok' : 'alerta'), 'datos/llamadas/'))),
    h('section', { class: 'apilado' },
      h('h2', { class: 'subt' }, 'Meta · eventos (CAPI)'),
      h('p', { class: 'nota' }, 'Para que Meta aprenda de tus calificados, agendas y ventas. El evento de prueba se manda desde Implementación, paso «Conecta Meta con tus ventas».'),
      wCredenciales(CAMPOS_EVENTOS, { aviso: false }), wProbar()),
    h('section', { class: 'apilado' },
      h('h2', { class: 'subt' }, 'Meta · lectura de anuncios'),
      h('p', { class: 'nota' }, 'Para ver gasto, impresiones, CPM y frecuencia por anuncio junto a tus ventas. Solo lectura: el panel nunca cambia nada en tu cuenta.'),
      wCredenciales(CAMPOS_LECTURA, { aviso: false }), h('div', { class: 'card' }, wProbarLectura())),
    h('section', { class: 'apilado' }, h('h2', { class: 'subt' }, 'Criterios de puntaje de llamadas'), wCriterios()),
    h('section', { class: 'apilado' }, h('h2', { class: 'subt' }, 'Modo de envío a Meta'), wModo({ aviso: false })))
}
