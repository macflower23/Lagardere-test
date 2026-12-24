// La cuenta de fotos y el almacén de copias, contra servicios de mentira. Las firmas esperadas salen de la
// biblioteca oficial de Cloudinary con las mismas claves inventadas.
import { describe, expect, it } from 'vitest';
import { almacenNube, copiasNube, cuentaFotos, firmaSubida, type Cajon } from '../../src/servidor/nube.ts';

const C = { nube: 'nube', clave: 'k', secreto: 'secreto' }, contesta = (estado: number, d: unknown = {}) => { const l: Request[] = []; return { l, f: (async (u: string, i?: RequestInit) => { l.push(new Request(u, i)); return new Response(JSON.stringify(d), { status: estado }); }) as typeof fetch }; };
describe('cuenta de fotos', () => {
  const a = almacenNube(C);
  it('firma igual que la biblioteca oficial', () => {
    expect(a.enlace('VGO/ar-1', 'image/jpeg')).toBe('https://res.cloudinary.com/nube/image/authenticated/s--N62n19x8--/v1/VGO/ar-1');
    expect(a.enlace('VGO/ar-1', 'image/jpeg', true)).toBe('https://res.cloudinary.com/nube/image/authenticated/s--0eSx7gjv--/c_limit,w_400/v1/VGO/ar-1');
    expect(a.enlace('VGO/ar-1', 'application/pdf')).toBe('https://res.cloudinary.com/nube/raw/authenticated/s--BIOfvqES--/v1/VGO/ar-1.pdf');
    expect(firmaSubida({ timestamp: '1', public_id: 'VGO/ar-1', type: 'authenticated', overwrite: 'false', allowed_formats: 'jpg,png' }, 'secreto')).toBe('49aaf18e9fbe2cb1d264fe247d094e7b0f27592e');
  });
  it('el permiso no lleva el secreto y no deja sustituir ni hacer pública la foto', async () => {
    const p = await a.permiso('VGO/ar-1', 'image/jpeg');
    expect(p.campos).toMatchObject({ type: 'authenticated', overwrite: 'false', allowed_formats: 'jpg,png,webp' });
    expect(JSON.stringify(p)).not.toContain('secreto');
  });
  it('distingue que no está, que no responde y que pesa demasiado', async () => {
    expect(await almacenNube(C, contesta(404).f).existe('VGO/ar-1', 'image/jpeg')).toBe(false);
    expect(await almacenNube(C, contesta(200, { bytes: 5000 }).f).existe('VGO/ar-1', 'image/jpeg')).toBe(true);
    await expect(almacenNube(C, contesta(429).f).existe('VGO/ar-1', 'image/jpeg')).rejects.toMatchObject({ motivo: 'servicio' });
    await expect(almacenNube(C, contesta(200, { bytes: 9e6 }).f).existe('VGO/ar-1', 'image/jpeg')).rejects.toMatchObject({ motivo: 'datos' });
  });
  it('no admite otras claves ni otros tipos', async () => {
    await expect(a.permiso('../x', 'image/jpeg')).rejects.toBeTruthy();
    await expect(a.permiso('VGO/ar-1', 'text/html')).rejects.toBeTruthy();
  });
  it('sin la cuenta puesta, lo dice', () => expect(() => cuentaFotos({})).toThrow('Falta conectar'));
});
it('las copias van y vuelven iguales, y el almacén ignora lo que no es suyo', async () => {
  const m = new Map<string, { b: ArrayBuffer; metadata: Record<string, unknown> }>([['otra-cosa', { b: new ArrayBuffer(1), metadata: {} }]]);
  const cajon: Cajon = { set: async (k, b, o) => void m.set(k, { b, metadata: o.metadata }), get: async (k) => m.get(k)?.b ?? null, getMetadata: async (k) => m.get(k) ?? null, list: async () => ({ blobs: [...m.keys()].map((key) => ({ key })) }), delete: async (k) => void m.delete(k) };
  const c = copiasNube(async () => cajon), n = 'completa-2026-12-24T024500.copia';
  await c.pon(n, new Uint8Array([1, 2, 3]).subarray(1));
  expect([...(await c.lee(n))]).toEqual([2, 3]);
  expect(await c.lista()).toEqual([{ nombre: n, bytes: 2 }]);
  await c.quita(n);
  await expect(c.lee(n)).rejects.toBeTruthy();
  await expect(c.pon('../mal', new Uint8Array())).rejects.toBeTruthy();
});
