#!/usr/bin/env node
// Prueba rápida de los cálculos del panel (puntaje de salud, trabajo de cada anuncio, «¿puedo gastar más?»). No toca tus datos ni Meta.
//   npm test
import assert from 'node:assert/strict'
import { puntajeSalud, clasificarAnuncios, puedoGastarMas, PESOS_SALUD } from '../panel/analisis.mjs'
import { panelCompleto, normalizarProgreso, validarLlamada } from '../panel/nucleo.mjs'

let n = 0
const prueba = async (nombre, fn) => { try { await fn(); n++; console.log(`  ok  ${nombre}`) } catch (e) { console.error(`  FALLA  ${nombre}\n${e.message}`); process.exitCode = 1 } }
const anuncio = (o) => ({ anuncio: 'A', gasto: 100, impresiones: 10000, cpm: 10, frecuencia: 1.5, calificados: 5, costoCalificado: 20, diasActivo: 30, ...o })
const sano = { contexto: { medicion: true, eventoVisto: true, embudo: 'A' }, cplMax: 30, conMeta: true, velocidad: { promedioMin: 20 }, noShow: 0.1 }
const tres = [anuncio({ anuncio: 'x' }), anuncio({ anuncio: 'y' }), anuncio({ anuncio: 'z' })]

console.log('Pesos y puntaje de salud')
await prueba('los pesos suman 100', () => assert.equal(Object.values(PESOS_SALUD).reduce((s, p) => s + p, 0), 100))
await prueba('cuenta sana = 100', () => assert.equal(puntajeSalud({ ...sano, filas: tres }).puntaje, 100))
await prueba('sin nada conectado: lo que sí se evalúa cuenta, lo demás es «sin dato»', () => {
  const r = puntajeSalud({ contexto: {}, filas: [], conMeta: false, velocidad: { promedioMin: null }, noShow: null })
  assert.equal(r.puntaje, 0) // medición, evento y embudo fallan; el resto no tiene dato
  assert.equal(r.evaluados, 3); assert.equal(r.pesoEvaluado, 30)
  assert.equal(r.checks.find((c) => c.id === 'frecuencia').estado, 'sin_dato')
})
await prueba('sin dato no resta: recalcula sobre el peso evaluable', () => {
  const r = puntajeSalud({ ...sano, filas: tres, noShow: null, velocidad: { promedioMin: null } })
  assert.equal(r.puntaje, 100); assert.equal(r.pesoEvaluado, 80)
})
await prueba('cpl_max sin definir queda «falta definir» y no puntúa', () => {
  const c = puntajeSalud({ ...sano, filas: tres, cplMax: null }).checks.find((x) => x.id === 'costo')
  assert.equal(c.estado, 'sin_dato'); assert.equal(c.faltaDefinir, true)
})
await prueba('un anuncio con más del 20 % del gasto y sin calificados falla (15 puntos)', () => {
  const r = puntajeSalud({ ...sano, filas: [...tres, anuncio({ anuncio: 'mal', gasto: 200, calificados: 0, costoCalificado: null })] })
  const c = r.checks.find((x) => x.id === 'desperdicio')
  assert.equal(c.estado, 'falla'); assert.equal(c.puntos, 0)
  assert.equal(r.checks.find((x) => x.id === 'costo').estado, 'alerta') // el gasto perdido sube el costo por calificado a 33 contra un máximo de 30
  assert.equal(r.puntaje, 78) // 100 - 15 (desperdicio) - 7,5 (costo en alerta)
})
await prueba('alerta suma la mitad: frecuencia 2,2 y no-show 33 %', () => {
  const r = puntajeSalud({ ...sano, filas: tres.map((f) => ({ ...f, frecuencia: 2.2 })), noShow: 0.33 })
  assert.equal(r.checks.find((c) => c.id === 'frecuencia').puntos, 5)
  assert.equal(r.checks.find((c) => c.id === 'noshow').puntos, 5)
  assert.equal(r.puntaje, 90)
})
await prueba('menos de 3 anuncios con gasto: 2 alerta, 1 falla', () => {
  assert.equal(puntajeSalud({ ...sano, filas: tres.slice(0, 2) }).checks.find((c) => c.id === 'anuncios').estado, 'alerta')
  assert.equal(puntajeSalud({ ...sano, filas: tres.slice(0, 1) }).checks.find((c) => c.id === 'anuncios').estado, 'falla')
})

