# Clase 5 · Operar la campaña con Claude

## La rutina (15 minutos)
**Todos los días:** llegan leads → los llamas o les escribes en menos de 1 hora → le cuentas a Claude qué pasó con cada uno
(«Juan calificó, Ana no tiene presupuesto, Pedro agendó el jueves»). Claude actualiza la planilla y avisa a Meta.

**Una vez por semana:** pega el prompt «Revisión semanal» de `prompts/PROMPTS.md`. Claude:
1. Lee tu cuenta por el conector de Meta (gasto, resultados, frecuencia diaria, por anuncio).
2. Cruza con `node scripts/crm.mjs resumen` (calificados, agendados y ventas por anuncio).
3. Te entrega el informe con 3 acciones y lo guarda en `negocio/informes/`.

## Cómo se decide (por anuncio, con datos de al menos 7 días)
| Si el anuncio… | Entonces |
|---|---|
| Trae calificados a buen costo varios días seguidos | **Escalar**: +5 % al día a su conjunto mientras el costo por calificado siga bajo tu máximo (sobre el máximo, −5 %) |
| Trae leads baratos pero ninguno califica | **Cambiar**: el ángulo atrae al público equivocado; reescribe el gancho |
| Gasta y no trae nada, o la frecuencia diaria pasa de 2 | **Apagar** y reemplazar por un ángulo nuevo |
| Lleva menos de 7 días o pocos resultados | **Esperar**. No se juzga lo que sigue aprendiendo |

**El error más común:** llegan leads y no se agendan, y se sube el presupuesto. El problema ahí es la llamada o el
seguimiento, no los anuncios. Responde en menos de 1 hora y haz seguimiento a las 24 horas, 3 días y 7 días.

## Cuando el ganador se cansa
Cuando sube el costo y bajan los calificados: **duplica** la campaña con anuncios nuevos, baja de a poco el presupuesto
a la vieja y, cuando la nueva le gane, apaga la vieja. Nunca apagues todo para empezar de cero.

## Lo que Claude nunca hace solo
Encender, apagar, cambiar presupuestos o crear anuncios activos. Siempre te propone la acción con la cifra y el ID, y
espera tu OK escrito.
