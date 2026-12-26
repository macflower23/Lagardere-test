import { describe, expect, it } from 'vitest';
import { aplica, conPendientes, ErrorOp, estaAtrasado, falta, fotosDe, type Datos, type Operacion, type Quien, type TipoOp } from '../../src/comun/operaciones.ts';
import { pasoA } from '../../src/comun/plan.ts';
import type { Bloque } from '../../src/comun/fichas.ts';
import { PERFIL, type Perfil } from '../../src/comun/permisos.ts';
import type { Trabajo } from '../../src/comun/tipos.ts';

const EN = '2026-12-24T10:00:00.000Z';
let n = 0;
const op = <T extends TipoOp>(tipo: T, datos: Datos[T], momento = EN) => ({ id: `op-${++n}-xx`, ap: 'VGO', trabajo: 'trab-1', tipo, datos, momento }) as unknown as Operacion;
const q = (uid: string, perfil: Perfil = 'tecnico', modulos = ['incidencias', 'preventivos'] as Quien['miembro'] extends null ? never : ('incidencias' | 'preventivos')[]): Quien =>
  ({ uid, nombre: uid, miembro: { nombre: uid, perfil, activo: true, modulos, permisos: PERFIL[perfil].permisos } });
const ANA = q('ana'), BLAS = q('blas'), JEFE = q('jefe', 'jefe'), VISOR = q('visor', 'visor');
const nuevo = (c: Partial<Datos['crear']> = {}): Trabajo => aplica(null, op('crear', { modulo: 'incidencias', titulo: 'Grifo', descripcion: '', lugar: 'Aseo', zona: '', categoria: '', previsto: '2026-12-24', hora: '', tecnicos: {}, ...c }), JEFE, EN).trabajo;
const pasa = (t: Trabajo, ...l: [Operacion, Quien][]) => l.reduce((a, [o, w]) => aplica(a, o, w, EN).trabajo, t);
const falla = (f: () => unknown): ErrorOp => { try { f(); } catch (e) { return e as ErrorOp; } throw new Error('tenía que fallar'); };
const ficha = (...bloques: Bloque[]) => ({ bloques, importante: '', herramienta: '', color: 'azul' as const, fotoOpcional: false });
const num = (id: string, texto: string, mas: Partial<Bloque> = {}): Bloque => ({ id, clase: 'numero', texto, ...mas });
const mide = (bloque: string, valor: number, antes: number | null = null, motivo = '') => op('responder', { bloque, valor, antes, motivo });
const foto = (id = 'foto-1') => op('foto', { foto: id, archivo: `ar-${id}`, tipo: 'image/jpeg' });

