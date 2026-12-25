import { apDe, fotoLocal, nuevoId, opera } from './nucleo.ts';
import { pide } from './api.ts';

const LADO = 1600;
/** Reduce la foto en el móvil. De paso pierde los datos ocultos, como la ubicación. */
export async function reduce(origen: Blob | HTMLVideoElement, lado = LADO): Promise<{ bytes: ArrayBuffer; ancho: number; alto: number }> {
  const img = origen instanceof Blob ? await createImageBitmap(origen, { imageOrientation: 'from-image' }) : origen;
  const [w, h] = img instanceof ImageBitmap ? [img.width, img.height] : [img.videoWidth, img.videoHeight];
  if (!w || !h) throw new Error('La imagen no se puede leer');
  const k = Math.min(1, lado / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  if (img instanceof ImageBitmap) img.close();
  const b = await new Promise<Blob | null>((si) => c.toBlob(si, 'image/jpeg', 0.8));
  if (!b) throw new Error('La imagen no se puede guardar');
  return { bytes: await b.arrayBuffer(), ancho: c.width, alto: c.height };
}
export async function guardaFoto(trabajo: string, f: Awaited<ReturnType<typeof reduce>>, bloque?: string): Promise<boolean> {
  const archivo = nuevoId();
  return !!(await opera('foto', trabajo, { foto: nuevoId(), archivo, tipo: 'image/jpeg', ancho: f.ancho, alto: f.alto, ...(bloque && { bloque }) }, { id: archivo, tipo: 'image/jpeg', bytes: f.bytes }));
}

/* ---------- Ver ---------- */
const VIDA = 50 * 60_000;
const enlaces = new Map<string, { url: string; hasta: number }>(), pidiendo = new Map<string, Promise<void>>();
/** Primero la copia del móvil, si aún no se ha enviado; si no, un enlace que caduca. Sin `ap`, el del trabajo. */
export async function direccion(trabajo: string, archivo: string, de?: 'presupuesto' | 'albaran' | 'tipo' | 'entrega' | 'logo', ap = apDe(trabajo)): Promise<string | null> {
  const ya = enlaces.get(archivo);
  if (ya && ya.hasta > Date.now()) return ya.url;
  const l = await fotoLocal(archivo).catch(() => undefined);
  if (l) {
    const url = URL.createObjectURL(new Blob([l.bytes], { type: l.tipo }));
    enlaces.set(archivo, { url, hasta: Infinity });
    return url;
  }
  const k0 = `${ap}|${de ?? ''}${trabajo}`;
  if (!pidiendo.has(k0)) pidiendo.set(k0, pide<{ enlaces: Record<string, string> }>('archivo/enlaces', { ap, trabajo, de })
    .then((r) => { for (const [k, url] of Object.entries(r.enlaces)) enlaces.set(k, { url, hasta: Date.now() + VIDA }); }, () => {}).finally(() => pidiendo.delete(k0)));
  await pidiendo.get(k0);
  return enlaces.get(archivo)?.url ?? null;
}

/** Imágenes y planos de un tipo. Se quedan en el móvil: hacen falta justo donde no hay cobertura. */
const PLANOS = 'planos-saidres';
export async function direccionTipo(tipo: string, archivo: string, ap = apDe(tipo)): Promise<string | null> {
  const ya = enlaces.get(`p-${archivo}`);
  if (ya) return ya.url;
  const c = await globalThis.caches?.open(PLANOS).catch(() => null) ?? null, k = `/planos/${encodeURIComponent(archivo)}`;
  let r = await c?.match(k).catch(() => undefined);
  if (!r) {
    const u = await direccion(tipo, archivo, 'tipo', ap);
    if (!u) return null;
    r = await fetch(u).catch(() => undefined);
    if (!r?.ok) { enlaces.delete(archivo); return null; }
    await c?.put(k, r.clone()).catch(() => {});
  }
  const url = URL.createObjectURL(await r.blob());
  enlaces.set(`p-${archivo}`, { url, hasta: Infinity });
  return url;
}
