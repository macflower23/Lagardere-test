// El resumen del día en PDF: tiene que decir lo mismo que la hoja que se ve en Planificación.
import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFRawStream } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { CFG_PARTES } from '../../src/comun/partes.ts';
import { comoVa, pdfDiario } from '../../src/comun/partesPdf.ts';
import { hojaDe } from '../../src/comun/plan.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';
import type { Zona } from '../../src/comun/vegetacion.ts';

const HOY = '2026-12-25', DIA = '2026-12-29', f = { por: 'neus', nombre: 'Neus Ferrer', en: '2026-12-25T09:00:00.000Z' }, MODS = ['vegetacion', 'limpieza'] as const;
let n = 0;
const t = (titulo: string, mas: Partial<Trabajo> = {}) => ({ id: `t${++n}`, numero: `V-${100 + n}`, modulo: 'vegetacion', titulo, categoria: '', descripcion: '', lugar: '', zona: '', hora: '', previsto: DIA, tecnicos: {}, estado: 'previsto', motivo: '', abierto: true, bloques: [], respuestas: {}, informe: '', fotos: {}, comentarios: {}, materiales: {}, creado: f, cambiado: f, version: 1, ...mas }) as unknown as Trabajo;
const hecho = (dia: string, mas: Partial<Trabajo> = {}) => ({ estado: 'completado', abierto: false, cerrado: dia, completado: { ...f, dia, movil: `${dia}T09:00:00.000Z` }, ...mas }) as Partial<Trabajo>;
const zona = (id: string, codigo: string, clase = 'area') => ({ id, codigo, nombre: codigo, clase, categoria: clase === 'area' ? 'campo' : 'vallado', puntos: clase === 'area' ? [38.87, 1.37, 38.88, 1.37, 38.88, 1.38, 38.87, 1.38] : [38.86, 1.36, 38.86, 1.39], medida: clase === 'area' ? 5200 : 612, hechos: {}, medidas: {} }) as unknown as Zona;
const Z = [zona('z23', 'Z-23'), zona('z32', 'Z-32'), zona('t3', 'T-03', 'vallado')];
/** Los renglones de un PDF, en el orden en que se escriben. */
async function lee(b: Uint8Array): Promise<string[]> {
  const d = await PDFDocument.load(b), s: string[] = [];
  for (const [, o] of d.context.enumerateIndirectObjects()) if (o instanceof PDFRawStream) { try { s.push(...[...inflateSync(o.contents).toString('latin1').matchAll(/<([0-9A-F]+)>\s*Tj/g)].map((x) => new TextDecoder('windows-1252').decode(Buffer.from(x[1]!, 'hex')))); } catch { /* una imagen */ } }
  return s;
}
const saca = (T: Trabajo[], dia = DIA, fotos: (t: Trabajo) => Promise<Record<string, never>> = async () => ({})) => pdfDiario(T, Z, dia, HOY, MODS, fotos, { aeropuerto: 'Ibiza', en: f.en, cfg: CFG_PARTES, giro: 0 }).then(lee);
const PLAN = [
  t('Desbroce Z-23 Parcela norte', { labor: 'desbroce', zonaId: 'z23', zona: 'Parcela norte', lugar: 'Expropiadas', tecnicos: { neus: 'Neus Ferrer' } }), t('Desbroce Z-32 Parcela sur', { labor: 'desbroce', zonaId: 'z32', zona: 'Parcela sur', lugar: 'Campo de vuelo' }), t('Corte T-03 Tramo este', { labor: 'corte', zonaId: 't3', zona: 'Tramo este', lugar: 'Vallado' }),
  t('Cable a la vista', { labor: 'peligro', categoria: 'Cableado eléctrico', lugar: 'Camino exterior', previsto: '2026-11-21' }), t('Aviso de ese día', { labor: 'aviso', lugar: 'Puesto 12' }),
  t('Simulacro de emergencia', { modulo: 'limpieza', hora: '10:00', tecnicos: { iago: 'Iago Pena' } }), t('Retirar una rama', { labor: 'actuacion', lugar: 'Tramo norte', descripcion: 'Con la plataforma pequeña' }), t('Fotos del parte', { tipo: 'tv-fotos' }),
  t('Revisión del balizamiento', { labor: 'extra', descripcion: 'Traer:\n- Acceso solo por la puerta 4\n- Chaleco', hora: '09:30', lugar: 'Antenas', tecnicos: { neus: 'Neus Ferrer' } }),
];

