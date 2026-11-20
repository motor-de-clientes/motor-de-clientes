// Pestaña Configuración: integraciones con su estado, criterios de puntaje de llamadas y modo en vivo.
import { h, pill, api, detalle } from './util.mjs'
import { S, q } from './estado.mjs'
import { wCredenciales, wModo, wProbar, CAMPOS_EVENTOS, CAMPOS_LECTURA } from './widgets.mjs'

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

export function vistaConfig() {
  const e = S.estado.env, c = S.estado.conteos
  const eventos = e.META_PIXEL_ID === 'configurado' && e.META_CAPI_TOKEN === 'configurado'
  const lectura = e.META_AD_ACCOUNT_ID === 'configurado' && (e.META_ADS_TOKEN === 'configurado' || e.META_CAPI_TOKEN === 'configurado')
  const estadoPill = (ok, si = 'conectado', no = 'sin conectar') => pill(ok ? si : no, ok ? 'ok' : 'alerta')
  const resumen = (titulo, p, detalleTxt) => h('div', { class: 'integracion' }, h('div', { class: 'integracion-t' }, titulo), p, h('div', { class: 'nota' }, detalleTxt))
  return h('div', { class: 'apilado' },
    S.ejemplo ? h('div', { class: 'resultado alerta' }, 'Estás viendo datos de ejemplo. Esta pantalla muestra tu configuración real, pero nada se guarda hasta que cambies a «Mis datos» arriba.') : null,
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
