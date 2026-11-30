# Motor de Clientes · Meta Ads con Claude

Tu primer embudo de anuncios para conseguir clientes para tu agencia, operado con Claude Code y sin un CRM caro.

Lo armó Patricio Hernández (Olympus). Es el mismo método que usamos para lanzar las campañas de nuestros clientes,
adaptado para que lo corras tú solo.

## Qué vas a tener al terminar
1. Tu negocio y tu oferta escritos en dos archivos que Claude lee antes de cada tarea (`negocio/`).
2. Un embudo simple: **anuncio → formulario con preguntas filtro → llamada → venta**.
3. Meta aprendiendo de tus **clientes buenos**, no solo de los formularios llenos: cada vez que calificas, agendas
   o vendes, Claude se lo avisa a Meta (`scripts/crm.mjs`).
4. Una campaña armada y revisada por un auditor antes de encenderla.
5. Una rutina semanal: Claude lee tu cuenta, cruza con tus ventas y te dice qué escalar, qué cambiar y qué apagar.

## Clases en video

El panel tiene una pestaña **Clases** con un solo reproductor y las clases en orden. Cada clase lista sus capítulos (minuto → paso) y el capítulo abre el video en ese minuto. En Implementación, cada paso muestra solo un enlace «En video: Clase N, desde el minuto…» que lleva a esa pestaña. Las clases y sus capítulos se editan en `panel/clases.mjs`.

