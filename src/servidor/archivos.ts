// Dónde se guardan fotos y documentos. En local es una carpeta; en test, una cuenta de
// fotos en modo protegido (nube.ts). El móvil sube directamente a la dirección que se le da.
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TIPO_DE } from '../comun/albaranes.ts';
import type { Modulo } from '../comun/permisos.ts';
import { azar, firma, iguales } from './claves.ts';
import { Fallo } from './respuesta.ts';

/** Cada módulo, su carpeta. Limpieza va con vegetación, como en la app anterior. */
export const CARPETAS: Record<Modulo, string> = { incidencias: 'incidencias', preventivos: 'preventivos', vegetacion: 'vegetacion', limpieza: 'vegetacion' };
export function claveArchivo(ap: string, id: string, modulo: unknown): string {
  const c = Object.hasOwn(CARPETAS, String(modulo)) && CARPETAS[modulo as Modulo];
  if (!c) throw new Fallo('datos', 'Archivo no válido');
  return `${c}/${ap}/${id}`;
}
/** Carpeta, aeropuerto y archivo. Nada más puede ser una clave. */
export const CLAVE_ARCHIVO = /^(incidencias|preventivos|vegetacion)\/[A-Z]{3}\/[A-Za-z0-9_-]{1,64}$/;
export interface Almacen {
  permiso(clave: string, tipo: string): Promise<{ url: string; campos: Record<string, string> }>;
  existe(clave: string, tipo: string): Promise<boolean>;
  /** Dirección firmada. En local caduca. `mini` pide una versión pequeña si el almacén sabe hacerla. */
  enlace(clave: string, tipo: string, mini?: boolean): string;
}
const zip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b, viejo = (b: Uint8Array) => b[0] === 0xd0 && b[1] === 0xcf, texto = (b: Uint8Array) => !b.includes(0);
export const TIPOS: Record<string, { max: number; vale: (b: Uint8Array) => boolean }> = {
  ...Object.fromEntries((['xlsx', 'ods', 'docx', 'odt', 'pptx', 'odp', 'zip'] as const).map((k) => [TIPO_DE[k]!, { max: 20e6, vale: zip }])),
  ...Object.fromEntries((['xls', 'doc', 'ppt'] as const).map((k) => [TIPO_DE[k]!, { max: 20e6, vale: viejo }])),
  ...Object.fromEntries((['csv', 'txt'] as const).map((k) => [TIPO_DE[k]!, { max: 5e6, vale: texto }])),
  'image/jpeg': { max: 8e6, vale: (b) => b[0] === 0xff && b[1] === 0xd8 },
  'image/png': { max: 8e6, vale: (b) => b[0] === 0x89 && b[1] === 0x50 },
  'image/webp': { max: 8e6, vale: (b) => String.fromCharCode(...b.slice(8, 12)) === 'WEBP' },
  'application/pdf': { max: 20e6, vale: (b) => String.fromCharCode(...b.slice(0, 5)) === '%PDF-' },
};
export const VIDA = 3600;

export function almacenLocal(carpeta: string, clave: string): Almacen & { recibe(r: Request): Promise<void>; entrega(u: URL): Promise<Response> } {
  const f = (accion: string, c: string, tipo: string, exp: string) => firma(clave, ['archivo', accion, c, tipo, exp].join('|'));
  const donde = (c: string) => {
    if (!CLAVE_ARCHIVO.test(c)) throw new Fallo('datos', 'Archivo no válido');
    return join(carpeta, c);
  };
  const revisa = (accion: string, d: (k: string) => string) => {
    const [c, tipo, exp] = [d('clave'), d('tipo'), d('exp')];
    if (!iguales(f(accion, c, tipo, exp), d('firma')) || Number(exp) < Date.now() / 1000) throw new Fallo('permiso', 'El enlace ha caducado');
    return { c, tipo };
  };
  const exp = () => String(Math.floor(Date.now() / 1000) + VIDA);
  return {
    async permiso(c, tipo) { const e = exp(); return { url: '/api/archivo/local', campos: { clave: c, tipo, exp: e, firma: f('sube', c, tipo, e) } }; },
    existe: (c) => stat(donde(c)).then(() => true, () => false),
    enlace(c, tipo) { const e = exp(); return `/api/archivo/local?${new URLSearchParams({ clave: c, tipo, exp: e, firma: f('ve', c, tipo, e) })}`; },
    async recibe(r) {
      const d = await r.formData(), { c, tipo } = revisa('sube', (k) => String(d.get(k) ?? '')), a = d.get('file'), t = TIPOS[tipo];
      if (!(a instanceof Blob) || !t) throw new Fallo('datos', 'Falta el archivo');
      const b = new Uint8Array(await a.arrayBuffer());
      if (b.length > t.max || !t.vale(b)) throw new Fallo('datos', 'El archivo no es válido o es demasiado grande');
      const p = donde(c), tmp = `${p}.${azar(6)}.parte`;
      await mkdir(join(p, '..'), { recursive: true });
      await writeFile(tmp, b);
      await rename(tmp, p);
    },
    async entrega(u) {
      const { c, tipo } = revisa('ve', (k) => u.searchParams.get(k) ?? '');
      const b = await readFile(donde(c)).catch(() => { throw new Fallo('noexiste', 'El archivo no está'); });
      return new Response(new Uint8Array(b), { headers: { 'content-type': tipo, 'cache-control': `private, max-age=${VIDA}`, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
    },
  };
}