describe('trabajar a la vez sin pisarse', () => {
  it('fotos, mensajes y medidas de dos personas se conservan', () => {
    const t = pasa(nuevo({ ficha: ficha(num('temp', 'Temperatura'), num('pres', 'Presión')) }),
      [foto('foto-a'), ANA], [foto('foto-b'), BLAS], [op('comentar', { comentario: 'com-1', texto: 'Uno' }), ANA], [op('comentar', { comentario: 'com-2', texto: 'Dos' }), BLAS],
      [mide('temp', 55), ANA], [mide('pres', 3.2), BLAS]);
    expect(fotosDe(t)).toHaveLength(2);
    expect(Object.keys(t.comentarios)).toEqual(['com-1', 'com-2']);
    expect([t.respuestas.temp!.valor, t.respuestas.pres!.valor]).toEqual([55, 3.2]);
  });
  it('campos distintos: valen los dos cambios', () => {
    const t = nuevo(), a = op('editar', { cambios: { lugar: 'Puerta 4' }, antes: { lugar: 'Aseo' } }), b = op('editar', { cambios: { titulo: 'Grifo roto' }, antes: { titulo: 'Grifo' } });
    expect(pasa(t, [a, JEFE], [b, JEFE])).toMatchObject({ lugar: 'Puerta 4', titulo: 'Grifo roto' });
  });
  it('el mismo campo: no se pisa y se enseñan los dos valores', () => {
    const t = pasa(nuevo(), [op('editar', { cambios: { lugar: 'Puerta 4' }, antes: { lugar: 'Aseo' } }), JEFE]);
    const e = falla(() => pasa(t, [op('editar', { cambios: { lugar: 'Puerta 5' }, antes: { lugar: 'Aseo' } }), q('otra', 'oficina')]));
    expect(e.codigo).toBe('conflicto');
    expect(e.conflictos[0]).toMatchObject({ campo: 'lugar', actual: 'Puerta 4', mio: 'Puerta 5', por: 'jefe' });
  });
  it('un choque nombra a quien cambió ese dato, no a quien tocó el trabajo el último', () => {
    // Marta lo deja sin material; Neus, que estaba sin red, envía antes su nota y luego su estado.
    const t0 = pasa(nuevo(), [op('estado', { estado: 'material', antes: 'previsto', motivo: 'Hilo' }), q('marta')]), nota = op('parte', { cambios: { informe: 'Medio camino' }, antes: { informe: '' } }), curso = op('estado', { estado: 'curso', antes: 'previsto' });
    const t = pasa(t0, [nota, q('neus')]), e = falla(() => pasa(t, [curso, q('neus')]));
    expect(t.cambiado.nombre).toBe('neus');
    expect(e.message).toBe('marta lo ha dejado en «Sin material»');
    expect(e.conflictos[0]).toMatchObject({ campo: 'estado', por: 'marta' });
    // Lo mismo con la nota, los datos y el día en que se hizo.
    expect(falla(() => pasa(pasa(t, [foto(), JEFE]), [op('parte', { cambios: { informe: 'Otra' }, antes: { informe: '' } }), BLAS])).conflictos[0]!.por).toBe('neus');
    const d = pasa(nuevo(), [op('editar', { cambios: { lugar: 'Puerta 4' }, antes: { lugar: 'Aseo' } }), JEFE], [op('editar', { cambios: { titulo: 'Roto' }, antes: { titulo: 'Grifo' } }), q('ofi', 'oficina')]), c = falla(() => pasa(d, [op('editar', { cambios: { lugar: 'Puerta 5', titulo: 'Fuga' }, antes: { lugar: 'Aseo', titulo: 'Grifo' } }), q('ofi', 'oficina')]));
    expect(c.conflictos.map((x) => [x.campo, x.por]).sort()).toEqual([['lugar', 'jefe'], ['titulo', 'ofi']]);
    expect(c.message).toMatch(/^(jefe y ofi|ofi y jefe) han cambiado lo mismo mientras tanto$/);
    // De lo guardado antes no se sabe quién fue: no se inventa.
    const { tocado: _, ...viejo } = t, v = falla(() => pasa(viejo, [curso, q('neus')]));
    expect([v.message, v.conflictos[0]!.por]).toEqual(['Otra persona lo ha dejado en «Sin material»', 'otra persona']);
  });
  it('la misma medida con otro valor: avisa', () => {
    const t = pasa(nuevo({ ficha: ficha(num('temp', 'Temperatura')) }), [mide('temp', 55), ANA]);
    expect(falla(() => pasa(t, [mide('temp', 56), BLAS])).codigo).toBe('conflicto');
    expect(pasa(t, [mide('temp', 56, 55), BLAS]).respuestas.temp!.valor).toBe(56);
  });
  it('completar dos veces: queda la primera y la segunda va al historial', () => {
    const t = pasa(nuevo(), [foto(), ANA], [op('completar', {}), ANA]), r = aplica(t, op('completar', {}), BLAS, EN);
    expect(r.trabajo).toBe(t);
    expect(r.trabajo.completado!.nombre).toBe('ana');
    expect(r.cambios[0]!.despues).toBe('blas');
  });
  it('repetir una foto o un mensaje no lo duplica', () => { const f = foto(), t = pasa(nuevo(), [f, ANA]); expect(aplica(t, f, ANA, EN)).toEqual({ trabajo: t, cambios: [] }); });
});