describe('resumen del día', () => {
  it('un día por venir lleva todo lo que enseña la hoja, en su orden, con quién, cuándo, dónde y cómo está', async () => {
    const s = await saca(PLAN), todo = s.join(' '), h = hojaDe(PLAN, DIA, HOY, MODS);
    for (const x of PLAN) for (const p of x.titulo.replace(/^(Desbroce|Corte) /, '').split(' ')) expect(todo, x.titulo).toContain(p);
    const o = ['Actuación extraordinaria', 'Avisos', 'Checklist mensual', 'Checklist diario', 'Desbroces', 'Tramos de vallado', 'Actuaciones puntuales', 'Parte de trabajos'].map((x) => s.indexOf(x));
    expect(o.every((x) => x >= 0)).toBe(true); expect([...o].sort((a, b) => a - b)).toEqual(o);
    expect(todo).toContain(`${h.total} trabajos · 0 hechos · ${h.total} por hacer · ${h.sinTecnico.length} sin técnico`);
    for (const x of ['Siguen abiertos de antes · 1', '5.200', '612', '10:00', 'Iago Pena', 'Neus Ferrer', 'Sin técnico', 'Expropiadas', 'Peligro: Cableado eléctrico', 'Con la plataforma pequeña', 'En naranja, lo que está por hacer.']) expect(todo, x).toContain(x);
    expect(todo).toMatch(/Pendiente, desde\s+el 21\/11/);
    expect(s[s.indexOf('Checklist mensual') + 1]).toBe('Nada');
  });
  it('la extraordinaria: el título en su renglón, las viñetas en los suyos y al final hora, lugar, técnico y situación', async () => {
    const s = await saca(PLAN), i = s.indexOf('Revisión del balizamiento');
    expect(s.slice(i, i + 5)).toEqual(['Revisión del balizamiento', 'Traer:', '- Acceso solo por la puerta 4', '- Chaleco', '09:30 · Antenas · Neus Ferrer · Pendiente']);
  });
  it('un día ya hecho no pierde lo que llevaba: metros, parte de la zona, lo del mes, quién, lo que no aplicaba y las fotos', async () => {
    const d = '2026-12-23', pasada = (m2: number) => ({ m2, total: 5200 }) as never, z = { labor: 'desbroce', zonaId: 'z23', zona: 'Parcela norte' } as const, foto = { p: { ...f, archivo: 'ar', tipo: 'image/jpeg' } } as never;
    const s = (await saca([t('Desbroce Z-23 Parcela norte', { ...z, previsto: d, ...hecho(d, { pasada: pasada(1300), fotos: foto }) }), t('Desbroce Z-23 Parcela norte', { ...z, previsto: '2026-12-10', ...hecho('2026-12-10', { pasada: pasada(1000) }) }), t('Desbroce Z-23 Parcela norte', { ...z, previsto: '2026-11-30', ...hecho('2026-11-30', { pasada: pasada(777) }) }), t('Papeleras', { modulo: 'limpieza', previsto: d, estado: 'noaplica', abierto: false, cerrado: '2026-12-24', motivo: 'Plataforma cerrada' }), t('Zanja del acceso', { labor: 'actuacion', previsto: '2026-12-22', hasta: '2026-12-24', estado: 'noaplica', abierto: false, cerrado: '2026-12-22', motivo: 'Ha llovido' })], d)).join(' ');
    for (const x of ['1 de 1 · 1.300 m²', '25 %', '2.300', 'Hecho, 10:00', 'Neus Ferrer', 'Papeleras', 'Checklist diario 1 de 1', 'No aplica: Plataforma cerrada', 'También puestos ese día · 1', 'Zanja del acceso', 'En verde y relleno, lo hecho.', 'Fotos', '1 foto no se ha podido leer']) expect(s, x).toContain(x);
    expect(s).not.toContain('777');
  });
  it('hoy lleva también lo que quedó sin hacer, junto por clase', async () => {
    const s = (await saca([...[21, 22, 23].map((x) => t('Papeleras', { modulo: 'limpieza', tipo: 'papel', categoria: 'Papeleras', previsto: `2026-12-${x}` })), t('Corte suelto', { labor: 'corte', previsto: '2026-12-22', hora: '10:00' })], HOY)).join(' ');
    for (const x of ['Quedó sin hacer', '3 sin hacer,', '21/12', 'Corte suelto', '10:00']) expect(s, x).toContain(x);
    expect(s).toMatch(/Sin hacer, era el\s+22\/12/);
  });
  it('un día sin nada lo dice, apartado por apartado', async () => { const s = await saca([]); expect(s).toContain('No hay nada previsto ni hecho ese día.'); expect(s.filter((x) => x === 'Nada')).toHaveLength(7); });
  it('lo dado de baja no sale', async () => { expect((await saca([t('Quitado', { baja: { ...f, motivo: '' } } as never)])).join(' ')).not.toContain('Quitado'); });
  it('cómo va, con palabras', () => {
    expect(comoVa(t('x', { previsto: '2026-12-28', hasta: '2026-12-30', labor: 'actuacion', estado: 'curso' }), DIA, HOY)).toBe('En curso, hasta el 30/12');
    expect(comoVa(t('x', hecho('2026-12-24')), DIA, HOY)).toBe('Hecho el 24/12');
    expect(comoVa(t('x', { previsto: '2026-12-23', labor: 'corte' }), '2026-12-23', HOY)).toBe('Quedó sin hacer');
  });
});
