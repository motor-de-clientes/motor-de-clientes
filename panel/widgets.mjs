// Pantallas con lógica (las «acciones» de los pasos y la Configuración): conectar Meta, probar, leads, resumen.
import { h, pill, api, detalle } from './util.mjs'
import { S, ORDEN, ETIQUETA, hooks, q } from './estado.mjs'

const refrescar = () => hooks.refrescar()
export const avisoEjemplo = () => h('p', { class: 'nota' }, 'Estás viendo datos de ejemplo: aquí no se guarda nada. Cambia a «Mis datos» arriba para trabajar con los tuyos.')

// ----- Negocio, probar conexión, evento de prueba -----
export function wNegocio() {
  const caja = h('div', { class: 'card apilado' })
  const tipo = (c) => (c.total && c.llenos === c.total ? 'ok' : 'alerta')
  const pintar = () => {
    const n = S.estado.negocio
    const listo = n.perfil.total && n.oferta.total && n.perfil.llenos === n.perfil.total && n.oferta.llenos === n.oferta.total
    caja.replaceChildren(
      h('div', { class: 'fila' },
        pill(`Perfil ${n.perfil.llenos} de ${n.perfil.total} campos`, tipo(n.perfil)),
        pill(`Oferta ${n.oferta.llenos} de ${n.oferta.total} campos`, tipo(n.oferta))),
      h('p', { class: 'nota', role: 'status' }, listo ? 'Los dos archivos están completos. Puedes seguir.' : 'Tu Claude los llena contigo en la entrevista de abajo. Esta cuenta se actualiza sola mientras él trabaja.'))
  }
  S.vivos.push(pintar); pintar()
  return caja
}

export function wProbar() {
  const out = h('div', { role: 'status', 'aria-live': 'polite' })
  const boton = h('button', { type: 'button', class: 'btn', onclick: async () => {
    boton.disabled = true; boton.textContent = 'Probando…'; out.replaceChildren()
    const j = await api('/api/probar', {})
    boton.disabled = false; boton.textContent = 'Probar conexión'
    if (j.ok && j.soloEnvio) {
      out.replaceChildren(h('div', { class: 'resultado ok' }, h('strong', null, 'Tu llave es válida y puede mandar eventos'),
        h('div', { class: 'pequeno' }, 'Es una llave solo para enviar: no deja leer el nombre del píxel, y es lo normal. La prueba de verdad es la de abajo.')))
      return
    }
    if (j.ok) {
      const cuando = j.ultimoEvento ? new Date(j.ultimoEvento).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' }) : null
      out.replaceChildren(h('div', { class: 'resultado ok' }, h('strong', null, `Conectado: tu píxel se llama «${j.nombre || 'sin nombre'}»`),
        h('div', { class: 'pequeno' }, cuando ? `Último evento recibido: ${cuando}` : 'Todavía no ha recibido ningún evento. Es normal si recién lo creaste.')))
    } else {
      out.replaceChildren(h('div', { class: 'resultado error' }, h('strong', null, j.ayuda || 'No pude conectar con Meta.'), h('div', { class: 'pequeno' }, detalle(j))))
    }
  } }, 'Probar conexión')
  return h('div', { class: 'card apilado' }, h('div', { class: 'fila' }, boton, h('span', { class: 'nota' }, 'Solo lee el nombre de tu píxel. No manda nada.')), out)
}