describe('completar', () => {
  it('pide foto o motivo y, después, lo que falta de la ficha en su orden', () => {
    let t = nuevo({ modulo: 'preventivos', ficha: ficha({ id: 'pila', clase: 'comprobar', texto: 'Pilas' }, num('temp', 'Temperatura', { min: 50 })) });
    expect(falta(t)?.que).toBe('foto');
    expect(falla(() => pasa(t, [op('completar', {}), ANA])).message).toMatch(/foto/);
    t = pasa(t, [op('sinFoto', { motivo: 'Sin luz' }), ANA]);
    expect(falta(t)).toMatchObject({ que: 'responder', n: 2, bloque: { id: 'pila' } });
    t = pasa(t, [op('responder', { bloque: 'pila', valor: 'mal', antes: null }), ANA]);
    expect(falta(t)).toMatchObject({ que: 'responder', n: 1, bloque: { id: 'temp' } });
    expect(falla(() => pasa(t, [mide('temp', 46.7), ANA])).message).toMatch(/motivo/);
    t = pasa(t, [mide('temp', 46.7, null, 'Caldera en rearme'), ANA]);
    expect(falta(t)).toBeNull();
    t = pasa(t, [op('completar', {}), ANA]);
    expect(t).toMatchObject({ estado: 'completado', abierto: false, cerrado: '2026-12-24' });
  });
  it('hecho sin cobertura: vale el día en que se hizo, no el del envío', () => {
    const t = pasa(nuevo(), [foto(), ANA]), r = aplica(t, op('completar', {}, '2026-12-22T09:00:00.000Z'), ANA, EN).trabajo;
    expect(r.completado).toMatchObject({ dia: '2026-12-22', movil: '2026-12-22T09:00:00.000Z', en: EN });
  });
  it('un reloj adelantado o disparatado no decide la fecha', () => {
    const t = pasa(nuevo(), [foto(), ANA]);
    for (const m of ['2027-05-01T00:00:00Z', '2020-01-01T00:00:00Z']) expect(aplica(t, op('completar', {}, m), ANA, EN).trabajo.completado!.dia).toBe('2026-12-24');
  });
  it('deshacer: quien lo completó, el mismo día', () => {
    const t = pasa(nuevo(), [foto(), ANA], [op('completar', {}), ANA]), re = (m = EN) => op('reabrir', { motivo: 'Deshacer' }, m);
    const r = pasa(t, [re(), ANA]);
    expect(r).toMatchObject({ estado: 'previsto', abierto: true });
    expect(r.completado ?? r.cerrado).toBeUndefined();
    expect(falla(() => pasa(t, [re(), BLAS])).codigo).toBe('permiso');
    expect(falla(() => aplica(t, re('2026-12-25T10:00:00Z'), ANA, '2026-12-25T10:00:00Z')).codigo).toBe('permiso');
    expect(pasa(t, [re(), JEFE]).abierto).toBe(true);
    // Apuntado en otro día, también: cuenta cuándo se tocó
    const ayer = { ...t, cerrado: '2026-12-23', completado: { ...t.completado!, dia: '2026-12-23' } };
    expect(pasa(ayer, [re(), ANA]).abierto).toBe(true);
    expect(falla(() => aplica(ayer, re('2026-12-25T10:00:00Z'), ANA, '2026-12-25T10:00:00Z')).codigo).toBe('permiso');
  });
  it('deshacer lo deja como estaba: sin día apuntado y sin técnico; lo de otra persona no se toca', () => {
    const libre = { ...nuevo(), tecnicos: {} }, des = (hecho: string, l = true) => op('reabrir', { motivo: 'Deshacer', deshacer: { hecho, libre: l } }), t = pasa(libre, [foto(), ANA], [op('completar', {}), ANA]);
    expect(Object.keys(t.tecnicos)).toEqual([ANA.uid]);
    const r = pasa(t, [des(''), ANA]);
    expect(r).toMatchObject({ estado: 'previsto', abierto: true, tecnicos: {} });
    expect(r.hecho ?? r.completado ?? r.cerrado).toBeUndefined();
    // Y al completarlo otro día vale ese día, no el del toque.
    expect(aplica(r, op('completar', {}, '2026-12-29T09:00:00.000Z'), ANA, '2026-12-29T09:00:00.000Z').trabajo.completado!.dia).toBe('2026-12-29');
    // El que ya llevaba día apuntado lo recupera; un técnico no puede poner otro.
    expect(pasa(t, [des('2026-12-01'), JEFE]).hecho).toBe('2026-12-01');
    expect(pasa(t, [des('2026-12-01'), ANA]).hecho).toBe(t.completado!.dia);
    const dos = pasa({ ...nuevo(), tecnicos: { ana: 'Ana', blas: 'Blas' } }, [foto(), ANA], [op('completar', {}), ANA]);
    expect(Object.keys(pasa(dos, [des(''), ANA]).tecnicos)).toEqual(['ana', 'blas']);
    expect(Object.keys(pasa(t, [des('', false), ANA]).tecnicos)).toEqual([ANA.uid]);
  });
  it('reabrir para corregir no le cambia la fecha, salvo que se diga', () => {
    const t = pasa(nuevo(), [foto(), ANA]), h = aplica(t, op('completar', {}, '2026-12-22T09:00:00.000Z'), ANA, EN).trabajo, r = pasa(h, [op('reabrir', { motivo: 'Faltaba un dato' }), JEFE]);
    expect(r.hecho).toBe('2026-12-22');
    expect(pasa(r, [op('completar', {}), ANA])).toMatchObject({ cerrado: '2026-12-22', completado: { dia: '2026-12-22' } });
    expect(pasa(r, [op('completar', { dia: '2026-12-24' }), ANA]).cerrado).toBe('2026-12-24');
    expect(falla(() => pasa(r, [op('completar', { dia: '2026-12-20' }), ANA])).codigo).toBe('datos');
  });
  it('completado, ya no cambia de estado ni de medida', () => { const t = pasa(nuevo(), [foto(), ANA], [op('completar', {}), ANA]); expect(falla(() => pasa(t, [op('estado', { estado: 'curso', antes: 'previsto' }), BLAS])).message).toMatch(/ana/); });
});