| Clase | Pasos que cubre |
|---|---|
| [0 · Dónde está todo: el repositorio y las clases](https://www.loom.com/share/d07635f50e824dc7a4cb06ecd896609f) | antes de empezar |
| [1 · Qué es el Motor de Clientes](https://www.loom.com/share/55a7707ea0024024bb56c9e2e4025692) | 1 |
| [2 · Cómo controlar Meta Ads con IA](https://www.loom.com/share/04fd7d41af4042f0a658ddbfb746d0ef) | 1 |
| [3 · Embudo, conexión con Meta y tu negocio](https://www.loom.com/share/545738fa108645dfaec96b54ba110ca9) | 2 (12:20) · 3 (23:40) · 4 (40:20) |
| [4 · Tu oferta, la teoría y conectar Meta con tus ventas](https://www.loom.com/share/702c3296ad7741ecac83e83554bfc1e1) | 4 · 5 (4:30) · 6 (14:50) |
| [5 · Cómo crear 3 a 5 anuncios ganadores](https://www.loom.com/share/a5e1c06c89334e61904300bd928e7172) | 7 |
| [6 · Tu campaña, en pausa](https://www.loom.com/share/eb5599d1fcbe4413bf5a1913d0546687) | 8 |
| [7 · Conecta tu formulario de Meta y recibe tus leads](https://www.loom.com/share/b38201455f6643c6936ccec220163d77) | 9 |
| 8 · Revisión semanal y cierre | 10 · por grabar |

## Requisitos
- Claude Code instalado y el conector de Meta conectado a tu cuenta publicitaria.
- Una página de Facebook, una cuenta publicitaria con medio de pago y un píxel (conjunto de datos) creado.
- Node 18 o más nuevo (para el mini-CRM). Nada más: no hay que instalar paquetes.

## Por dónde partir
Abre esta carpeta con Claude Code y escribe:

```
Lee CLAUDE.md y empecemos por la etapa 0.
```

Claude te va a entrevistar, una pregunta a la vez, y va a llenar `negocio/PERFIL.md` y `negocio/OFERTA.md`.
De ahí sigue solo por las etapas. Si en algún momento no sabes qué toca, pregúntale «¿qué sigue?».

## El panel
Es tu cabina comercial: una página que corre solo en tu computador y te muestra el negocio entero, desde el anuncio
hasta la llamada. Tu Claude trabaja sobre esta misma carpeta y ve lo mismo que tú. Tiene 6 pestañas:
- **Hoy:** el puntaje de salud de tu cuenta (0 a 100), qué atacar ahora (leads sin contactar, calificados sin agenda, citas próximas) y a quién llamar, con botones para moverlos de etapa.
- **Marketing:** cada anuncio con su gasto, CPM y frecuencia junto a sus leads, agendas, ventas y ROAS, y qué trabajo hace cada uno (Atrae, Cierra, Sobra o En observación). Arriba responde «¿puedo gastar más mañana que ayer?».
- **Embudo:** de la impresión a la venta, con el costo por etapa y dónde está tu cuello de botella.
- **Llamadas:** las llamadas que tu Claude puntúa (score, gatillo, objeción y recomendación).
- **Configuración:** el detalle del puntaje de salud, tu embudo elegido y cuánto puedes pagar por un cliente calificado, la conexión con Meta (eventos y lectura de anuncios), los criterios de puntaje de llamadas y si avisas de verdad a Meta.
- **Implementación:** los 10 pasos para armarlo todo (el segundo es elegir tu embudo), con textos para copiarle a tu Claude o abrirlos directo en Claude Code o Codex.

Las pestañas quedan siempre en el mismo lugar, pegadas arriba. Arriba eliges el período (7, 30 o 90 días) y si ves **Datos de ejemplo** (una agencia ficticia, para ver cómo queda lleno) o **Mis datos**.
Para abrirlo, elige una:
- En la terminal, dentro de esta carpeta: `npm run panel` (o `node panel/servidor.mjs`).
- Doble clic en `panel.command` (Mac) o `panel.bat` (Windows).
- Pídele a tu Claude: «abre el panel».

Se abre en http://localhost:4747 y solo responde a tu computador. Tus llaves quedan en `.env` y el panel nunca las muestra.

### Puntaje de salud de la cuenta
Es un número de 0 a 100 que resume si tu cuenta está sana. Suma 9 chequeos: medición conectada (15), evento de prueba visto (10), embudo elegido (5),
3 o más anuncios con gasto (10), ningún anuncio con más del 20 % del gasto sin calificados (15), frecuencia promedio menor a 2 (10), costo por calificado
bajo tu máximo (15), primer contacto en menos de 60 minutos (10) y no-show menor a 30 % (10). OK suma todo, Alerta la mitad y Falla nada. Lo que no tiene
dato (por ejemplo, si aún no conectas Meta) no suma ni resta: el puntaje se calcula sobre lo que sí se pudo evaluar. Para el chequeo del costo, define en
Configuración «cuánto puedes pagar por un cliente calificado» (se guarda en `datos/progreso.json` como `cpl_max`).

### Abrir un prompt en Claude o en Codex
Cada bloque «prompt» de la pestaña Implementación tiene, junto a «Copiar para mi Claude», los botones **Abrir en Claude** y **Abrir en Codex**: abren una
terminal nueva en esta carpeta con el agente y el prompt ya escritos. Hace falta tener instalado Claude Code (`claude`) o Codex (`codex`); si no, el panel te
avisa y puedes copiar el prompt. En Mac se abre Terminal; en Linux, tu terminal por defecto; en Windows es «mejor esfuerzo» (abre PowerShell con el prompt
entero, pero según tu versión puede pedirte que lo pegues tú). El panel nunca ejecuta texto que venga del navegador: solo abre prompts del curso.

### Conector para Claude y Codex (MCP)
`.mcp.json` registra el conector `motor-de-clientes` (`mcp/servidor.mjs`), que le da a tu Claude manos sobre el panel: `estado_panel`, `marcar_paso`, `listar_leads`,
`mover_etapa`, `resumen`, `metricas_meta`, `puntaje_salud` y `guardar_llamada`. Claude Code lo detecta solo al abrir esta carpeta (te pide aprobarlo la primera vez).
Para Codex: `codex mcp add motor-de-clientes -- node mcp/servidor.mjs`. Nunca devuelve tus llaves, y `mover_etapa` respeta la simulación y el modo en vivo igual que el panel.

### Demo publicable
`npm run demo` genera `dist-demo/` con la cabina completa y los datos de ejemplo, sin servidor y con rutas relativas: sirve desde cualquier carpeta de un hosting
(por ejemplo `/qa/motor-de-clientes/`). Todo lo que escribe queda desactivado con el aviso «Esta es una demostración». No usa tu `.env` ni tus datos.
Para verla en tu computador: `npx serve dist-demo` (no abre con doble clic, los navegadores no cargan módulos desde `file://`). La carpeta no se sube a GitHub.

## Mapa del repositorio
| Carpeta | Qué hay |
|---|---|
| `CLAUDE.md` | Las instrucciones que sigue tu Claude: etapas, reglas y cuándo pedirte permiso |
| `negocio/` | Tu perfil y tu oferta (plantillas que llena Claude contigo) |
| `docs/` | Las 5 guías del curso, una por clase |
| `panel/` | La cabina comercial (`npm run panel`) |
| `mcp/` | El conector MCP para Claude y Codex (`.mcp.json` lo registra) |
| `datos/` | Tus leads, llamadas y progreso (no se suben a GitHub) |
| `datos-ejemplo/` | Datos ficticios de «Agentia» para ver el panel lleno (los genera `scripts/generar-ejemplo.mjs`) |
| `scripts/exportar-demo.mjs` | Genera la demo estática en `dist-demo/` (`npm run demo`) |
| `scripts/crm.mjs` | El mini-CRM: planilla de leads + avisos a Meta (la lógica está en `scripts/crm-lib.mjs`) |
| `prompts/` | Textos listos para pegar en Claude en cada momento |
| `ejemplo/` | Un caso completo: agencia que vende agentes de WhatsApp a concesionarias |
| `.claude/` | La skill del método y el agente auditor |

## Las 4 reglas que no se rompen
1. **Nada se enciende en Meta sin tu OK escrito.** Claude arma todo en pausa y te pide confirmación con cifras e IDs.
2. **Nunca guardes llaves ni tokens en archivos que subas a GitHub.** Van en `.env`, que ya está ignorado.
3. **La verdad está en tus ventas, no en la pantalla de Meta.** Un lead barato que no compra es caro.
4. **No toques la campaña todos los días.** Cada cambio reinicia lo que Meta aprendió.
