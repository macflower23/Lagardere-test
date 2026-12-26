import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Cola, Rechazo, Temporal, type Enviar } from '../../src/app/cola.ts';
import type { Operacion } from '../../src/comun/operaciones.ts';

let n = 0, base = '';
const abiertas: Cola[] = [];
const nueva = (enviar: Enviar, uid = 'ana', nombre = base) => { const c = new Cola(uid, enviar, undefined, undefined, nombre); abiertas.push(c); return c; };
const op = (tipo = 'comentar', trabajo = 't-1') => ({ id: `op-${++n}`, ap: 'VGO', trabajo, tipo, datos: {}, momento: '2026-12-24T10:00:00Z' }) as unknown as Operacion;
const foto = (id = 'ar-1') => ({ id, tipo: 'image/jpeg', bytes: new Uint8Array([1, 2, 3]).buffer });
const espera = (f: () => void) => vi.waitFor(f, { timeout: 3000 });
const base1 = () => { base = `b${++n}`; };
afterEach(async () => { for (const c of abiertas.splice(0)) await c.cierra(); });

describe('cola sin cobertura', () => {
  it('al meter algo, la app ya lo tiene en su lista cuando sigue con lo siguiente', async () => {
    base1();
    let visto: string[] = [];
    const c: Cola = new Cola('ana', async () => { throw new Temporal(); }, async () => { const l = await c.lista(); await new Promise((f) => setTimeout(f, 20)); visto = l.map((x) => x.op.tipo); }, undefined, base);
    abiertas.push(c);
    await c.mete(op('crear'));
    expect(visto).toEqual(['crear']);
    await c.mete(op('foto'), foto());
    expect(visto).toEqual(['crear', 'foto']);
  });
  it('sin red no se pierde nada, ni cerrando la app; al volver sale todo en orden', async () => {
    base1();
    const a = nueva(async () => { throw new Temporal(); }), ops = [op(), op('foto'), op('completar')];
    await a.mete(ops[0]!); await a.mete(ops[1]!, foto()); await a.mete(ops[2]!);
    await a.procesa();
    expect(await a.lista()).toHaveLength(3);
    await a.cierra(); // se cierra la app
    const llegan: string[] = [], pesos: (number | undefined)[] = [];
    const b = nueva(async (e, f) => { llegan.push(e.op.id); pesos.push(f?.bytes.byteLength); return { version: 1 }; });
    await b.procesa();
    expect(llegan).toEqual(ops.map((o) => o.id));
    expect(pesos).toEqual([undefined, 3, undefined]);
    expect(await b.lista()).toHaveLength(0);
    expect(await b.archivo('ar-1')).toBeUndefined();
  });
  it('si se corta después de que el servidor lo reciba, se repite con el mismo identificador', async () => {
    base1();
    const llegan: string[] = [];
    let corta = true;
    const c = nueva(async (e) => { llegan.push(e.op.id); if (corta) { corta = false; throw new Temporal('sin respuesta'); } return { version: 1 }; });
    const o = op();
    await c.mete(o); await c.procesa();
    expect(await c.lista()).toHaveLength(1);
    await c.procesa();
    expect(llegan).toEqual([o.id, o.id]);
    expect(await c.lista()).toHaveLength(0);
  });
  it('al volver la red, lo que falló sin ella ya no hace esperar', async () => {
    base1();
    let cae = 5, van = 0;
    const c = nueva(async () => { van++; if (cae-- > 0) throw new Temporal('sin red'); return { version: 1 }; });
    // El aparato sin red: se intenta, pero no cuenta como fallo del servidor
    vi.stubGlobal('navigator', { onLine: false });
    try {
      await c.mete(op());
      for (let i = 0; i < 4; i++) { await c.procesa(); await c.procesa(); if (cae <= 1) break; }
      expect((await c.lista())[0]).toMatchObject({ estado: 'espera', intentos: 0 });
    } finally { vi.unstubAllGlobals(); }
    // Vuelve y el primer intento falla: el segundo sale solo en dos o tres segundos, no en minutos
    const antes = van;
    cae = 1;
    await c.procesa(true);
    expect((await c.lista())[0]).toMatchObject({ intentos: 1 });
    await espera(async () => expect(await c.lista()).toHaveLength(0));
    expect(van - antes).toBe(2);
  });
  it('un fallo desconocido cuenta como temporal: nunca borra', async () => {
    base1();
    const c = nueva(async () => { throw new TypeError('algo raro'); });
    await c.mete(op(), foto()); await c.procesa();
    expect((await c.lista())[0]).toMatchObject({ estado: 'espera', intentos: expect.any(Number) });
    expect(await c.archivo('ar-1')).toBeDefined();
  });
  it('lo rechazado queda a la vista con su motivo y no frena lo demás', async () => {
    base1();
    const bien: string[] = [];
    let deja = false;
    const c = nueva(async (e) => { if (e.op.trabajo === 't-malo' && !deja) throw new Rechazo('Ya no tienes permiso'); bien.push(e.op.trabajo); return { version: 1 }; });
    await c.mete(op('foto', 't-malo'), foto()); await c.mete(op('comentar', 't-bueno'));
    await espera(() => expect(bien).toEqual(['t-bueno']));
    await c.procesa();
    expect(await c.lista()).toMatchObject([{ estado: 'rechazado', mensaje: 'Ya no tienes permiso' }]);
    expect(await c.archivo('ar-1')).toBeDefined(); // la foto sigue
    deja = true;
    await c.reintenta('t-malo'); await c.procesa();
    expect(await c.lista()).toHaveLength(0);
    expect(bien).toEqual(['t-bueno', 't-malo']);
  });
  it('si no se pudo crear el trabajo, lo suyo espera', async () => {
    base1();
    const van: string[] = [];
    const c = nueva(async (e) => { van.push(`${e.op.trabajo}:${e.op.tipo}`); if (e.op.tipo === 'crear') throw new Rechazo('Falta el título'); return { version: 1 }; });
    await c.mete(op('crear', 't-n')); await c.mete(op('comentar', 't-n')); await c.mete(op('comentar', 't-x'));
    await espera(() => expect(van).toContain('t-x:comentar')); await c.procesa();
    expect(van).not.toContain('t-n:comentar');
    expect(await c.lista()).toHaveLength(2);
  });
  it('cada persona ve y envía solo lo suyo en un móvil compartido', async () => {
    base1();
    const a = nueva(async () => { throw new Temporal(); }, 'ana'), van: string[] = [], b = nueva(async (e) => { van.push(e.uid); return { version: 1 }; }, 'blas');
    await a.mete(op()); await b.mete(op()); await b.procesa();
    expect(van).toEqual(['blas']);
    expect(await a.lista()).toHaveLength(1);
  });
  it('muchas pulsaciones a la vez: cada envío sale una sola vez', async () => {
    base1();
    const van: string[] = [];
    const c = nueva(async (e) => { await new Promise((r) => setTimeout(r, 1)); van.push(e.op.id); return { version: 1 }; });
    await Promise.all(Array.from({ length: 25 }, async () => { await c.mete(op()); void c.procesa(); }));
    await espera(() => expect(van).toHaveLength(25)); await c.procesa();
    expect(new Set(van).size).toBe(25);
    expect(await c.lista()).toHaveLength(0);
  });
  it('lo que se deshace no sale, aunque coincida con un envío', async () => {
    for (let i = 0; i < 30; i++) {
      base1();
      const van: string[] = [], c = nueva(async (e) => { van.push(e.op.id); return { version: 1 }; }), o = op();
      const puesto = c.mete(o);
      if (i % 3) await puesto;
      for (let k = 0; k < i % 7; k++) await Promise.resolve();
      const quitado = await c.retira(o.id);
      await puesto; await c.procesa(); await c.procesa();
      expect(van).toEqual(quitado ? [] : [o.id]);
    }
  });
  it('deshacer quita lo que no ha salido, y no lo que va de camino', async () => {
    base1();
    let suelta!: () => void;
    const c = nueva((e) => (e.op.tipo === 'completar' ? new Promise((r) => { suelta = () => r({ version: 2 }); }) : Promise.reject(new Temporal())));
    const o = op('completar');
    await c.mete(o);
    await espera(() => expect(suelta).toBeTypeOf('function'));
    expect(await c.retira(o.id)).toBe(false);
    suelta();
    await espera(async () => expect(await c.lista()).toHaveLength(0));
    const p = op();
    await c.mete(p);
    await espera(async () => expect(await c.retira(p.id)).toBe(true));
    expect(await c.lista()).toHaveLength(0);
  });
});
