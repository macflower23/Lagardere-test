// Los almacenes del entorno de test y, el día de mañana, de producción: fotos y documentos en una cuenta
// de Cloudinary, cada módulo en su carpeta, y copias de seguridad en el sitio de Netlify. El navegador nunca ve las claves.
import { createHash } from 'node:crypto';
import { TIPO_DE } from '../comun/albaranes.ts';
import { CLAVE_ARCHIVO, TIPOS, type Almacen } from './archivos.ts';
import { NOMBRE_COPIA, type AlmacenCopias } from './copias.ts';
import { Fallo } from './respuesta.ts';

/** `raiz`: la carpeta de esta app. La cuenta puede ser la misma que usan otras: nunca se escribe fuera de ella. */
export interface CuentaFotos { nube: string; clave: string; secreto: string; raiz: string }
export function cuentaFotos(env: Record<string, string | undefined> = process.env): CuentaFotos {
  const c = { nube: env.FOTOS_NUBE ?? '', clave: env.FOTOS_CLAVE ?? '', secreto: env.FOTOS_SECRETO ?? '', raiz: env.ENTORNO === 'produccion' ? 'saidres' : 'saidres-test' };
  if (!/^[\w-]+$/.test(c.nube) || !c.clave || !c.secreto) throw new Fallo('servicio', 'Falta conectar la cuenta de fotos de este entorno');
  return c;
}
const EXT: Record<string, string> = { ...Object.fromEntries(Object.entries(TIPO_DE).map(([e, t]) => [t, e])), 'application/pdf': 'pdf' };
/** Las fotos van como imagen. Lo demás, como archivo suelto: la extensión forma parte del nombre. */
const sitioEn = (raiz: string) => (clave: string, tipo: string) => {
  if (!CLAVE_ARCHIVO.test(clave) || !TIPOS[tipo]) throw new Fallo('datos', 'Archivo no válido');
  const foto = tipo.startsWith('image/'), id = `${raiz}/${clave}${foto ? '' : `.${EXT[tipo]}`}`, corte = id.lastIndexOf('/');
  return { clase: foto ? 'image' : 'raw', id, carpeta: id.slice(0, corte), nombre: id.slice(corte + 1) };
};
const sha1 = (t: string) => createHash('sha1').update(t);
export const firmaSubida = (p: Record<string, string>, secreto: string) => sha1(`${Object.keys(p).sort().map((k) => `${k}=${p[k]!.replace(/&/g, '%26')}`).join('&')}${secreto}`).digest('hex');
export const firmaEnlace = (que: string, secreto: string) => `s--${sha1(que + secreto).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').slice(0, 8)}--`;

export function almacenNube(c: CuentaFotos, pide: typeof fetch = fetch): Almacen & { trae(clave: string, tipo: string, origen: string): Promise<void> } {
  const api = `https://api.cloudinary.com/v1_1/${c.nube}`, sitio = sitioEn(c.raiz);
  const campos = (clave: string, tipo: string): Record<string, string> => {
    const { clase, carpeta, nombre } = sitio(clave, tipo);
    // Un archivo ya subido no se puede sustituir: repetir un envío deja el primero.
    const p = { folder: carpeta, public_id: nombre, type: 'authenticated', overwrite: 'false', timestamp: String(Math.floor(Date.now() / 1000)), ...(clase === 'image' && { allowed_formats: 'jpg,png,webp' }) };
    return { ...p, api_key: c.clave, signature: firmaSubida(p, c.secreto) };
  };
  const subir = (tipo: string) => `${api}/${tipo.startsWith('image/') ? 'image' : 'raw'}/upload`;
  return {
    permiso: async (clave, tipo) => ({ url: subir(tipo), campos: campos(clave, tipo) }),
    async existe(clave, tipo) {
      const { clase, id } = sitio(clave, tipo);
      const r = await pide(`${api}/resources/${clase}/authenticated/${encodeURIComponent(id)}`, { headers: { authorization: `Basic ${Buffer.from(`${c.clave}:${c.secreto}`).toString('base64')}` }, signal: AbortSignal.timeout(8000) }).catch(() => null);
      if (r?.status === 404) return false;
      if (!r?.ok) throw new Fallo('servicio', 'La cuenta de fotos no responde. Se volverá a intentar');
      const d = (await r.json()) as { bytes?: number };
      // El tamaño que dice el móvil puede no ser el que sube: se mira el de verdad.
      if (!(Number(d.bytes) > 0) || Number(d.bytes) > TIPOS[tipo]!.max) throw new Fallo('datos', 'El archivo no es válido o es demasiado grande');
      return true;
    },
    enlace(clave, tipo, mini) {
      const { clase, id } = sitio(clave, tipo), que = `${mini && clase === 'image' ? 'c_limit,w_400/' : ''}${id}`;
      return `https://res.cloudinary.com/${c.nube}/${clase}/authenticated/${firmaEnlace(que, c.secreto)}/${que.replace(id, `v1/${id}`)}`;
    },
    /** Solo para la migración: la cuenta recoge el archivo de su dirección de origen, que no cambia, y guarda una copia en la carpeta nueva. */
    async trae(clave, tipo, origen) {
      const f = new FormData();
      for (const [k, v] of Object.entries(campos(clave, tipo))) f.append(k, v);
      f.append('file', origen);
      const r = await pide(subir(tipo), { method: 'POST', body: f, signal: AbortSignal.timeout(20_000) }).catch(() => null);
      if (!r?.ok) throw new Fallo('servicio', `La cuenta de fotos ha contestado ${r?.status ?? 'nada'}`);
    },
  };
}

/** Solo la parte del almacén de Netlify que se usa: así se puede probar sin él. */
export interface Cajon {
  set(k: string, b: ArrayBuffer, o: { metadata: Record<string, unknown> }): Promise<unknown>;
  get(k: string, o: { type: 'arrayBuffer' }): Promise<ArrayBuffer | null>;
  getMetadata(k: string): Promise<{ metadata: Record<string, unknown> } | null>;
  list(): Promise<{ blobs: { key: string }[] }>;
  delete(k: string): Promise<void>;
}
export function copiasNube(abre: () => Promise<Cajon>): AlmacenCopias {
  const vale = (n: string) => { if (!NOMBRE_COPIA.test(n)) throw new Fallo('datos', 'Copia no válida'); return n; };
  return {
    async pon(n, b) { await (await abre()).set(vale(n), new Uint8Array(b).buffer, { metadata: { bytes: b.length } }); },
    async lee(n) { const b = await (await abre()).get(vale(n), { type: 'arrayBuffer' }); if (!b) throw new Fallo('noexiste', 'Esa copia no está'); return new Uint8Array(b); },
    async lista() { const s = await abre(), l = (await s.list()).blobs.map((x) => x.key).filter((k) => NOMBRE_COPIA.test(k)); return Promise.all(l.map(async (nombre) => ({ nombre, bytes: Number((await s.getMetadata(nombre))?.metadata.bytes ?? 0) }))); },
    async quita(n) { await (await abre()).delete(vale(n)); },
  };
}
export const cajonNetlify = async (): Promise<Cajon> => (await import('@netlify/blobs')).getStore({ name: 'copias', consistency: 'strong' }) as unknown as Cajon;