describe('permisos en cada operación', () => {
  it('quien solo mira no cambia nada', () => { for (const o of [foto(), op('completar', {}), op('comentar', { comentario: 'com-1', texto: 'x' }), op('estado', { estado: 'curso', antes: 'previsto' })]) expect(falla(() => pasa(nuevo(), [o, VISOR])).codigo).toBe('permiso'); });
  it('el técnico no planifica, pero sí avisa', () => {
    expect(falla(() => pasa(nuevo(), [op('editar', { cambios: { titulo: 'X' }, antes: { titulo: 'Grifo' } }), ANA])).codigo).toBe('permiso');
    expect(falla(() => pasa(nuevo(), [op('baja', { motivo: 'x' }), ANA])).codigo).toBe('permiso');
    const crea = (modulo: 'incidencias' | 'preventivos', tecnicos = {}) => aplica(null, op('crear', { modulo, titulo: 'Fuga', descripcion: '', lugar: '', zona: '', categoria: '', previsto: '2026-12-24', hora: '', tecnicos }), ANA, EN);
    expect(crea('incidencias').trabajo.creado.por).toBe('ana');
    expect(falla(() => crea('preventivos')).codigo).toBe('permiso');
    expect(falla(() => crea('incidencias', { blas: 'Blas' })).codigo).toBe('permiso');
  });
  it('sin el módulo, ni se toca', () => expect(falla(() => pasa(nuevo({ modulo: 'preventivos' }), [foto(), q('eva', 'tecnico', ['incidencias'])])).codigo).toBe('permiso'));
  it('cada cual borra lo suyo; la oficina, todo', () => {
    const t = pasa(nuevo(), [foto(), ANA], [op('comentar', { comentario: 'com-1', texto: 'Hola' }), ANA]);
    expect(falla(() => pasa(t, [op('quitarFoto', { foto: 'foto-1' }), BLAS])).codigo).toBe('permiso');
    expect(falla(() => pasa(t, [op('borrarComentario', { comentario: 'com-1' }), BLAS])).codigo).toBe('permiso');
    const r = pasa(t, [op('quitarFoto', { foto: 'foto-1' }), JEFE], [op('borrarComentario', { comentario: 'com-1' }), JEFE]);
    expect(fotosDe(r)).toHaveLength(0);
    expect(r.comentarios['com-1']!.texto).toBe('Hola'); // sigue guardado, con quién lo quitó
    expect(r.comentarios['com-1']!.baja!.por).toBe('jefe');
  });
});

