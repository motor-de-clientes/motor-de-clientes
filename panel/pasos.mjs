// Contenido del panel: un paso por pantalla. La interfaz solo dibuja estos bloques; el texto se cambia aquí.
// Tipos de bloque: texto · tarjetas · prompt (con botón copiar) · checklist · comandos · accion (pantallas con lógica).
// Acciones: estado-negocio · credenciales · probar-conexion · evento-prueba · leads · resumen

export const PASOS = [
  {
    id: 'inicio',
    titulo: 'Cómo funciona',
    resumen: 'El sistema completo en un minuto.',
    bloques: [
      { tipo: 'texto', texto: 'Tu anuncio lleva a un formulario con 2 o 3 preguntas filtro. Tú hablas con los que sirven. Cada vez que alguien califica, agenda o compra, se lo cuentas a tu Claude, y Claude se lo avisa a Meta. Con eso Meta deja de traerte gente que solo llena formularios y empieza a traerte gente parecida a tus compradores.' },
      { tipo: 'flujo', pasos: ['Anuncio', 'Formulario con filtro', 'Tú llamas', 'Le cuentas a Claude', 'Meta aprende'] },
      { tipo: 'texto', texto: 'Este panel y tu Claude trabajan sobre la misma carpeta. Lo que marques aquí, tu Claude lo ve, y lo que haga tu Claude aparece aquí. Avanza en orden: cada paso deja algo listo para el siguiente.' },
      { tipo: 'prompt', titulo: 'Pégale esto a tu Claude (o Codex) con esta carpeta abierta', texto: 'Lee CLAUDE.md y datos/progreso.json. Dime en qué paso del panel voy y qué me falta para terminarlo.' },
    ],
  },
  {
    id: 'conectar',
    titulo: 'Conecta tu Claude con Meta',
    resumen: 'Para que tu Claude lea tus campañas y pueda armarlas en pausa.',
    bloques: [
      { tipo: 'tarjetas', items: [
        { k: 'Opción fácil · Claude', t: 'Conector oficial de Meta', p: 'En claude.ai entra a Configuración → Conectores → Meta → Conectar, y autoriza tu cuenta publicitaria. Claude Code usa los mismos conectores de tu cuenta, así que aparece solo.' },
        { k: 'Claude Code o Codex con tu app', t: 'Servidor oficial de Meta', p: 'Necesitas una app en developers.facebook.com con el caso de uso «Create & manage ads with ads MCP server». La dirección del servidor es https://mcp.facebook.com/ads. Meta lista Codex como compatible.' },
      ] },
      { tipo: 'comandos', titulo: 'Claude Code con tu propia app de Meta', texto: 'claude mcp add --transport http --client-id TU_APP_ID meta-ads https://mcp.facebook.com/ads' },
      { tipo: 'prompt', titulo: 'Prueba que quedó conectado', texto: 'Usa el conector de Meta y dime solo esto de mi cuenta publicitaria <nombre de tu cuenta>: estado, moneda y si tiene medio de pago. No me listes otras cuentas y no cambies nada.' },
      { tipo: 'checklist', items: ['El conector de Meta aparece en mi Claude', 'Claude leyó mi cuenta publicitaria sin errores', 'Tengo una página de Facebook y un píxel (conjunto de datos) creados'] },
    ],
  },
  {
    id: 'negocio',
    titulo: 'Tu negocio y tu oferta',
    resumen: 'Lo que Claude tiene que saber antes de escribir un solo anuncio.',
    bloques: [
      { tipo: 'texto', texto: 'El anuncio no vende tu agencia: vende una conversación con alguien que tiene el problema y puede pagar. Si no sabes qué es un buen cliente para ti, nadie puede decirte si un anuncio funciona.' },
      { tipo: 'accion', accion: 'estado-negocio' },
      { tipo: 'prompt', titulo: 'Entrevista con tu Claude', texto: 'Lee CLAUDE.md. Hazme la entrevista de la etapa 0, UNA pregunta a la vez, y llena negocio/PERFIL.md y negocio/OFERTA.md. Si una respuesta mía es vaga («empresas», «pymes»), insiste hasta que sea concreta. Termina con 3 preguntas filtro para el formulario, marcando la respuesta que descalifica.' },
      { tipo: 'checklist', items: ['Sé a quién le vendo y a quién NO', 'Sé cuánto puedo pagar por conseguir un cliente', 'Tengo 3 preguntas filtro para el formulario', 'Mi primer paso es fácil (demo o llamada corta)'] },
    ],
  },
  {
    id: 'teoria',
    titulo: 'Lo mínimo de teoría',
    resumen: 'Seis ideas que tienes que entender. El resto lo hace Claude.',
    bloques: [
      { tipo: 'tarjetas', items: [
        { k: 'Diversidad creativa', t: 'Varios anuncios realmente distintos', p: 'Meta reparte cada anuncio a gente distinta según lo que muestra y dice. Cinco anuncios casi iguales le llegan a la misma gente. Haz de 3 a 5 con ángulos, ganchos y formatos distintos: un dolor por anuncio.' },
        { k: 'ABO', t: 'Presupuesto por conjunto de anuncios', p: 'Tú decides cuánto gasta cada conjunto. Sirve para probar: el conjunto de videos y el de imágenes reciben su parte aunque uno aprenda más lento. Recomendado para partir.' },
        { k: 'CBO', t: 'Presupuesto a nivel de campaña', p: 'Meta reparte el presupuesto entre los conjuntos según dónde ve más resultados. Sirve cuando ya sabes qué funciona y quieres escalar. Si lo usas para probar, Meta suele darle todo a un solo conjunto.' },
        { k: 'Aprendizaje', t: 'La campaña necesita tiempo y datos', p: 'Meta necesita unos 50 resultados en una semana para estabilizarse. Cada cambio grande (presupuesto de golpe, público, evento) reinicia ese aprendizaje. Por eso: 7 días sin tocar.' },
        { k: 'Público amplio', t: 'Tu anuncio segmenta', p: 'Con Advantage+ el público que marcas es solo una sugerencia. Lo que más pesa es lo que dice y muestra el anuncio: si dices «concesionarias», te ven concesionarias.' },
        { k: 'Píxel y API de conversiones', t: 'Meta aprende de lo que le cuentas', p: 'El píxel ve lo que pasa en una web. La API de conversiones manda desde tu lado lo que pasa después: calificó, agendó, compró. Sin eso, Meta optimiza por formularios llenos.' },
      ] },
      { tipo: 'prompt', titulo: '¿Dudas? Pregúntale a tu Claude con tu caso', texto: 'Explícame con mi negocio (negocio/PERFIL.md) cuándo me conviene ABO y cuándo CBO, y cuántos anuncios distintos debería tener al partir con mi presupuesto. Respuesta corta.' },
    ],
  },
  {
    id: 'medicion',
    titulo: 'Conecta Meta con tus ventas',
    resumen: 'Tus llaves, una prueba y Meta recibiendo tus avisos.',
    bloques: [
      { tipo: 'texto', texto: 'Necesitas dos datos de Meta. ID del píxel: Administrador de eventos → tu conjunto de datos → Configuración. Llave (token): en esa misma pantalla, API de conversiones → Generar token de acceso. Se guardan solo en tu computador, en el archivo .env, que nunca se sube a GitHub.' },
      { tipo: 'accion', accion: 'credenciales' },
      { tipo: 'accion', accion: 'probar-conexion' },
      { tipo: 'texto', texto: 'Ahora la prueba de verdad: en el Administrador de eventos abre «Probar eventos», copia el código que empieza con TEST, pégalo aquí abajo y manda un evento. Debe aparecer en Meta en menos de un minuto.' },
      { tipo: 'accion', accion: 'evento-prueba' },
      { tipo: 'checklist', items: ['La conexión muestra el nombre de mi píxel', 'Vi mi evento de prueba en «Probar eventos»', 'Conecté mi formulario de Meta al conjunto de datos (Configuración → Clientes potenciales de Meta)'] },
    ],
  },
  {
    id: 'anuncios',
    titulo: 'Tus anuncios',
    resumen: 'De 3 a 5 anuncios, un ángulo cada uno.',
    bloques: [
      { tipo: 'flujo', pasos: ['Gancho 0-3 s', 'Problema', 'Demo o prueba', 'Un solo llamado'] },
      { tipo: 'prompt', titulo: 'Que Claude te proponga y te escriba', texto: 'Con negocio/PERFIL.md y negocio/OFERTA.md, propón 5 ángulos distintos (un dolor por anuncio) en una tabla: ángulo, primera frase y por qué atrae al cliente correcto. Escribe guion de video y texto de 2 líneas para los 3 mejores, guárdalos en negocio/anuncios/ y pásalos por el agente auditor-meta.' },
      { tipo: 'checklist', items: ['Cada anuncio ataca un dolor distinto', 'Las 2 primeras líneas dicen qué ofrezco y para quién', 'Grabé al menos 2 videos verticales con subtítulos', 'Leí cada texto en voz alta y corregí lo que yo no diría', 'El auditor dio PASS'] },
    ],
  },
  {
    id: 'campana',
    titulo: 'Tu campaña, en pausa',
    resumen: 'Claude la arma; tú la revisas y la enciendes.',
    bloques: [
      { tipo: 'arbol', lineas: ['Campaña · clientes potenciales · formulario instantáneo · ABO', '├─ Conjunto VIDEOS · USD 10-20 al día · público amplio', '│   ├─ Anuncio 1', '│   ├─ Anuncio 2', '│   └─ Anuncio 3', '└─ Conjunto IMÁGENES (si tienes) · USD 10-20 al día', '    ├─ Anuncio 4', '    └─ Anuncio 5'] },
      { tipo: 'prompt', titulo: 'Que Claude la cree en pausa', texto: 'Con el conector de Meta, en mi cuenta <nombre>, arma EN PAUSA la campaña de docs/4-campana.md: clientes potenciales con formulario instantáneo, presupuesto por conjunto (ABO), conjunto de videos y conjunto de imágenes, USD <monto> diarios cada uno, público amplio en <país>. Usa los anuncios de negocio/anuncios/. No enciendas nada, dame los IDs y pásala por el auditor-meta.' },
      { tipo: 'checklist', items: ['Revisé la vista previa de cada anuncio en celular', 'Apagué las mejoras automáticas del creativo que cambian mi anuncio', 'Decidí a conciencia la expansión de público y de ubicación', 'Activé «Mayor intención» en el formulario', 'Le di a Claude el OK escrito con el monto y el ID para encender'] },
    ],
  },
  {
    id: 'leads',
    titulo: 'Tus leads',
    resumen: 'Tu CRM: sube la descarga de Meta y mueve a cada persona de etapa.',
    bloques: [
      { tipo: 'texto', texto: 'Descarga tus leads desde Meta (Centro de clientes potenciales o la biblioteca de formularios) y súbelos aquí. Cada vez que alguien califica, agenda o compra, muévelo: Meta recibe el aviso. Si prefieres, díselo a tu Claude («Rodrigo agendó para el jueves») y lo hace él.' },
      { tipo: 'accion', accion: 'leads' },
    ],
  },
  {
    id: 'semana',
    titulo: 'Revisión semanal',
    resumen: 'Quince minutos, una vez por semana. Se decide por calificados, no por leads.',
    bloques: [
      { tipo: 'accion', accion: 'resumen' },
      { tipo: 'tarjetas', items: [
        { k: 'Escalar', t: 'Trae calificados a buen costo varios días', p: 'Sube 20 % el presupuesto de ese conjunto. Nunca de golpe.' },
        { k: 'Cambiar', t: 'Leads baratos que no califican', p: 'El ángulo atrae al público equivocado: reescribe el gancho.' },
        { k: 'Apagar', t: 'Gasta y no trae nada', p: 'O la frecuencia diaria pasa de 2. Reemplázalo por un ángulo nuevo.' },
        { k: 'Esperar', t: 'Menos de 7 días', p: 'No se juzga lo que sigue aprendiendo.' },
      ] },
      { tipo: 'prompt', titulo: 'Pídele la revisión al agente analista', texto: 'Usa el agente analista-meta para la revisión semanal: lee mi cuenta de Meta de los últimos 7 días por anuncio, cruza con `node scripts/crm.mjs resumen` y dame 3 acciones con su cifra y su ID. No cambies nada en Meta. Guarda el informe en negocio/informes/.' },
    ],
  },
]
