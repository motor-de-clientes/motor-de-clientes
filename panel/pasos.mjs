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
    id: 'embudo',
    titulo: 'Elige tu embudo',
    resumen: 'Tres caminos del anuncio a la venta. Elige uno y no lo cambies en 3 semanas.',
    bloques: [
      { tipo: 'embudos', items: [
        { id: 'A', nombre: 'Formulario de Meta', pasos: ['Anuncio', 'Formulario con filtro', 'Tú llamas', 'Llamada', 'Venta'],
          cuando: 'No tienes web o quieres partir esta semana. Ticket medio o alto, donde una llamada cierra.',
          meta: 'El lead con su identificador de Meta y después cada etapa (calificó, agendó, compró). Es la medición más precisa sin CRM.',
          ojo: 'Llegan muchos leads que no contestan. Activa «Mayor intención» y llama en menos de 1 hora.' },
        { id: 'B', nombre: 'Página + agenda', pasos: ['Anuncio', 'Página con video o caso', 'Agenda', 'Llamada', 'Venta'],
          cuando: 'Tienes una página que explica bien tu oferta y vendes algo que se decide en una llamada.',
          meta: 'Visita y registro por el píxel, más la agenda y la venta desde tu lado, atados al clic del anuncio.',
          ojo: 'La página tiene que cargar rápido en celular y la agenda tiene que estar a un toque.' },
        { id: 'C', nombre: 'WhatsApp', pasos: ['Anuncio', 'Chat de WhatsApp', 'Asistente o persona califica', 'Llamada o visita', 'Venta'],
          cuando: 'Negocios locales y ventas rápidas, donde la gente quiere preguntar antes de dar sus datos.',
          meta: 'La conversación. Saber de qué anuncio vino cada venta es lo más difícil sin un CRM que guarde el identificador del clic.',
          ojo: 'Si nadie responde en minutos, se pierde. Necesitas un asistente que conteste y califique, o alguien atento todo el día.' },
      ] },
      { tipo: 'tabla', titulo: 'Qué usamos en Olympus según el tipo de negocio', columnas: ['Negocio', 'Embudo', 'Por qué'], filas: [
        ['Clínicas, estética y salud', 'C · WhatsApp con asistente', 'El paciente quiere preguntar primero; el asistente califica y agenda.'],
        ['Abogados y servicios profesionales', 'C + formulario en la web', 'Conversación para entender el caso y formulario para quien prefiere escribir.'],
        ['Academias y cursos', 'A · Formulario de Meta + seguimiento por WhatsApp', 'Volumen alto; el formulario filtra y el asistente hace el seguimiento.'],
        ['Servicios técnicos (climatización, solar)', 'C · WhatsApp con cotización', 'Piden precio rápido; el asistente cotiza y agenda la visita.'],
        ['Agencias y empresas que venden a empresas', 'B · Página + agenda (A para partir)', 'Ticket alto, decide el dueño y se cierra en una llamada.'],
      ] },
      { tipo: 'recomendacion', titulo: 'Si tienes una agencia (como tú)', texto: 'Parte con el embudo A esta semana: formulario de Meta con 3 preguntas filtro y llamada de 20 minutos. Cuando tengas 2 o 3 casos para mostrar, arma una página con un video corto de tu demo y una agenda (embudo B), y deja el A corriendo en paralelo para comparar el costo por llamada. WhatsApp déjalo para después: sin alguien que responda en minutos, se pierden los leads.' },
      { tipo: 'accion', accion: 'elegir-embudo' },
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
      { tipo: 'texto', texto: 'Este panel también se conecta a tu Claude: al abrir esta carpeta, Claude Code te pide aprobar el conector «motor-de-clientes» (archivo .mcp.json). Con eso tu Claude lee tus leads, mueve etapas, ve en qué paso vas y guarda tus llamadas sin que copies nada.' },
      { tipo: 'comandos', titulo: 'Para Codex (o si Claude no lo detecta solo)', texto: 'codex mcp add motor-de-clientes -- node mcp/servidor.mjs\nclaude mcp add motor-de-clientes -- node mcp/servidor.mjs' },
      { tipo: 'texto', texto: 'Opcional: la skill gratuita «claude-ads» (código abierto) le agrega a tu Claude una auditoría de cuentas con puntaje de 0 a 100. Úsala en modo solo lectura.' },
      { tipo: 'comandos', titulo: 'Instalar claude-ads dentro de Claude Code', texto: '/plugin marketplace add Hainrixz/claude-ads\n/plugin install claude-ads@tododeia-claude-ads' },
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
    resumen: 'Seis ideas de base y seis para leer y escalar tu cuenta. El resto lo hace Claude.',
    bloques: [
      { tipo: 'tarjetas', items: [
        { k: 'Diversidad creativa', t: 'Varios anuncios realmente distintos', p: 'Meta reparte cada anuncio a gente distinta según lo que muestra y dice. Cinco anuncios casi iguales le llegan a la misma gente. Haz de 3 a 5 con ángulos, ganchos y formatos distintos: un dolor por anuncio.' },
        { k: 'ABO', t: 'Presupuesto por conjunto de anuncios', p: 'Tú decides cuánto gasta cada conjunto. Sirve para probar: el conjunto de videos y el de imágenes reciben su parte aunque uno aprenda más lento. Recomendado para partir.' },
        { k: 'CBO', t: 'Presupuesto a nivel de campaña', p: 'Meta reparte el presupuesto entre los conjuntos según dónde ve más resultados. Sirve cuando ya sabes qué funciona y quieres escalar. Si lo usas para probar, Meta suele darle todo a un solo conjunto.' },
        { k: 'Aprendizaje', t: 'La campaña necesita tiempo y datos', p: 'Meta necesita unos 50 resultados en una semana para estabilizarse. Cada cambio grande (presupuesto de golpe, público, evento) reinicia ese aprendizaje. Por eso: 7 días sin tocar.' },
        { k: 'Público amplio', t: 'Tu anuncio segmenta', p: 'Con Advantage+ el público que marcas es solo una sugerencia. Lo que más pesa es lo que dice y muestra el anuncio: si dices «concesionarias», te ven concesionarias.' },
        { k: 'Píxel y API de conversiones', t: 'Meta aprende de lo que le cuentas', p: 'El píxel ve lo que pasa en una web. La API de conversiones manda desde tu lado lo que pasa después: calificó, agendó, compró. Sin eso, Meta optimiza por formularios llenos.' },
      ] },
      { tipo: 'texto', texto: 'Para leer y escalar tu cuenta usamos la lógica del método de Charles Tichenor (Disrupter Academy), explicada aquí con nuestras palabras. Si quieres el método completo, está en su academia.' },
      { tipo: 'tarjetas', items: [
        { k: 'La pregunta de cada día', t: '¿Puedo gastar más mañana que ayer?', p: 'No buscas el anuncio con el costo más bajo: buscas una cuenta estable que aguante más presupuesto sin romperse. Todo lo demás sirve para contestar esa pregunta.' },
        { k: 'Las 4 métricas, juntas', t: 'Gasto, CPM, frecuencia y costo por resultado', p: 'El gasto dice en qué confía Meta. El CPM, cuánto cuesta llegar a ese público. La frecuencia por día, si el anuncio busca gente nueva o repite a los mismos. El costo por resultado, si hace su trabajo. Siempre contra el promedio de tu propia cuenta.' },
        { k: 'Cada anuncio tiene un trabajo', t: 'Atraer, cerrar o sobrar', p: 'Mucho gasto, CPM y frecuencia bajos y un costo algo peor: está atrayendo gente nueva y llena tu embudo, no lo apagues. Poco gasto, frecuencia alta y buen costo: está cerrando a los que ya te conocen. Caro en todo y sin resultados: sobra, reemplázalo.' },
        { k: 'Control y variable', t: 'Protege lo que funciona y prueba una sola idea', p: 'Cuando ya tienes anuncios que funcionan, van juntos en un conjunto «control». Al lado, un conjunto «variable» con UNA idea nueva en un anuncio flexible: 3 creativos, 2 títulos y 2 textos. Si cambias todo a la vez, no sabes qué funcionó.' },
        { k: 'Escalar con reglas chicas', t: '+5 % o −5 % al día, según tu costo de 7 días', p: 'Define cuánto puedes pagar por resultado. Si el costo de los últimos 7 días está bajo ese número con margen, sube 5 % el presupuesto; si está sobre, baja 5 %. Una vez al día como máximo. Crecer parejo vale más que un salto que después se cae.' },
        { k: 'Empieza chico a propósito', t: 'No corones ganadores con 1 o 2 ventas', p: 'Al principio el gasto es disparejo y aparecen falsos ganadores. Un buen día no significa nada y un mal día tampoco. Lo único que importa al partir es construir una base estable.' },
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
      { tipo: 'flujo', pasos: ['Imagen: frase que filtra', 'Para quién es', 'Prueba o cifra', 'Un solo llamado'] },
      { tipo: 'prompt', titulo: 'Que Claude te proponga y te escriba', texto: 'Con negocio/PERFIL.md y negocio/OFERTA.md, propón 5 ángulos distintos (un dolor por anuncio) en una tabla: ángulo, primera frase y por qué atrae al cliente correcto. Para los 3 mejores escribe: 1) guion de video vertical de 30 a 45 segundos para grabarme yo (gancho que filtra en los primeros 3 segundos, problema, prueba, un solo llamado); 2) una imagen 4:5 con una frase grande que diga para quién es y un subtítulo corto; 3) 2 textos principales y 2 titulares para usarlos como anuncio flexible. Guárdalos en negocio/anuncios/ y pásalos por el agente auditor-meta.' },
      { tipo: 'checklist', items: ['Cada anuncio ataca un dolor distinto', 'El gancho dice para quién es (y para quién no)', 'Grabé al menos 2 videos verticales con subtítulos, con mi cara', 'Hice al menos 1 imagen por ángulo ganador', 'Leí cada texto en voz alta y corregí lo que yo no diría', 'El auditor dio PASS'] },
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
        { k: 'Escalar', t: 'Trae calificados a buen costo varios días', p: 'Sube 5 % al día mientras el costo por calificado siga bajo tu máximo. Nunca de golpe.' },
        { k: 'Cambiar', t: 'Leads baratos que no califican', p: 'El ángulo atrae al público equivocado: reescribe el gancho.' },
        { k: 'Apagar', t: 'Gasta y no trae nada', p: 'O la frecuencia diaria pasa de 2. Reemplázalo por un ángulo nuevo.' },
        { k: 'Esperar', t: 'Menos de 7 días', p: 'No se juzga lo que sigue aprendiendo.' },
      ] },
      { tipo: 'prompt', titulo: 'Pídele la revisión al agente analista', texto: 'Usa el agente analista-meta para la revisión semanal: lee mi cuenta de Meta de los últimos 7 días por anuncio, cruza con `node scripts/crm.mjs resumen` y dame 3 acciones con su cifra y su ID. No cambies nada en Meta. Guarda el informe en negocio/informes/.' },
    ],
  },
]
