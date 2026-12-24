import { describe, expect, it } from 'vitest';
import type { Bloque } from '../../src/comun/fichas.ts';
import { aplica, enRespuesta, ErrorOp, estaFuera, falta, leeBloques, type Datos, type Operacion, type Quien, type TipoOp } from '../../src/comun/operaciones.ts';
import { PERFIL } from '../../src/comun/permisos.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const EN = '2026-12-24T10:00:00.000Z', ANA: Quien = { uid: 'ana', nombre: 'Ana', miembro: { nombre: 'Ana', perfil: 'jefe', activo: true, modulos: ['preventivos'], permisos: PERFIL.jefe.permisos } };
let n = 0;
const op = <T extends TipoOp>(tipo: T, datos: Datos[T]) => ({ id: `op-${++n}-xx`, ap: 'VGO', trabajo: 'trab-1', tipo, datos, momento: EN }) as unknown as Operacion;
const con = (bloques: Bloque[], fotoOpcional = false): Trabajo => aplica(null, op('crear', { modulo: 'preventivos', titulo: 'P', descripcion: '', lugar: '', zona: '', categoria: '', previsto: '2026-12-24', hora: '', tecnicos: {}, ficha: { bloques, importante: '', herramienta: '', color: 'azul', fotoOpcional } }), ANA, EN).trabajo;
const pasa = (t: Trabajo, ...l: Operacion[]) => l.reduce((a, o) => aplica(a, o, ANA, EN).trabajo, t);
const di = (bloque: string, valor: number | string | null, mas: Partial<Datos['responder']> = {}) => op('responder', { bloque, valor, antes: null, ...mas });
const falla = (f: () => unknown): ErrorOp => { try { f(); } catch (e) { return e as ErrorOp; } throw new Error('tenía que fallar'); };
const foto = (id: string, bloque?: string) => op('foto', { foto: id, archivo: `ar-${id}`, tipo: 'image/jpeg', ...(bloque && { bloque }) });
const F: Bloque[] = [
  { id: 'b-temp', clase: 'numero', texto: 'Temperatura', unidad: '°C', min: 50 }, { id: 'b-ok', clase: 'sino', texto: '¿Bien?', malo: 'no', donde: true }, { id: 'b-foto', clase: 'foto', texto: 'Foto del pozo' },
  { id: 'b-modo', clase: 'elige', texto: 'Estado', opciones: ['Bueno', 'Malo'] }, { id: 'b-nota', clase: 'corto', texto: 'Baño' }, { id: 'b-mas', clase: 'largo', texto: '¿Algo más?', opcional: true }, { id: 'b-viejo', clase: 'sino', texto: 'Ya no', oculto: true },
];

