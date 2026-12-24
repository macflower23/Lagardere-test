import { describe, expect, it } from 'vitest';
import { gasto, nivelUso, type Medida } from '../../src/comun/tipos.ts';
import { deLaBase, deLasFotos } from '../../src/servidor/uso.ts';

const da = (status: number, d: unknown, vistas: string[] = []) => async (url: string) => { vistas.push(url); return { ok: status === 200, status, json: async () => d }; };
const m = (usado: number, tope = 100, mal = ''): Medida => ({ id: 'lecturas', usado, tope, mal });

describe('uso de los tramos gratuitos', () => {
  it('avisa al 60 % y urge al 80 %', () => expect([59, 60, 79, 80, 130].map((x) => nivelUso(m(x)))).toEqual(['', 'ambar', 'ambar', 'rojo', 'rojo']));
  it('lo que no se ha medido no tiene porcentaje', () => { expect(gasto(m(0, 0, 'Falta el permiso'))).toBeNull(); expect(gasto(m(0))).toBe(0); });
  it('suma las últimas 24 horas de la base', async () => {
    const v: string[] = [], t = Date.parse('2026-12-24T02:15:00Z');
    expect(await deLaBase('lecturas', 'x-test', 't', t, da(200, { timeSeries: [{ points: [{ value: { int64Value: '1200' } }, { value: { int64Value: '34' } }] }] }, v))).toBe(1234);
    const q = new URL(v[0]!).searchParams;
    expect(q.get('filter')).toContain('document/read_ops_count'); expect(q.get('interval.startTime')).toBe('2026-12-23T02:15:00.000Z');
    expect(await deLaBase('escrituras', 'x-test', 't', t, da(200, {}))).toBe(0);
  });
  it('sin permiso lo dice, no da cero', async () => { await expect(deLaBase('lecturas', 'x-test', 't', 0, da(403, {}))).rejects.toThrow(/permiso/); });
  it('fotos: créditos gastados y tope', async () => {
    const c = { nube: 'n', clave: '1', secreto: 's' };
    expect(await deLasFotos(c, da(200, { credits: { usage: 3.5, limit: 25 } }))).toEqual({ usado: 3.5, tope: 25 });
    await expect(deLasFotos(c, da(200, { plan: 'Free' }))).rejects.toThrow(/no ha dado/);
  });
});
