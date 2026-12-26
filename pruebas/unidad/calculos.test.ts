import { describe, expect, it } from 'vitest';
import { eur, leeImporte, leeNumero, porCantidad } from '../../src/comun/dinero.ts';
import { diaDe, diasEntre, enLargo, esDia, horaDe, horaHecho, lunesDe, relativo, sumaDias, ultimoDia } from '../../src/comun/fechas.ts';
import { PERFIL, puede, revisaMiembro, ve, type Miembro } from '../../src/comun/permisos.ts';

describe('dinero', () => {
  it('lee importes escritos a la española', () => {
    const casos: [string, number | null][] = [['1.234,56', 123456], ['31,45', 3145], ['12', 1200], ['1.500', 150000], ['12.5', 1250], ['-120', -12000], ['−3,10 €', -310], ['0,1', 10], [',5', 50],
      ['', null], ['abc', null], ['1,2,3', null], ['1.23,4', null], ['12a', null], ['-', null], ['.', null], [',', null]];
    for (const [t, v] of casos) expect(leeImporte(t), t).toBe(v);
  });
  it('acepta coma decimal en las medidas', () => { expect(leeNumero('46,7')).toBe(46.7); expect(leeNumero('46.7')).toBe(46.7); expect(leeNumero('7,125')).toBe(7.125); });
  it('no baila céntimos', () => {
    expect(leeImporte('1,005')).toBe(101);
    expect(porCantidad(3, 3333)).toBe(9999);
    expect(porCantidad(1.1, 1050)).toBe(1155);
    expect(porCantidad(2.5, 101)).toBe(253);
    expect(porCantidad(-2.5, 101)).toBe(-253);
    expect(Array.from({ length: 10 }, () => leeImporte('0,10')!).reduce((a, b) => a + b)).toBe(100);
  });
  it('escribe importes', () => { expect(eur(488000).replace(/\u00a0/g, ' ')).toBe('4.880,00 €'); expect(eur(-12000).replace(/\u00a0/g, ' ')).toBe('−120,00 €'); });
});
describe('fechas en hora de España', () => {
  it('lo cerrado sin cobertura, a la hora del aparato; de otro día o sin hora, nada', () => {
    const c = { dia: '2026-12-16', en: '2026-12-16T13:40:00.000Z', movil: '2026-12-16T05:32:00.000Z' };
    expect(horaHecho(c, ', ')).toBe(', 06:32');
    expect(horaHecho({ dia: c.dia, en: c.en })).toBe('14:40');
    expect(horaHecho({ ...c, dia: '2026-12-15' }, ', ')).toBe('');
    expect(horaHecho({ dia: c.dia, en: '2026-12-16T10:00:00.000Z' }, ', ')).toBe('');
  });
  it('de madrugada es el día de aquí, no el de Londres', () => {
    expect(diaDe('2026-07-14T22:30:00Z')).toBe('2026-07-15');
    expect(diaDe('2026-12-24T23:30:00Z')).toBe('2026-12-25');
    expect(diaDe('2026-12-24T22:59:00Z')).toBe('2026-12-24');
  });
  it('respeta los cambios de hora', () => {
    expect(horaDe('2026-03-29T00:59:00Z')).toBe('01:59');
    expect(horaDe('2026-03-29T01:00:00Z')).toBe('03:00');
    expect(horaDe('2026-10-25T01:30:00Z')).toBe('02:30');
    expect(sumaDias('2026-03-28', 2)).toBe('2026-03-30');
    expect(diasEntre('2026-10-24', '2026-10-26')).toBe(2);
  });
  it('fin de mes y bisiestos', () => { expect(ultimoDia('2027-02')).toBe('2027-02-28'); expect(ultimoDia('2028-02')).toBe('2028-02-29'); expect(ultimoDia('2026-07')).toBe('2026-07-31'); expect(sumaDias('2026-12-31', 1)).toBe('2027-01-01'); });
  it('semana de lunes a domingo', () => { expect(lunesDe('2026-12-27')).toBe('2026-12-21'); expect(lunesDe('2026-12-21')).toBe('2026-12-21'); });
  it('rechaza días que no existen', () => { for (const d of ['2026-02-30', '2026-13-01', '0026-01-01', '26-1-1', '', null]) expect(esDia(d)).toBe(false); expect(esDia('2026-02-28')).toBe(true); });
  it('textos', () => { expect(relativo('2026-12-22', '2026-12-24')).toBe('Hace 2 días'); expect(relativo('2026-12-24', '2026-12-24')).toBe('Hoy'); expect(enLargo('2026-12-24')).toBe('Jueves 24 de diciembre'); });
});
describe('permisos', () => {
  const m = (c: Partial<Miembro> = {}): Miembro => ({ nombre: 'Ana', perfil: 'tecnico', activo: true, modulos: ['incidencias'], permisos: ['trabajar'], ...c });
  it('sin ficha o de baja, nada', () => { expect(puede(null, 'trabajar')).toBe(false); expect(ve(undefined, 'incidencias')).toBe(false); expect(puede(m({ activo: false }), 'trabajar')).toBe(false); });
  it('al empezar solo el jefe de proyecto ve importes, aprueba y emite', () => {
    for (const p of ['importes', 'aprobar', 'emitir', 'reabrir', 'personas'] as const) {
      expect(PERFIL.jefe.permisos).toContain(p);
      for (const q of ['tecnico', 'oficina', 'visor'] as const) expect(PERFIL[q].permisos).not.toContain(p);
    }
  });
  it('no deja aprobar sin ver importes ni inventar permisos', () => {
    expect(revisaMiembro(m())).toBeNull();
    expect(revisaMiembro(m({ permisos: ['aprobar'] }))).toMatch(/importes/);
    expect(revisaMiembro(m({ permisos: ['todo' as never] }))).toBeTruthy();
    expect(revisaMiembro(m({ modulos: ['incidencias', 'incidencias'] }))).toBeTruthy();
  });
});
