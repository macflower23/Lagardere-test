import type { Conflicto } from '../comun/operaciones.ts';
import { auth } from './firebase.ts';
import { Rechazo, Temporal, type Enviar } from './cola.ts';

export class FalloApi extends Error {
  readonly motivo: string;
  readonly conflictos: Conflicto[] | undefined;
  constructor(motivo: string, mensaje: string, conflictos?: Conflicto[]) { super(mensaje); this.motivo = motivo; this.conflictos = conflictos; }
}
const SINRED = 'No hay conexión. Vuelve a intentarlo cuando tengas cobertura';

export async function pide<T = Record<string, unknown>>(que: string, cuerpo: unknown = {}, ms = 20_000): Promise<T> {
  let r: Response, d: any;
  try {
    const t = await auth.currentUser?.getIdToken();
    r = await fetch(`/api/${que}`, { method: 'POST', body: JSON.stringify(cuerpo), headers: { 'content-type': 'application/json', ...(t && { authorization: `Bearer ${t}` }) }, signal: AbortSignal.timeout(ms) });
    // Una red con portal de acceso contesta «bien» con su propia página: eso no es una respuesta.
    d = await r.json();
  } catch { throw new FalloApi('red', SINRED); }
  if (!r.ok) throw new FalloApi(String(d?.error ?? 'servicio'), String(d?.mensaje ?? 'El servicio no responde'), d?.conflictos);
  return d as T;
}

const PASAJEROS = ['red', 'servicio', 'sesion', 'espera'];
export const enviar: Enviar = async (e, a) => {
  try {
    if (e.archivo) {
      if (!a) throw new Rechazo('La foto ya no está en este móvil');
      const modulo = e.modulo, p = await pide<{ url: string; campos: Record<string, string> }>('archivo/permiso', { ap: e.op.ap, id: a.id, trabajo: e.op.trabajo, modulo, tipo: a.tipo, bytes: a.bytes.byteLength });
      const f = new FormData();
      for (const [k, v] of Object.entries(p.campos)) f.append(k, v);
      f.append('file', new Blob([a.bytes], { type: a.tipo }));
      const r = await fetch(p.url, { method: 'POST', body: f, signal: AbortSignal.timeout(90_000) }).catch(() => { throw new Temporal(SINRED); });
      if (r.status >= 500 || r.status === 429 || r.status === 408 || !r.headers.get('content-type')?.includes('json')) throw new Temporal('La foto no ha llegado');
      if (!r.ok) throw new Rechazo('No se ha podido subir la foto');
    }
    const c = await pide<{ version?: unknown; numero?: string }>('operacion', { op: e.op });
    if (typeof c.version !== 'number') throw new Temporal('Respuesta no válida');
    return { version: c.version, ...(c.numero && { numero: c.numero }) };
  } catch (x) {
    if (x instanceof FalloApi) throw PASAJEROS.includes(x.motivo) ? new Temporal(x.message) : new Rechazo(x.message, x.conflictos);
    throw x;
  }
};
