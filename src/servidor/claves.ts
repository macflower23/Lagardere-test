import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

export const azar = (bytes = 16) => randomBytes(bytes).toString('base64url');
export const huella = (t: string) => createHash('sha256').update(t).digest('hex');
export const firma = (clave: string, t: string) => createHmac('sha256', clave).update(t).digest('base64url');
export const iguales = (a: string, b: string) => {
  const x = Buffer.from(huella(a)), y = Buffer.from(huella(b));
  return timingSafeEqual(x, y);
};

/* ---------- PIN ---------- */
const deriva = (pin: string, sal: string, clave: string) =>
  new Promise<string>((si, no) => scrypt(firma(clave, `pin:${pin}`), sal, 32, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : si(k.toString('base64url')))));
/** Se guarda mezclado con la clave del servidor: con la base de datos sola no se puede averiguar. */
export async function guardaPin(pin: string, clave: string) {
  const sal = azar();
  return { sal, pin: await deriva(pin, sal, clave) };
}
export const compruebaPin = async (pin: string, s: { sal: string; pin: string }, clave: string) => iguales(await deriva(pin, s.sal, clave), s.pin);

export function pinFlojo(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return 'El PIN son 6 cifras';
  const pasos = [...pin].slice(1).map((c, i) => Number(c) - Number(pin[i]));
  if (pasos.every((p) => p === pasos[0] && Math.abs(p) <= 1)) return 'Ese PIN es muy fácil de adivinar';
  if (/^(\d{2})\1\1$|^(\d{3})\2$/.test(pin)) return 'Ese PIN es muy fácil de adivinar';
  return null;
}

/* ---------- Segundo paso: código de 6 cifras que cambia cada 30 segundos (RFC 6238) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const secretoNuevo = () => [...randomBytes(32)].map((b) => B32[b % 32]).join('');
function deB32(t: string) {
  const bits = [...t].map((c) => B32.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export function codigo(secreto: string, paso: number): string {
  const c = Buffer.alloc(8);
  c.writeBigUInt64BE(BigInt(paso));
  const h = createHmac('sha1', deB32(secreto)).update(c).digest(), o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export const pasoDe = (ms: number) => Math.floor(ms / 30_000);
/** Devuelve el paso usado, para que un mismo código no valga dos veces. */
export function compruebaCodigo(secreto: string, dado: string, ultimo: number, ahora = Date.now()): number | null {
  for (const p of [0, -1, 1].map((d) => pasoDe(ahora) + d)) if (p > ultimo && iguales(codigo(secreto, p), dado)) return p;
  return null;
}

/* ---------- Cifrado de lo que hay que poder leer ---------- */
const llave = (clave: string) => createHash('sha256').update(`cifra:${clave}`).digest();
export function cifra(t: string, clave: string): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', llave(clave), iv);
  return Buffer.concat([iv, c.update(t, 'utf8'), c.final(), c.getAuthTag()]).toString('base64url');
}
export function descifra(t: string, clave: string): string {
  const b = Buffer.from(t, 'base64url'), d = createDecipheriv('aes-256-gcm', llave(clave), b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString('utf8');
}