export function wEventoPrueba() {
  const out = h('div', { role: 'status', 'aria-live': 'polite' })
  const aviso = h('p', { class: 'nota' })
  const correo = h('input', { id: 'correo-prueba', type: 'email', placeholder: 'prueba@ejemplo.com', autocomplete: 'off' })
  const boton = h('button', { type: 'button', class: 'btn primario', onclick: async () => {
    boton.disabled = true; boton.textContent = 'Mandando…'; out.replaceChildren()
    const j = await api('/api/evento-prueba', { email: correo.value.trim() || undefined })
    boton.disabled = false; boton.textContent = 'Mandar evento de prueba'
    if (j.ok) {
      const msgs = (j.messages || []).map((m) => h('div', { class: 'pequeno' }, typeof m === 'string' ? m : JSON.stringify(m)))
      out.replaceChildren(h('div', { class: `resultado ${j.events_received > 0 ? 'ok' : 'alerta'}` },
        h('strong', null, j.events_received > 0 ? `Meta recibió ${j.events_received} ${j.events_received === 1 ? 'evento' : 'eventos'}` : 'Meta respondió, pero no recibió ningún evento'),
        h('div', { class: 'pequeno' }, 'Míralo en el Administrador de eventos → Probar eventos. Debe aparecer en menos de un minuto.'), msgs))
    } else out.replaceChildren(h('div', { class: 'resultado error' }, h('strong', null, j.ayuda || 'No se pudo mandar el evento'), h('div', { class: 'pequeno' }, detalle(j))))
  } }, 'Mandar evento de prueba')
  const pintar = () => { const falta = S.estado.env.META_TEST_EVENT_CODE !== 'configurado'; aviso.textContent = falta ? 'Antes guarda el código de prueba (TEST…) en el paso de arriba.' : 'Este evento va siempre a «Probar eventos», aunque estés en simulación. No cuenta como un lead real.';  }
  S.vivos.push(pintar); pintar()
  return h('div', { class: 'card apilado' },
    h('div', { class: 'campo', style: 'max-width:560px' }, h('label', { class: 'et', for: 'correo-prueba' }, 'Correo de prueba (opcional)'), correo),
    h('div', { class: 'fila' }, boton), aviso, out)
}


// ----- Credenciales (sirve para cualquier grupo de campos del .env) -----
export const CAMPOS_EVENTOS = [
  { k: 'META_PIXEL_ID', etiqueta: 'ID del píxel', tipo: 'text', ayuda: 'Solo números. Administrador de eventos → tu conjunto de datos → Configuración.', ph: 'Por ejemplo 123456789012345', modo: 'numeric' },
  { k: 'META_CAPI_TOKEN', etiqueta: 'Llave (token)', tipo: 'password', ayuda: 'En esa misma pantalla: API de conversiones → «Generar token de acceso».', ph: 'Pega aquí tu llave' },
  { k: 'META_TEST_EVENT_CODE', etiqueta: 'Código de prueba', tipo: 'text', ayuda: 'Administrador de eventos → Probar eventos. Empieza con TEST.', ph: 'TEST12345', quitable: 'Quitar (para pasar a eventos reales)' },
]
export const CAMPOS_LECTURA = [
  { k: 'META_AD_ACCOUNT_ID', etiqueta: 'ID de la cuenta publicitaria', tipo: 'text', ayuda: 'Solo números, sin «act_». Lo ves en el Administrador de anuncios, arriba a la izquierda.', ph: 'Por ejemplo 1234567890', modo: 'numeric' },
  { k: 'META_ADS_TOKEN', etiqueta: 'Llave de lectura (opcional)', tipo: 'password', ayuda: 'Necesita el permiso ads_read; puede ser la misma llave del usuario del sistema. Si la dejas vacía se usa la llave de eventos.', ph: 'Pega aquí tu llave', quitable: 'Quitar' },
]

export const CAMPOS_FORMULARIO = [
  { k: 'META_FORM_ID', etiqueta: 'ID del formulario', tipo: 'text', ayuda: 'Meta Business Suite → Todas las herramientas → Formularios instantáneos: el número de la columna ID.', ph: 'Por ejemplo 1234567890123456', modo: 'numeric' },
  { k: 'META_PAGE_TOKEN', etiqueta: 'Llave de leads', tipo: 'password', ayuda: 'La llave del usuario del sistema, con control total de tu página y los permisos leads_retrieval y pages_manage_ads (más pages_show_list, pages_read_engagement, pages_manage_metadata y ads_management). Distinta de la llave de eventos.', ph: 'Pega aquí tu llave' },
]

