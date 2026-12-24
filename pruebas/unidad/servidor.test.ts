import { describe, expect, it } from 'vitest';
import { cifra, codigo, compruebaCodigo, compruebaPin, descifra, guardaPin, pasoDe, pinFlojo } from '../../src/servidor/claves.ts';
import { lee } from '../../src/servidor/entorno.ts';

describe('claves', () => {
  it('código de un solo uso, con los valores de la norma RFC 6238', () => {
    const s = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    for (const [t, c] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [2000000000, '279037']] as const) expect(codigo(s, pasoDe(t * 1000))).toBe(c);
    const p = compruebaCodigo(s, '287082', 0, 59_000)!;
    expect(p).toBe(1);
    expect(compruebaCodigo(s, '287082', p, 59_000)).toBeNull(); // no vale dos veces
    expect(compruebaCodigo(s, '287082', 0, 200_000)).toBeNull(); // caducado
  });
  it('el PIN no se guarda legible y depende de la clave del servidor', async () => {
    const g = await guardaPin('274915', 'a'.repeat(32));
    expect(JSON.stringify(g)).not.toContain('274915');
    expect(await compruebaPin('274915', g, 'a'.repeat(32))).toBe(true);
    expect(await compruebaPin('274916', g, 'a'.repeat(32))).toBe(false);
    expect(await compruebaPin('274915', g, 'b'.repeat(32))).toBe(false);
  });
  it('rechaza PIN evidentes', () => { for (const p of ['000000', '123456', '654321', '121212', '123123', '12345', 'abcdef']) expect(pinFlojo(p), p).toBeTruthy(); expect(pinFlojo('274915')).toBeNull(); });
  it('cifra y descifra; si se toca, falla', () => { const c = cifra('secreto ñ', 'k'); expect(descifra(c, 'k')).toBe('secreto ñ'); expect(() => descifra(c, 'otra')).toThrow(); });
});
describe('cada entorno con lo suyo', () => {
  const K = 'x'.repeat(32), emu = { FIRESTORE_EMULATOR_HOST: 'a', FIREBASE_AUTH_EMULATOR_HOST: 'b' };
  it('no arranca si las claves no casan', () => {
    expect(lee({ ENTORNO: 'local', PROYECTO: 'demo-x', CLAVE_SERVIDOR: K, ...emu }).entorno).toBe('local');
    for (const e of [{}, { ENTORNO: 'local', PROYECTO: 'demo-x', CLAVE_SERVIDOR: K }, { ENTORNO: 'local', PROYECTO: 'real', CLAVE_SERVIDOR: K, ...emu }, { ENTORNO: 'test', PROYECTO: 'demo-x', CLAVE_SERVIDOR: K }, { ENTORNO: 'test', PROYECTO: 'saidres-real', CLAVE_SERVIDOR: K }, { ENTORNO: 'test', PROYECTO: 'saidres-test', CLAVE_SERVIDOR: 'corta' }, { ENTORNO: 'produccion', PROYECTO: 'saidres', CLAVE_SERVIDOR: K, ...emu }]) expect(() => lee(e), JSON.stringify(e)).toThrow();
  });
});