console.log('Trabajo del anuncio')
await prueba('Atrae, Cierra, Sobra y En observación', () => {
  const filas = [
    anuncio({ anuncio: 'atrae', gasto: 200, impresiones: 28000, cpm: 7.1, frecuencia: 1.2, calificados: 10, costoCalificado: 20 }),
    anuncio({ anuncio: 'cierra', gasto: 50, impresiones: 4000, cpm: 12.5, frecuencia: 2.4, calificados: 4, costoCalificado: 12.5 }),
    anuncio({ anuncio: 'sinCalif', gasto: 80, impresiones: 9000, cpm: 8.9, frecuencia: 1.3, calificados: 0, costoCalificado: null }),
    anuncio({ anuncio: 'caro', gasto: 100, impresiones: 9000, cpm: 11.1, frecuencia: 1.9, calificados: 2, costoCalificado: 50 }),
    anuncio({ anuncio: 'medio', gasto: 150, impresiones: 13000, cpm: 11.5, frecuencia: 1.7, calificados: 5, costoCalificado: 30 }),
  ]
  assert.deepEqual(clasificarAnuncios(filas).map((t) => t.id), ['atrae', 'cierra', 'sobra', 'sobra', 'observacion'])
})
await prueba('menos de 7 días con gasto = En observación aunque no traiga calificados', () => {
  assert.equal(clasificarAnuncios([anuncio({ calificados: 0, costoCalificado: null, diasActivo: 3 })])[0].id, 'observacion')
})
await prueba('un anuncio sin datos de Meta no se clasifica', () => assert.equal(clasificarAnuncios([anuncio({ gasto: null })])[0], null))

console.log('¿Puedo gastar más mañana que ayer?')
const g = (o) => puedoGastarMas({ cplMax: 30, conMeta: true, gasto7: 100, calificados7: 5, ...o })
await prueba('con margen de 10 % o más: Sí, sube 5 %', () => assert.equal(g({}).titulo, 'Sí: sube 5 % hoy')) // 20 contra 30
await prueba('pagando de más: No, baja 5 %', () => assert.equal(g({ calificados7: 2 }).titulo, 'No: baja 5 % hoy')) // 50 contra 30
await prueba('al límite: mantén', () => assert.equal(g({ gasto7: 140, calificados7: 5 }).estado, 'justo')) // 28 contra 30
await prueba('sin máximo: define tu máximo', () => assert.equal(g({ cplMax: null }).titulo, 'Define tu máximo en Configuración'))
await prueba('gasto sin calificados: baja', () => assert.equal(g({ calificados7: 0 }).estado, 'no'))

console.log('Progreso y llamadas')
await prueba('el progreso guarda embudo y cpl_max válidos y rechaza los inválidos', () => {
  const base = { pasoActual: 'inicio', completados: [], checks: {} }
  assert.deepEqual(normalizarProgreso({ ...base, embudo: 'B', cpl_max: '45,5' }, true), { ...base, embudo: 'B', cpl_max: 45.5 })
  assert.throws(() => normalizarProgreso({ ...base, embudo: 'Z' }, true))
  assert.throws(() => normalizarProgreso({ ...base, cpl_max: -3 }, true))
  assert.equal(normalizarProgreso({ ...base }, true, { embudo: 'C', cpl_max: 10 }).embudo, 'C') // sin la clave se conserva
  assert.equal('embudo' in normalizarProgreso({ ...base, embudo: null }, true, { embudo: 'C' }), false) // null la borra
})
await prueba('guardar_llamada exige que el score sea la suma de los subscores', () => {
  const ok = { fecha: '2026-11-18T15:00:00-03:00', prospecto: 'Ana', resultado: 'ganada', score: 80, subscores: { contexto: 40, presupuesto: 40 } }
  assert.equal(validarLlamada(ok).score, 80)
  assert.throws(() => validarLlamada({ ...ok, score: 70 }), /suma/)
  assert.throws(() => validarLlamada({ ...ok, resultado: 'quizas' }))
})

console.log('Datos de ejemplo (7, 30 y 90 días)')
for (const dias of [7, 30, 90]) {
  await prueba(`${dias} días: salud entre 55 y 75, A5 «Sobra», hay Atrae, Cierra y En observación`, async () => {
    const p = await panelCompleto(dias, true)
    assert.ok(p.salud.puntaje >= 55 && p.salud.puntaje <= 75, `puntaje ${p.salud.puntaje}`)
    const por = Object.fromEntries(p.marketing.filas.map((f) => [f.anuncio.split(' ')[0], f.trabajo?.id]))
    assert.equal(por.A5, 'sobra')
    if (dias === 30) assert.deepEqual(Object.values(por).sort(), ['atrae', 'cierra', 'observacion', 'sobra', 'sobra'])
    assert.equal(p.gastar.titulo, 'Sí: sube 5 % hoy')
  })
}
console.log(`\n${n} pruebas pasaron${process.exitCode ? ', hubo fallas' : ''}.`)