describe('datos que llegan mal', () => {
  it('se rechazan sin romper nada', () => {
    const t = nuevo();
    const malas: Operacion[] = [op('editar', { cambios: { previsto: '2026-02-30' }, antes: { previsto: t.previsto } }), op('editar', { cambios: { estado: 'completado' } as never, antes: {} }), op('editar', { cambios: { titulo: ' ' }, antes: { titulo: 'Grifo' } }),
      op('editar', { cambios: { titulo: 'x'.repeat(500) }, antes: { titulo: 'Grifo' } }), op('estado', { estado: 'completado' as never, antes: 'previsto' }), op('estado', { estado: 'noaplica', antes: 'previsto' }), op('comentar', { comentario: 'com-1', texto: '  ' }), op('comentar', { comentario: '__proto__' as string, texto: 'x' }),
      op('foto', { foto: 'foto-1', archivo: 'ar-1x', tipo: 'text/html' }), mide('nada', 1), op('inventada' as never, {} as never)];
    for (const o of malas) { const e = falla(() => aplica(t, o, JEFE, EN)); expect(e, JSON.stringify(o.datos)).toBeInstanceOf(ErrorOp); }
  });
});

describe('lo pendiente se ve encima', () => {
  it('aplica en orden y salta lo que ya no encaja', () => {
    const t = nuevo(), r = conPendientes(t, [foto(), op('editar', { cambios: { titulo: 'X' }, antes: { titulo: 'Grifo' } }), op('completar', {})], ANA)!;
    expect(r).toMatchObject({ titulo: 'Grifo', estado: 'completado' });
    expect(t.estado).toBe('previsto');
  });
});

describe('un trabajo sin fecha', () => {
  it('no cuenta como atrasado hasta que se le pone una y se pasa', () => {
    const t = { ...nuevo({ previsto: '2026-01-02' }), sinFecha: true };
    expect(estaAtrasado(t, '2026-12-24')).toBe(false);
    const r = aplica(t, op('editar', { cambios: { previsto: '2026-12-20' }, antes: { previsto: '2026-01-02' } }), JEFE, EN);
    expect(r.cambios[0]!.antes).toBe('Sin fecha');
    expect(r.trabajo.sinFecha).toBe(false);
    expect(estaAtrasado(r.trabajo, '2026-12-24')).toBe(true);
  });
  it('sin día, a mañana y deshecho: otra vez sin día', () => {
    const t = { ...nuevo({ previsto: '2026-10-28', tecnicos: {} }), sinFecha: true }, { ida, vuelta } = pasoA(t, '2026-12-27'), a = aplica(t, op('editar', ida), JEFE, EN).trabajo, r = aplica(a, op('editar', vuelta), JEFE, EN);
    expect(a).toMatchObject({ previsto: '2026-12-27', sinFecha: false });
    expect(r.trabajo).toMatchObject({ previsto: '2026-10-28', sinFecha: true });
    expect(r.cambios).toEqual([{ campo: 'Previsto', antes: '27/12/2026', despues: 'Sin fecha' }]);
    // Quien no lo conozca hace lo de siempre: vuelve la fecha y no falla
    const { sinFecha: _, ...viejo } = vuelta;
    expect(aplica(a, op('editar', viejo), JEFE, EN).trabajo).toMatchObject({ previsto: '2026-10-28', sinFecha: false });
  });
  it('ponerle el mismo día que llevaba guardado también es ponérselo, y se deshace', () => {
    const t = { ...nuevo({ previsto: '2026-12-24', tecnicos: {} }), sinFecha: true }, { ida, vuelta } = pasoA(t, '2026-12-24'), a = aplica(t, op('editar', ida), JEFE, EN).trabajo;
    expect(a.sinFecha).toBe(false);
    expect(aplica(a, op('editar', vuelta), JEFE, EN).trabajo.sinFecha).toBe(true);
  });
  it('nadie deja sin día algo que siempre lo ha tenido, ni lo ya cerrado', () => {
    const mueve = op('editar', { cambios: { previsto: '2026-12-20' }, antes: { previsto: '2026-01-02' }, sinFecha: true }), t = nuevo({ previsto: '2026-01-02' });
    expect(aplica(t, mueve, JEFE, EN).trabajo.sinFecha).toBeUndefined();
    expect(aplica({ ...t, sinFecha: false, abierto: false, estado: 'completado' }, mueve, JEFE, EN).trabajo.sinFecha).toBe(false);
  });
});