export function wCredenciales(campos = CAMPOS_EVENTOS, { aviso = true } = {}) {
  const refs = {}
  const msg = h('div', { role: 'status', 'aria-live': 'polite' })
  const guardarBtn = h('button', { type: 'submit', class: 'btn primario' }, 'Guardar')
  const form = h('form', { class: 'form', novalidate: true, onsubmit: guardar },
    campos.map((c) => {
      refs[c.k] = {
        pill: h('span'), quitar: c.quitable ? h('button', { type: 'button', class: 'btn enlace', onclick: () => enviar({ [c.k]: null }) }, c.quitable) : null,
        input: h('input', { id: `cred-${c.k}`, type: c.tipo, name: c.k, autocomplete: c.tipo === 'password' ? 'new-password' : 'off', spellcheck: 'false', inputmode: c.modo, placeholder: c.ph }),
      }
      return h('div', { class: 'campo' }, h('label', { class: 'et', for: `cred-${c.k}` }, c.etiqueta, refs[c.k].pill, refs[c.k].quitar), refs[c.k].input, h('small', null, c.ayuda))
    }),
    h('div', { class: 'fila' }, guardarBtn),
    h('p', { class: 'nota' }, 'Se guarda solo en tu computador, en el archivo .env. Nunca se sube a GitHub ni se muestra de vuelta.'),
    S.ejemplo && aviso ? avisoEjemplo() : null, msg)
  const pintar = () => {
    const e = S.estado.env
    for (const c of campos) {
      const ok = e[c.k] === 'configurado'
      const p = refs[c.k].pill; p.className = `pill ${ok ? 'ok' : (c.opcional || c.k === 'META_ADS_TOKEN' ? '' : 'alerta')}`.trim(); p.textContent = ok ? 'configurado' : (c.k === 'META_ADS_TOKEN' ? 'usa la de eventos' : 'falta')
      refs[c.k].input.placeholder = ok ? 'Ya está guardado. Escribe solo para cambiarlo' : c.ph
      refs[c.k].input.disabled = S.ejemplo
      if (refs[c.k].quitar) refs[c.k].quitar.hidden = !ok || S.ejemplo
    }
    guardarBtn.disabled = S.ejemplo
  }
  const mostrar = (texto, tipo) => msg.replaceChildren(texto ? h('div', { class: `resultado ${tipo}` }, texto) : '')
  async function enviar(cuerpo) {
    if (S.ejemplo) return mostrar('Estás viendo datos de ejemplo: no se guarda nada.', 'alerta')
    const j = await api('/api/credenciales', cuerpo)
    if (j.ok) { S.estado.env = j.env; for (const c of campos) refs[c.k].input.value = ''; mostrar('Guardado en tu computador.', 'ok'); refrescar() } else mostrar(j.error, 'error')
  }
  async function guardar(e) {
    e.preventDefault()
    const cuerpo = {}
    for (const c of campos) { const v = refs[c.k].input.value.trim(); if (v) cuerpo[c.k] = v }
    if (!Object.keys(cuerpo).length) return mostrar('Escribe al menos un dato para guardar.', 'alerta')
    await enviar(cuerpo)
  }
  S.vivos.push(pintar); pintar()
  return h('div', { class: 'card' }, form)
}

// ----- Modo en vivo / simulación -----
export function wModo({ aviso = true } = {}) {
  const caja = h('div', { class: 'card apilado' })
  const pintar = () => {
    const vivo = S.estado.env.CAPI_LIVE, conPrueba = S.estado.env.META_TEST_EVENT_CODE === 'configurado'
    caja.replaceChildren(
      h('div', { class: 'interruptor' },
        h('div', null, h('h3', { id: 'tit-modo' }, 'Modo en vivo'),
          h('p', { class: 'nota' }, vivo ? (conPrueba ? 'Encendido con código de prueba: los avisos llegan a «Probar eventos» y todavía no cuentan para tus campañas.' : 'Encendido: cada etapa que muevas se avisa de verdad a Meta.') : 'Apagado: simulación. El panel te muestra lo que mandaría y no manda nada.')),
        h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(vivo), 'aria-labelledby': 'tit-modo', disabled: S.ejemplo, onclick: alternar })),
      !vivo ? h('p', { class: 'nota' }, 'Ojo: en simulación la etapa del lead sí cambia en tu planilla (para que practiques), pero Meta no recibe nada. Practica con leads de ejemplo.') : null,
      S.ejemplo && aviso ? avisoEjemplo() : null,
      S.confirmandoVivo ? h('div', { class: 'resultado alerta', role: 'alertdialog', 'aria-label': 'Confirmar modo en vivo' },
        h('strong', null, '¿Activar el modo en vivo?'),
        h('div', { class: 'pequeno' }, 'Desde ahora, cada vez que muevas un lead de etapa se le avisa de verdad a Meta. Un aviso no se puede deshacer ni repetir.'),
        h('div', { class: 'fila', style: 'margin-top:12px' },
          h('button', { type: 'button', class: 'btn primario', onclick: confirmarVivo }, 'Sí, activar en vivo'),
          h('button', { type: 'button', class: 'btn', onclick: () => { S.confirmandoVivo = false; pintar() } }, 'Cancelar'))) : null,
      S.errorModo ? h('div', { class: 'resultado error' }, S.errorModo) : null)
  }
  async function alternar() {
    S.errorModo = null
    if (S.estado.env.CAPI_LIVE) { const j = await api('/api/modo', { vivo: false }); if (j.ok) { S.estado.env = j.env; refrescar() } else S.errorModo = j.error; pintar() }
    else { S.confirmandoVivo = !S.confirmandoVivo; pintar() }
  }
  async function confirmarVivo() {
    const j = await api('/api/modo', { vivo: true })
    S.confirmandoVivo = false
    if (j.ok) { S.estado.env = j.env; S.errorModo = null; refrescar() } else { S.errorModo = j.error; pintar() }
  }
  S.vivos.push(pintar); pintar()
  return caja
}

