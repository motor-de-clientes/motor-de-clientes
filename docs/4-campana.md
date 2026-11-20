# Clase 4 · La campaña

## Estructura para partir (presupuesto chico)
```
Campaña: Clientes potenciales · formulario instantáneo
└── Conjunto 1: VIDEOS  · país o ciudades donde vendes · edad amplia · público Advantage+
│     ├── A1 video
│     ├── A2 video
│     └── A3 video
└── Conjunto 2: IMÁGENES (solo si tienes estáticos)
      ├── A4 imagen
      └── A5 imagen
```
- **Una campaña = una oferta.** Si vendes dos cosas, dos campañas.
- **Videos e imágenes en conjuntos separados:** Meta le da el presupuesto a lo que aprende más rápido (la imagen) y el
  video nunca se mide bien si van juntos.
- **Público amplio.** Tu anuncio segmenta. Excluye solo lo obvio (tus clientes actuales, si tienes la lista).

## Presupuesto
- Cuenta cuánto puedes pagar por un cliente: ticket × margen. Si un cliente vale USD 1.500 y ganas la mitad, un cliente
  que te cuesta USD 300 en anuncios está bien.
- Para partir: **USD 10 a 20 al día** por conjunto, sin tocarlo durante 7 días. Menos que eso, Meta no alcanza a aprender.
- Nunca subas de golpe: 5 % al día mientras el costo por calificado siga bajo tu máximo, y solo al conjunto que trae calificados.

## Ajustes que Meta activa solo (revísalos uno por uno)
- Expansión de público y de ubicación geográfica: decide si la quieres.
- Mejoras automáticas del creativo (música, textos generados, recortes): apágalas al partir; cambian tu anuncio.
- Anuncios de varios anunciantes: apágalo.

## Crearla con Claude (en pausa)
Con el conector de Meta, Claude puede crear la campaña, los conjuntos y los anuncios. **Siempre en pausa.**
Usa el prompt «Campaña» de `prompts/PROMPTS.md`. Después:
1. Claude pasa la campaña por el agente `auditor-meta`.
2. Tú la revisas en el Administrador de anuncios (vista previa de cada anuncio en celular).
3. Le das el OK escrito: «enciende la campaña <ID> con USD 15 diarios». Solo ahí se activa.

## Primeros 7 días
No toques nada. Revisa una vez al día que esté entregando y que los leads lleguen. El aprendizaje necesita
unos 50 resultados en una semana para estabilizarse; con presupuestos chicos tomará más, y está bien.

## Tarea de la clase
- [ ] Campaña creada en pausa, con PASS del auditor.
- [ ] OK escrito y campaña encendida.
- [ ] Fecha de la primera revisión anotada en `negocio/ESTADO.md` (7 días después).
