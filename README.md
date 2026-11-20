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
- **Hoy:** qué atacar ahora (leads sin contactar, calificados sin agenda, citas próximas) y a quién llamar, con botones para moverlos de etapa.
- **Marketing:** cada anuncio con su gasto, CPM y frecuencia junto a sus leads, agendas, ventas y ROAS.
- **Embudo:** de la impresión a la venta, con el costo por etapa y dónde está tu cuello de botella.
- **Llamadas:** las llamadas que tu Claude puntúa (score, gatillo, objeción y recomendación).
- **Configuración:** conectas Meta (eventos y lectura de anuncios), editas los criterios de puntaje y eliges si avisas de verdad a Meta.
- **Implementación:** los 9 pasos para armarlo todo, con textos para copiarle a tu Claude.

Arriba eliges el período (7, 30 o 90 días) y si ves **Datos de ejemplo** (una agencia ficticia, para ver cómo queda lleno) o **Mis datos**.
Para abrirlo, elige una:
- En la terminal, dentro de esta carpeta: `npm run panel` (o `node panel/servidor.mjs`).
- Doble clic en `panel.command` (Mac) o `panel.bat` (Windows).
- Pídele a tu Claude: «abre el panel».

Se abre en http://localhost:4747 y solo responde a tu computador. Tus llaves quedan en `.env` y el panel nunca las muestra.

## Mapa del repositorio
| Carpeta | Qué hay |
|---|---|
| `CLAUDE.md` | Las instrucciones que sigue tu Claude: etapas, reglas y cuándo pedirte permiso |
| `negocio/` | Tu perfil y tu oferta (plantillas que llena Claude contigo) |
| `docs/` | Las 5 guías del curso, una por clase |
| `panel/` | La cabina comercial (`npm run panel`) |
| `datos/` | Tus leads, llamadas y progreso (no se suben a GitHub) |
| `datos-ejemplo/` | Datos ficticios de «Agentia» para ver el panel lleno (los genera `scripts/generar-ejemplo.mjs`) |
| `scripts/crm.mjs` | El mini-CRM: planilla de leads + avisos a Meta (la lógica está en `scripts/crm-lib.mjs`) |
| `prompts/` | Textos listos para pegar en Claude en cada momento |
| `ejemplo/` | Un caso completo: agencia que vende agentes de WhatsApp a concesionarias |
| `.claude/` | La skill del método y el agente auditor |

## Las 4 reglas que no se rompen
1. **Nada se enciende en Meta sin tu OK escrito.** Claude arma todo en pausa y te pide confirmación con cifras e IDs.
2. **Nunca guardes llaves ni tokens en archivos que subas a GitHub.** Van en `.env`, que ya está ignorado.
3. **La verdad está en tus ventas, no en la pantalla de Meta.** Un lead barato que no compra es caro.
4. **No toques la campaña todos los días.** Cada cambio reinicia lo que Meta aprendió.