// ----- Resultado de mover un lead (lo usan Leads y Hoy) -----
export function avisoEtapa(a, cerrar) {
  const j = a.j, x = cerrar ? h('button', { type: 'button', class: 'btn enlace', onclick: cerrar }, 'Cerrar') : null
  if (!j.ok) return h('div', { class: 'resultado error' }, h('strong', null, 'No se pudo mover'), h('div', { class: 'pequeno' }, j.error), x)
  if (j.etapa === 'descartado') return h('div', { class: 'resultado' }, h('strong', null, `${a.nombre}: descartado`), h('div', { class: 'pequeno' }, 'A Meta no se le avisa nada. Queda anotado en tu planilla.'), x)
  if (j.no_show === 'sí') return h('div', { class: 'resultado' }, h('strong', null, `${a.nombre}: no asistió`), h('div', { class: 'pequeno' }, 'Queda anotado y sigue agendado. A Meta no se le avisa nada.'), x)
  if (j.modo === 'simulacion') return h('div', { class: 'resultado alerta' }, h('strong', null, `Simulación: esto se mandaría a Meta (${a.nombre} → ${ETIQUETA[j.etapa]})`),
    h('div', { class: 'pequeno' }, 'No se mandó nada. Para avisar de verdad, enciende el modo en vivo en Configuración.'),
    h('details', null, h('summary', null, 'Ver lo que se mandaría'), h('pre', null, JSON.stringify(j.se_mandaria, null, 2))), x)
  return h('div', { class: 'resultado ok' }, h('strong', null, `Enviado a Meta (${a.nombre} → ${ETIQUETA[j.etapa]})`),
    h('div', { class: 'pequeno' }, String(j.modo).startsWith('prueba') ? 'Va a la pestaña «Probar eventos» porque tienes un código de prueba guardado.' : 'Meta ya lo tiene.'),
    h('details', null, h('summary', null, 'Ver la respuesta de Meta'), h('pre', null, JSON.stringify(j.respuesta, null, 2))), x)
}
export const llamarEtapa = (clave, etapa, extra = {}) => api('/api/etapa', { lead: clave, etapa, ...extra })

// ----- Leads -----
export async function cargarLeads() { const j = await api(`/api/leads${q()}`); if (j.ok) S.leads = j.leads; return j }
export async function recargarTodo() { const [e] = await Promise.all([api(`/api/estado${q()}`), cargarLeads()]); if (e.progreso) { S.estado = e } }