describe('rellenar la ficha', () => {
  it('sigue el orden de la ficha y no pide lo opcional ni lo oculto', () => {
    let t = con(F);
    expect(falta(t)).toMatchObject({ que: 'responder', n: 5, bloque: { id: 'b-temp' } });
    t = pasa(t, di('b-temp', 55.5), di('b-ok', 'si'));
    expect(falta(t)).toMatchObject({ que: 'foto', bloque: { id: 'b-foto' } });
    t = pasa(t, foto('foto-1', 'b-foto'), di('b-modo', 'Bueno'), di('b-nota', 'Planta 1'));
    expect(falta(t)).toBeNull();
    expect(pasa(t, op('completar', {})).tecnicos).toEqual({ ana: 'Ana' });
  });
  it('una foto suelta no vale por la del apartado; el motivo de no hacerla, sí', () => {
    const t = pasa(con([F[2]!]), foto('foto-1'));
    expect(falta(t)).toMatchObject({ que: 'foto', bloque: { id: 'b-foto' } });
    expect(falta(pasa(con([F[2]!]), op('sinFoto', { motivo: 'Tapado' })))).toBeNull();
  });
  it('si el tipo no obliga a foto, no se pide', () => { expect(falta(con([], true))).toBeNull(); expect(falta(con([]))).toEqual({ que: 'foto' }); });
  it('N/A cuenta como contestado, no se compara con el límite y solo vale donde tiene sentido', () => {
    const t = pasa(con(F), di('b-temp', null, { na: true }));
    expect(estaFuera(t)).toBe(false);
    expect(enRespuesta(F[0]!, t.respuestas['b-temp'])).toBe('N/A');
    expect(falla(() => pasa(t, di('b-ok', null, { na: true }))).message).toMatch(/N\/A/);
    expect(pasa(t, di('b-temp', 60, { antes: 'N/A' })).respuestas['b-temp']!.valor).toBe(60);
  });
  it('fuera de límite: con motivo, y se ve en la ficha', () => {
    expect(falla(() => pasa(con(F), di('b-temp', 49.9))).message).toMatch(/motivo/);
    const t = pasa(con(F), di('b-temp', 49.9, { motivo: 'Caldera' }));
    expect(estaFuera(t)).toBe(true);
    expect(enRespuesta(F[0]!, t.respuestas['b-temp'])).toBe('49,9 °C. Motivo: Caldera');
    expect(estaFuera(pasa(con(F), di('b-temp', 50)))).toBe(false);
  });
  it('volver a tocar borra la respuesta; el «dónde» se guarda con ella', () => {
    const t = pasa(con(F), di('b-ok', 'no', { donde: 'Aseo 2' }));
    expect(enRespuesta(F[1]!, t.respuestas['b-ok'])).toBe('No, Aseo 2');
    expect(pasa(t, di('b-ok', null, { antes: 'no' })).respuestas).toEqual({});
  });
  it('dos personas contestan distinto a la vez: se avisa; lo mismo, no', () => {
    const t = pasa(con(F), di('b-ok', 'si'));
    expect(falla(() => pasa(t, di('b-ok', 'no'))).conflictos[0]).toMatchObject({ actual: 'si', mio: 'no' });
    expect(aplica(t, di('b-ok', 'si'), ANA, EN).trabajo).toBe(t);
  });
  it('rechaza respuestas que no encajan', () => {
    const t = con(F);
    for (const o of [di('b-ok', 'quizá'), di('b-modo', 'Regular'), di('b-temp', '55'), di('b-temp', Number.NaN), di('b-nada', 'si'), di('b-foto', 'si'), foto('foto-9', 'b-ok')]) expect(falla(() => pasa(t, o)).codigo).toBe('datos');
  });
  it('el material de una ruta guarda dónde se puso', () => { const t = pasa(con([]), op('gastar', { gasto: 'g-1000', nombre: 'Pila', cantidad: 2, lugar: 'Salidas' })); expect(t.materiales['g-1000']).toMatchObject({ lugar: 'Salidas', cantidad: 2 }); });
});
describe('diseñar la ficha', () => {
  it('quita lo que no toca a cada clase', () => { expect(leeBloques([{ id: 'b-1x', clase: 'sino', texto: ' Hola ', unidad: 'cm', min: 3, raro: 1, malo: 'si' } as never])).toEqual([{ id: 'b-1x', clase: 'sino', texto: 'Hola', malo: 'si' }]); });
  it('no deja guardar fichas rotas', () => {
    const malas: unknown[] = [[{ id: 'b-1x', clase: 'numero', texto: '' }], [{ id: 'b-1x', clase: 'numero', texto: 'a', min: 5, max: 2 }], [{ id: 'b-1x', clase: 'elige', texto: 'a', opciones: ['una'] }], [{ id: 'b-1x', clase: 'sino', texto: 'a' }, { id: 'b-1x', clase: 'sino', texto: 'b' }], [{ id: 'b-1x', clase: 'script', texto: 'a' }], 'x', [{ id: 'b-1x', clase: 'numero', texto: 'a', min: '3' }]];
    for (const m of malas) expect(falla(() => leeBloques(m)), JSON.stringify(m)).toBeInstanceOf(ErrorOp);
  });
});
