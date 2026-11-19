# Prompts listos para pegar en Claude Code (con esta carpeta abierta)

## Etapa 0 · Entrevista
```
Lee CLAUDE.md. Hazme la entrevista de la etapa 0, UNA pregunta a la vez, y llena negocio/PERFIL.md y negocio/OFERTA.md.
Si una respuesta mía es vaga («empresas», «pymes»), insiste hasta que sea concreta. Al final muéstrame qué campos
quedaron débiles y por qué.
```

## Embudo y formulario
```
Con mi PERFIL y OFERTA, recomiéndame un embudo (A, B o C de docs/1-oferta-y-embudo.md) en 3 líneas y escribe 3 preguntas
filtro de opción múltiple para el formulario, marcando qué respuesta descalifica. Guárdalo en negocio/OFERTA.md.
```

## Medición
```
Corre `node scripts/crm.mjs estado` y dime qué falta en mi .env, sin pedirme que pegue llaves aquí. Después simula
mover un lead de prueba a «calificado» y explícame qué le llegaría a Meta.
```

## Anuncios
```
Con PERFIL y OFERTA, propón 5 ángulos distintos (un dolor por anuncio) en una tabla: ángulo, primera frase, por qué
atrae al cliente correcto. Después escribe guion de video (gancho 0-3 s, problema, demo, llamado único) y texto de 2
líneas para los 3 mejores. Guarda en negocio/anuncios/ y pásalos por el agente auditor-meta.
```

## Campaña (en pausa)
```
Con el conector de Meta, en mi cuenta <nombre>, arma EN PAUSA la campaña de docs/4-campana.md: objetivo clientes
potenciales con formulario instantáneo, conjunto de videos y conjunto de imágenes, presupuesto USD <monto> diarios por
conjunto, público amplio en <país>. Usa los anuncios de negocio/anuncios/. No enciendas nada. Al final dame los IDs y
pásala por el auditor-meta.
```

## Leads del día
```
Importé la descarga de Meta en datos/. Corre `node scripts/crm.mjs importar <archivo>` y muéstrame los leads nuevos
con sus respuestas. Te voy dictando qué pasó con cada uno y tú mueves la etapa.
```

## Revisión semanal
```
Revisión semanal. 1) Lee mi cuenta de Meta de los últimos 7 días por anuncio: gasto, resultados, costo, frecuencia
diaria. 2) Corre `node scripts/crm.mjs resumen`. 3) Dame: gasto, leads, calificados, agendados, ventas, costo por
calificado y por venta, qué anuncio gana por CALIFICADOS (no por leads), y 3 acciones con la cifra y el ID de cada una.
No cambies nada en Meta. Guarda el informe en negocio/informes/<fecha>.md.
```