function wLeads() {
  const zonaModo = wModo()
  const zonaSubida = h('div', { class: 'card apilado' })
  const msgTraer = h('div', { role: 'status', 'aria-live': 'polite' })
  const botonTraer = h('button', { type: 'button', class: 'btn primario', onclick: () => traer() }, 'Traer leads nuevos de Meta')
  const zonaTraer = h('div', { class: 'apilado' },
    h('h3', null, 'Conecta tu formulario'),
    h('p', { class: 'nota' }, 'Con esto el panel lee los leads directo de tu formulario: tocas el botón (o abres este paso) y llegan los nuevos, sin descargar nada.'),
    wCredenciales(CAMPOS_FORMULARIO, { aviso: false }),
    h('div', { class: 'fila' }, botonTraer), msgTraer)
  const listoTraer = () => S.estado.env.META_FORM_ID === 'configurado' && S.estado.env.META_PAGE_TOKEN === 'configurado'
  async function traer(silencioso = false) {
    if (S.ejemplo) return msgTraer.replaceChildren(avisoEjemplo())
    if (!listoTraer()) return silencioso ? null : msgTraer.replaceChildren(h('div', { class: 'resultado alerta' }, 'Primero guarda el ID del formulario y la llave de leads.'))
    botonTraer.disabled = true; msgTraer.replaceChildren(h('div', { class: 'resultado' }, 'Buscando leads nuevos en Meta…'))
    const j = await api('/api/traer', {})
    botonTraer.disabled = false
    if (j.ok) {
      msgTraer.replaceChildren(h('div', { class: `resultado ${j.agregados ? 'ok' : ''}`.trim() }, j.agregados ? `Llegaron ${j.agregados} ${j.agregados === 1 ? 'lead nuevo' : 'leads nuevos'}. Ahora tienes ${j.total} en tu planilla.` : `No hay leads nuevos. Tienes ${j.total} en tu planilla.`))
      if (j.agregados) { await recargarTodo(); refrescar(); pintarTabla() }
    } else msgTraer.replaceChildren(h('div', { class: 'resultado error' }, h('strong', null, j.ayuda || 'No se pudieron traer los leads'), h('div', { class: 'pequeno' }, detalle(j))))
  }
  const zonaAviso = h('div', { role: 'status', 'aria-live': 'polite' })
  const zonaTabla = h('div', { class: 'card apilado' })

  const pintarSubida = () => {
    const entrada = h('input', { type: 'file', accept: '.csv,.txt,text/csv', disabled: S.ejemplo, onchange: (e) => subir(e.target.files[0]) })
    const area = h('label', { class: 'subir' }, h('strong', null, 'Sube la descarga de Meta'), h('span', { class: 'nota' }, 'Arrastra el archivo aquí o toca para elegirlo (.csv)'), entrada)
    if (!S.ejemplo) {
      area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('sobre') })
      area.addEventListener('dragleave', () => area.classList.remove('sobre'))
      area.addEventListener('drop', (e) => { e.preventDefault(); area.classList.remove('sobre'); subir(e.dataTransfer.files[0]) })
    }
    zonaSubida.replaceChildren(area, S.ejemplo ? avisoEjemplo() : null, S.msgSubida ? h('div', { class: `resultado ${S.msgSubida.tipo}`, role: 'status' }, S.msgSubida.texto) : null)
  }
  async function subir(archivo) {
    if (!archivo || S.ejemplo) return
    if (archivo.size > 3.5 * 1024 * 1024) { S.msgSubida = { tipo: 'error', texto: 'El archivo es muy grande (máximo 3,5 MB). Descarga menos días de leads.' }; return pintarSubida() }
    S.msgSubida = { tipo: '', texto: `Leyendo ${archivo.name}…` }; pintarSubida()
    const bytes = new Uint8Array(await archivo.arrayBuffer())
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    const j = await api('/api/importar', { nombreArchivo: archivo.name, base64: btoa(bin) })
    if (j.ok) {
      S.msgSubida = j.agregados ? { tipo: 'ok', texto: `Se agregaron ${j.agregados} ${j.agregados === 1 ? 'lead nuevo' : 'leads nuevos'}${j.repetidos ? ` (${j.repetidos} ya estaban)` : ''}. Ahora tienes ${j.total} en tu planilla.` }
        : { tipo: 'alerta', texto: `No se agregó nada: los ${j.leidos} leads de ese archivo ya estaban en tu planilla.` }
      await recargarTodo(); refrescar()
    } else S.msgSubida = { tipo: 'error', texto: j.error }
    pintarSubida(); pintarTabla()
  }

  const pintarAviso = () => zonaAviso.replaceChildren(S.aviso ? avisoEtapa(S.aviso, () => { S.aviso = null; pintarAviso() }) : null)

  async function mover(l, etapa, extra = {}) {
    S.ocupado = true; pintarTabla()
    const j = await llamarEtapa(l.clave, etapa, extra)
    S.ocupado = false; if (j.ok) S.editando = null
    S.aviso = { nombre: l.nombre || l.clave, j }
    await recargarTodo(); refrescar(); pintarAviso(); pintarTabla()
  }

  // Meta exporta las opciones con guiones bajos («sí,_soy_graduado_»): se muestran como texto normal.
  const texto = (t) => { const s = t.replace(/_+/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,?:])/g, '$1').trim(); const i = s.startsWith('¿') ? 1 : 0; return s.slice(0, i) + s.charAt(i).toUpperCase() + s.slice(i + 1) }
  const respuesta = (r) => {
    const corte = r.lastIndexOf(': ')
    if (corte < 0) return h('div', null, texto(r))
    return h('div', null, h('span', null, texto(r.slice(0, corte).replace(/:+$/, ''))), ' ', h('strong', { class: 'valor' }, texto(r.slice(corte + 2))))
  }

  const pintarTabla = () => {
    const leads = S.leads
    if (!leads) return zonaTabla.replaceChildren(h('p', { class: 'nota' }, 'Cargando tus leads…'))
    if (!leads.length) return zonaTabla.replaceChildren(h('h3', null, 'Tus leads'), h('p', { class: 'nota' }, 'Todavía no hay leads. Sube la descarga de Meta aquí arriba, o dile a tu Claude que los importe.'))
    const tope = 300, visibles = leads.slice(0, tope)
    const filas = []
    for (const l of visibles) {
      filas.push(h('tr', null,
        h('td', { 'data-label': 'Lead' }, h('strong', null, l.nombre || '(sin nombre)'), [l.email, l.telefono].filter(Boolean).map((c) => h('div', { class: 'contacto' }, c))),
        h('td', { 'data-label': 'Anuncio' }, l.anuncio || '—'),
        h('td', { 'data-label': 'Respuestas' }, h('div', { class: 'resp' }, (l.respuestas ? l.respuestas.split(' | ') : ['—']).map(respuesta))),
        h('td', { 'data-label': 'Etapa' }, pill(ETIQUETA[l.etapa] || l.etapa, l.etapa === 'venta' ? 'ok' : l.etapa === 'descartado' ? 'baja' : ['calificado', 'agendado'].includes(l.etapa) ? 'vivo' : ''),
          l.noShow ? h('div', null, pill('No asistió', 'alerta')) : null,
          l.cita ? h('div', { class: 'contacto' }, `Cita ${l.cita}`) : null,
          l.etapa === 'venta' && l.valor ? h('div', { class: 'contacto' }, `${S.estado.moneda} ${Number(l.valor).toLocaleString('es-CL')}`) : null, l.nota ? h('div', { class: 'contacto' }, l.nota) : null),
        h('td', { 'data-label': 'Mover a' }, botones(l))))
      if (S.editando?.clave === l.clave) filas.push(editor(l))
    }
    zonaTabla.replaceChildren(
      h('h3', null, `Tus leads (${leads.length})`),
      h('div', { class: 'tabla-wrap' }, h('table', { class: 'tabla-leads' },
        h('thead', null, h('tr', null, ['Lead', 'Anuncio', 'Respuestas', 'Etapa', 'Mover a'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', null, filas))),
      leads.length > tope ? h('p', { class: 'nota' }, `Mostrando los ${tope} más recientes de ${leads.length}.`) : null)
    if (S.editando?.enfocar) { S.editando.enfocar = false; zonaTabla.querySelector('.editor input')?.focus() }
  }
  const abrir = (l, tipo) => { S.editando = { clave: l.clave, tipo, enfocar: true }; pintarTabla() }
  const botones = (l) => {
    const i = ORDEN.indexOf(l.etapa)
    if (l.etapa === 'descartado' || l.etapa === 'venta' || i < 0) return h('span', { class: 'nota' }, '—')
    const b = (texto, fn) => h('button', { type: 'button', class: 'btn chico', disabled: S.ocupado || S.ejemplo, onclick: fn }, texto)
    return h('div', { class: 'acciones' },
      i < 1 ? b('Calificó', () => mover(l, 'calificado')) : null,
      i < 2 ? b('Agendó', () => abrir(l, 'agendado')) : null,
      b('Vendió', () => abrir(l, 'venta')),
      l.etapa === 'agendado' && !l.noShow ? b('No asistió', () => mover(l, 'no_show')) : null,
      b('Descartar', () => abrir(l, 'descartado')))
  }
  const editor = (l) => {
    const tipo = S.editando.tipo
    const cfg = {
      venta: { et: `Monto de la venta de ${l.nombre || l.clave} (${S.estado.moneda})`, ok: 'Confirmar venta', attrs: { type: 'number', min: '0', step: 'any', inputmode: 'decimal', placeholder: 'Por ejemplo 1500' }, ir: (v) => mover(l, 'venta', { monto: v }) },
      agendado: { et: 'Fecha y hora de la cita (opcional)', ok: 'Confirmar agenda', attrs: { type: 'datetime-local' }, ir: (v) => mover(l, 'agendado', v ? { cita: v } : {}) },
      descartado: { et: 'Motivo (opcional)', ok: 'Confirmar descarte', attrs: { type: 'text', maxlength: '200', placeholder: 'Por ejemplo: sin presupuesto' }, ir: (v) => mover(l, 'descartado', { nota: v.trim() }) },
    }[tipo]
    const entrada = h('input', { id: 'editor-entrada', ...cfg.attrs, value: S.editando.valor || '' })
    entrada.addEventListener('input', () => { S.editando.valor = entrada.value })
    entrada.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); cfg.ir(entrada.value) } if (e.key === 'Escape') { S.editando = null; pintarTabla() } })
    return h('tr', { class: 'editor' }, h('td', { colspan: '5' }, h('div', { class: 'form' },
      h('div', { class: 'campo' }, h('label', { class: 'et', for: 'editor-entrada' }, cfg.et), entrada),
      h('div', { class: 'fila' },
        h('button', { type: 'button', class: 'btn primario', disabled: S.ocupado, onclick: () => cfg.ir(entrada.value) }, cfg.ok),
        h('button', { type: 'button', class: 'btn', onclick: () => { S.editando = null; pintarTabla() } }, 'Cancelar')))))
  }

  S.vivos.push(() => { if (!S.editando) pintarTabla(); pintarSubida() })
  pintarSubida(); pintarAviso(); pintarTabla()
  traer(true)
  cargarLeads().then(pintarTabla)
  return h('div', { class: 'apilado' }, zonaModo, zonaTraer, h('p', { class: 'nota' }, 'O, si prefieres, sube la descarga de Meta a mano:'), zonaSubida, zonaAviso, zonaTabla)
}

