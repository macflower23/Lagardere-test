import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { pdfPreventivo, pdfPreventivos } from '../../src/comun/documentos.ts';
import { resumenMaterial } from '../../src/comun/resumen.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const f = { por: 'iago', nombre: 'Iago Pena', en: '2026-11-03T09:00:00.000Z' };
const t = (id: string, mas: Partial<Trabajo> = {}) => ({ id, numero: 'P-001', modulo: 'preventivos', titulo: 'Ruta de aseos', categoria: 'Ruta de aseos', descripcion: '', lugar: 'Terminal', previsto: '2026-11-03', tecnicos: { iago: 'Iago Pena' }, estado: 'completado', motivo: '', abierto: false, completado: { ...f, dia: '2026-11-03', movil: f.en }, bloques: [], respuestas: {}, importante: '', herramienta: '', fotos: {}, sinFoto: '', comentarios: {}, materiales: {}, horaInicio: '', horaFin: '', informe: '', creado: f, cambiado: f, version: 1, ...mas }) as unknown as Trabajo;
const g = (nombre: string, cantidad: number, lugar: string, baja = false) => ({ ...f, nombre, cantidad, lugar, ...(baja && { baja: f }) });
/** El texto de un PDF, seguido: un renglón partido cuenta como uno. */
async function lee(b: Uint8Array): Promise<string> {
  const d = await PDFDocument.load(b); let s = '';
  for (const [, o] of d.context.enumerateIndirectObjects()) if (o instanceof PDFRawStream) { try { s += [...inflateSync(o.contents).toString('latin1').matchAll(/<([0-9A-F]+)>\s*Tj/g)].map((x) => `${Buffer.from(x[1]!, 'hex').toString('latin1')} `).join(''); } catch { /* una imagen */ } }
  return s;
}
const m = { aeropuerto: 'Vigo', en: f.en }, sinFotos = async () => ({});

describe('material puesto', () => {
  const l = [t('a', { materiales: { 1: g('Pila', 4, 'Aseo norte'), 2: g('Jabonera', 1.5, 'Aseo sur') } } as never), t('b', { materiales: { 1: g('Pila', 0.1, 'Aseo norte'), 2: g('Pila', 0.2, 'Aseo norte'), 3: g('Grifo', 9, 'Aseo sur', true), 4: g('Pila', 1, '') } } as never)];
  it('suma sin errores de decimales, no cuenta lo quitado y cuadra por los dos lados', () => {
    const r = resumenMaterial(l);
    expect(r.materiales).toEqual([['Pila', 5.3], ['Jabonera', 1.5]]);
    expect(r.lugares.map((x) => [x.lugar, x.n])).toEqual([['Aseo norte', 4.3], ['Aseo sur', 1.5], ['Sin ubicación', 1]]);
    expect(r.total).toBe(6.8);
    expect(Math.round(r.lugares.reduce((a, x) => a + x.n, 0) * 10) / 10).toBe(r.total);
  });
});
describe('documentos', () => {
  const medida = t('c', { importante: 'Mide en el chorro', herramienta: 'Termómetro', informe: 'Caldera parada', bloques: [{ id: 'x', clase: 'numero', texto: 'Temperatura', unidad: 'ºC', min: 50 }, { id: 'y', clase: 'sino', texto: 'Sale agua' }, { id: 'z', clase: 'corto', texto: 'Oculto', oculto: true }], respuestas: { x: { ...f, valor: 41.5, motivo: 'Avería' }, y: { ...f, valor: 'no', donde: 'Lavabo 2' } }, comentarios: { k: { ...f, texto: 'Vuelvo mañana' } } } as never);
  it('el de uno solo lo lleva todo, con el fuera de límite señalado y la hora de España', async () => {
    const s = await lee(await pdfPreventivo(medida, sinFotos, m));
    for (const x of ['Preventivo P-001', '03/11/2026 a las 10:00', 'Iago Pena', 'Termómetro', 'Importante: Mide en el chorro', '41,5', 'FUERA DE LÍMITE', 'mín. 50', 'Lavabo 2', 'Observaciones: Caldera parada', 'Vuelvo mañana']) expect(s, x).toContain(x);
    expect(s).not.toContain('Oculto');
  });
  it('el de varios tipos lleva resumen con totales', async () => {
    const s = await lee(await pdfPreventivos([medida, t('d', { categoria: 'Pozos', estado: 'previsto', completado: undefined, abierto: true } as never)], '01/11/2026 a 30/11/2026', sinFotos, m));
    for (const x of ['Resumen', 'Pozos', '1 de 1 completados', '0 de 1 completados', 'Total']) expect(s, x).toContain(x);
  });
  it('con varios tipos se titula como su apartado, no siempre «Preventivos»', async () => {
    const l = [t('a', { modulo: 'vegetacion', categoria: 'Desbroce' } as never), t('b', { modulo: 'vegetacion', categoria: 'Vallado' } as never)], s = await lee(await pdfPreventivos(l, '01/11/2026 a 30/11/2026', sinFotos, { ...m, aeropuerto: 'Ibiza' }, 'Desbroce'));
    expect(s).toContain('Aeropuerto de Ibiza'); expect(s).not.toContain('Preventivos');
  });
  it('sin nada, lo dice', async () => { expect(await lee(await pdfPreventivos([], '01/11/2026 a 30/11/2026', sinFotos, m))).toContain('No hay preventivos entre esas fechas'); });
  it('una foto que no se puede leer se avisa, no desaparece', async () => {
    expect(await lee(await pdfPreventivo(t('e', { fotos: { p: { ...f, archivo: 'ar', tipo: 'image/jpeg' } } } as never), sinFotos, m))).toContain('1 foto no se ha podido leer');
  });
});
