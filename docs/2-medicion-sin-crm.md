# Clase 2 · Que Meta aprenda quién te compra (sin CRM)

## El problema
Si Meta solo sabe que alguien llenó un formulario, te trae **más gente que llena formularios**: barata y mala.
Si le avisas quién calificó, quién agendó y quién compró, te trae **más gente como tus compradores**.

## La escalera de avisos
| Lo que pasa en tu negocio | Comando | Evento que recibe Meta |
|---|---|---|
| Llega el lead del formulario | `node scripts/crm.mjs importar descarga.csv` | (Meta ya lo tiene) |
| Lo revisas y sirve | `node scripts/crm.mjs etapa juan calificado` | `lead_calificado` |
| Agenda la llamada | `node scripts/crm.mjs etapa juan agendado` | `llamada_agendada` |
| Compra | `node scripts/crm.mjs etapa juan venta 1500` | `venta` con el monto |
| No sirve | `node scripts/crm.mjs etapa juan descartado sin presupuesto` | nada (queda anotado para ti) |

Tu «CRM» es la planilla `datos/leads.csv`. No la subes a GitHub (tiene datos de personas). Y no tienes que escribir
los comandos: le dices a Claude «Juan agendó para el jueves» y Claude lo corre.

## Configuración, una sola vez
1. **Conjunto de datos (píxel):** Administrador de eventos → Conectar orígenes de datos → Web. Copia el ID.
2. **Token:** en ese conjunto → Configuración → API de conversiones → Generar token de acceso.
3. **Conecta el formulario al conjunto:** Administrador de eventos → tu conjunto → Configuración → «Clientes potenciales
   de Meta» / integración con CRM. Así Meta sabe que tus etapas son de los leads de ese formulario.
4. Copia `.env.example` como `.env` y pega el ID y el token. **Nunca** los pegues en el chat ni en otro archivo.

## Prueba en 3 pasos (no te lo saltes)
1. **Simulación** (`CAPI_LIVE=false`): `node scripts/crm.mjs etapa <lead> calificado` muestra lo que mandaría. Revisa
   que tenga `lead_id`, `event_source: crm` y `lead_event_source`.
2. **Probar eventos:** Administrador de eventos → Probar eventos → copia el código `TEST…` en `META_TEST_EVENT_CODE`,
   pon `CAPI_LIVE=true` y mueve un lead de prueba. Debe aparecer en la pestaña en menos de un minuto.
3. **En vivo:** borra `META_TEST_EVENT_CODE`. Desde ahí cada etapa llega de verdad.

## Las 4 reglas que hacen que funcione
1. **Un aviso por etapa por persona.** El script no deja reenviar una etapa: Meta contaría dos veces.
2. **Avisa el mismo día.** Meta descarta eventos muy viejos y aprende más lento.
3. **Lo que no pasa por la planilla, no existe para Meta.** Si vendiste por WhatsApp y no lo anotaste, Meta no se entera.
4. **Por qué etapa optimizar:** al partir, la campaña optimiza por lead. Cuando tengas unos 20 calificados en una
   semana, cambia el objetivo a «Clientes potenciales de conversión» para optimizar por calificado. Ese cambio reinicia
   el aprendizaje: hazlo una vez y avisa.

## Si usas web + agenda (embudo B)
- Instala el píxel en la página y en la página de «gracias» de la agenda.
- Guarda el `fbc` del visitante (la cookie `_fbc`, o `fbclid` de la URL) junto al correo cuando se registra.
- `node scripts/crm.mjs nuevo "Nombre" correo@x.com +569… fb.1.…` y después `etapa` igual que arriba.

## Tarea de la clase
- [ ] `.env` lleno y `node scripts/crm.mjs estado` muestra todo configurado.
- [ ] Un evento de prueba visto en «Probar eventos» (captura en `negocio/BITACORA.md`).