function wResumen() {
  const caja = h('div', { class: 'card apilado' })
  const pintar = () => {
    const r = S.estado.leads, moneda = S.estado.moneda
    const filas = Object.entries(r.por_anuncio)
    if (!filas.length) return caja.replaceChildren(h('p', { class: 'nota' }, 'Todavía no hay leads. Súbelos en el paso «Tus leads» y aquí verás qué anuncio trae calificados y ventas.'))
    const suma = (k) => filas.reduce((s, [, v]) => s + v[k], 0)
    caja.replaceChildren(
      h('div', { class: 'tabla-wrap' }, h('table', null,
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Anuncio'), ['Leads', 'Calificados', 'Agendados', 'Ventas'].map((t) => h('th', { scope: 'col', class: 'num' }, t)))),
        h('tbody', null, filas.map(([a, v]) => h('tr', null, h('td', null, a), h('td', { class: 'num' }, v.leads), h('td', { class: 'num' }, v.calificados), h('td', { class: 'num' }, v.agendados), h('td', { class: 'num' }, v.ventas)))),
        h('tfoot', null, h('tr', null, h('td', null, 'Total'), h('td', { class: 'num' }, suma('leads')), h('td', { class: 'num' }, suma('calificados')), h('td', { class: 'num' }, suma('agendados')), h('td', { class: 'num' }, suma('ventas')))))),
      h('div', { class: 'total-fila' }, h('span', null, 'Monto vendido: ', h('b', null, `${moneda} ${Number(r.monto_vendido).toLocaleString('es-CL')}`)), h('span', null, 'Descartados: ', h('b', null, r.por_etapa.descartado))))
  }
  S.vivos.push(pintar); pintar()
  return caja
}

// ----- Acciones que dibujan los pasos (ver panel/pasos.mjs) -----
export const ACCIONES = { 'estado-negocio': wNegocio, credenciales: () => wCredenciales(CAMPOS_EVENTOS), 'probar-conexion': wProbar, 'evento-prueba': wEventoPrueba, leads: wLeads, resumen: wResumen }
