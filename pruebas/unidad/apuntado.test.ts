import { describe, expect, it } from 'vitest';
import { apuntado, caben, enMensajes, seguira } from '../../src/app/pantallas/config/apuntado.ts';
import { aplica, type Datos, type Operacion, type Quien, type TipoOp } from '../../src/comun/operaciones.ts';
import { casillas, type Bloque } from '../../src/comun/fichas.ts';
import { PERFIL } from '../../src/comun/permisos.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const EN = '2026-12-24T10:00:00.000Z';
let n = 0;
const op = <T extends TipoOp>(tipo: T, datos: Datos[T]) => ({ id: `op-${++n}-xx`, ap: 'VGO', trabajo: 'trab-1', tipo, datos, momento: EN }) as unknown as Operacion;
const q = (uid: string, perfil: 'tecnico' | 'jefe' = 'tecnico'): Quien => ({ uid, nombre: uid, miembro: { nombre: uid, perfil, activo: true, modulos: ['incidencias', 'preventivos'], permisos: PERFIL[perfil].permisos } });
const ANA = q('ana'), BLAS = q('blas'), JEFE = q('jefe', 'jefe');
const B: Bloque[] = [{ id: 'temp', clase: 'numero', texto: 'Temperatura', unidad: '°C' }, { id: 'tab', clase: 'tabla', texto: 'Puestos', filas: [{ id: 'p1', a: 'Puesto 1' }], columnas: [{ id: 'alt', clase: 'numero', texto: 'Altura', unidad: 'cm' }] }];
const nuevo = (): Trabajo => aplica(null, op('crear', { modulo: 'incidencias', titulo: 'Grifo', descripcion: '', lugar: 'Aseo', zona: '', categoria: '', previsto: '2026-12-24', hora: '', tecnicos: {} }), JEFE, EN).trabajo;
const hecho = (t: Trabajo) => aplica(aplica(t, op('sinFoto', { motivo: 'Sin cámara' }), BLAS, EN).trabajo, op('completar', {}), BLAS, EN).trabajo;
const parte = (cambios: object) => op('parte', { cambios, antes: {} } as unknown as Datos['parte']);

describe('lo que no ha llegado a la ficha', () => {
  it('se lee entero: nota, horas, material, respuestas y casillas', () => {
    const t = { ...nuevo(), bloques: B }, l = [parte({ informe: 'Falta el cuadro', horaInicio: '08:00' }), op('gastar', { gasto: 'gas-1', nombre: 'Tubo LED', cantidad: 2, lugar: '' } as unknown as Datos['gastar']), op('responder', { bloque: 'temp', valor: 55, antes: null, motivo: '' }), op('tabla', { bloque: 'tab', cambios: { [casillas(B[1]!)[0]!.k]: { valor: 12, antes: null } } } as unknown as Datos['tabla'])].flatMap((o) => apuntado(t, o)), en = Object.fromEntries(l);
    expect(en).toMatchObject({ Nota: 'Falta el cuadro', 'Hora de inicio': '08:00', Material: '2 × Tubo LED' });
    expect(en.Temperatura).toMatch(/^55/);
    expect(en['Puesto 1, altura']).toBe('12 cm');
  });
  it('sin el trabajo delante tampoco se pierde', () => {
    expect(apuntado(null, op('responder', { bloque: 'temp', valor: 55, antes: null, motivo: 'Se midió dos veces' }))).toEqual([['Respuesta', '55. Motivo: Se midió dos veces']]);
    expect(apuntado(null, parte({ informe: '' }))).toEqual([['Nota', 'Vacío']]);
  });
  it('en mensajes de 2000 letras como mucho, sin perder ninguna', () => {
    const largo = 'x'.repeat(4500), l = enMensajes(null, [parte({ informe: largo, horaInicio: '08:00' })]);
    expect(l.length).toBeGreaterThan(2);
    expect(Math.max(...l.map((x) => x.length))).toBeLessThanOrEqual(2000);
    expect(l.join('').match(/x/g)).toHaveLength(4500);
    expect(l.join('\n')).toContain('Hora de inicio: 08:00');
    expect(enMensajes(null, [op('foto', { foto: 'f', archivo: 'a', tipo: 'image/jpeg' } as Datos['foto'])])).toEqual([]);
  });
  it('cerrado por otro no cabe, pero su mensaje sí; reabierto, cabe todo', () => {
    const t = nuevo(), c = hecho(t), ops = [parte({ informe: 'Falta el cuadro' }), op('estado', { estado: 'curso', antes: 'previsto', motivo: '' } as unknown as Datos['estado'])];
    expect(c.estado).toBe('completado');
    expect(caben(c, ops, ANA)).toBe(0);
    expect(aplica(c, op('comentar', { comentario: 'com-1', texto: enMensajes(c, ops)[0]! }), ANA, EN).trabajo.comentarios['com-1']!.texto).toContain('Falta el cuadro');
    expect(caben(t, [...ops, op('sinFoto', { motivo: 'Sin cámara' }), op('completar', {})], ANA)).toBe(4);
  });
  it('reconoce lo que no cambia por insistir', () => {
    for (const m of ['Este trabajo está dado de baja', 'Ya lo completó Marta Souto', 'Está en la certificación de diciembre. Hay que reabrirla antes', 'No tienes permiso para hacer esto']) expect(seguira(m)).toBe(true);
    for (const m of ['Falta un dato', '', undefined]) expect(seguira(m)).toBe(false);
  });
});
