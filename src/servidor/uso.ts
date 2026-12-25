// Cuánto se gasta de los tramos gratuitos. Netlify avisa por correo por su cuenta; de la base y las fotos avisa la app.
import type { Medida, Uso } from '../comun/tipos.ts';
import { base } from './base.ts';
import { cuentaFotos } from './nube.ts';
import { apVale } from './personas.ts';
import { exige, type Sesion } from './sesion.ts';

export const TOPES = { lecturas: 50_000, escrituras: 20_000 } as const;
export async function tokenDe(): Promise<string> {
  const { getApps } = await import('firebase-admin/app');
  return (await getApps()[0]!.options.credential!.getAccessToken()).access_token;
}
type Pide = (url: string, cabeceras: Record<string, string>) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
const red: Pide = (url, headers) => fetch(url, { headers, signal: AbortSignal.timeout(10_000) });

/** Lecturas o escrituras de la base en las últimas 24 horas. */
export async function deLaBase(que: keyof typeof TOPES, proyecto: string, token: string, ahora: number, pide: Pide = red): Promise<number> {
  const q = new URLSearchParams({
    filter: `metric.type="firestore.googleapis.com/document/${que === 'lecturas' ? 'read' : 'write'}_ops_count"`,
    'interval.startTime': new Date(ahora - 86_400_000).toISOString(), 'interval.endTime': new Date(ahora).toISOString(),
    'aggregation.alignmentPeriod': '86400s', 'aggregation.perSeriesAligner': 'ALIGN_SUM', 'aggregation.crossSeriesReducer': 'REDUCE_SUM',
  });
  const r = await pide(`https://monitoring.googleapis.com/v3/projects/${proyecto}/timeSeries?${q}`, { authorization: `Bearer ${token}` });
  if (!r.ok) throw new Error(r.status === 403 ? 'Falta el permiso «Visualizador de Monitoring»' : `Google respondió ${r.status}`);
  const d = (await r.json()) as { timeSeries?: { points?: { value?: { int64Value?: string; doubleValue?: number } }[] }[] };
  return (d.timeSeries ?? []).flatMap((s) => s.points ?? []).reduce((a, p) => a + Number(p.value?.int64Value ?? p.value?.doubleValue ?? 0), 0);
}
/** Créditos de la cuenta de fotos en los últimos 30 días. */
export async function deLasFotos(c: { nube: string; clave: string; secreto: string }, pide: Pide = red): Promise<{ usado: number; tope: number }> {
  const r = await pide(`https://api.cloudinary.com/v1_1/${c.nube}/usage`, { authorization: `Basic ${Buffer.from(`${c.clave}:${c.secreto}`).toString('base64')}` });
  if (!r.ok) throw new Error(`Cloudinary respondió ${r.status}`);
  const x = ((await r.json()) as { credits?: { usage?: number; limit?: number } }).credits;
  if (typeof x?.usage !== 'number' || !x.limit) throw new Error('Cloudinary no ha dado el gasto');
  return { usado: x.usage, tope: x.limit };
}
/** Si algo no se puede medir se dice. Nunca pasa por «todo bien». */
export async function mide(): Promise<Uso> {
  const { db, cfg } = base(), ahora = Date.now(), en = new Date(ahora).toISOString();
  const prueba = async (id: Medida['id'], f: () => Promise<{ usado: number; tope: number }>): Promise<Medida> => { try { return { id, ...(await f()), mal: '' }; } catch (e) { return { id, usado: 0, tope: 0, mal: (e as Error).message.slice(0, 160) }; } };
  const nube = <T,>(f: () => Promise<T>) => { if (cfg.entorno === 'local') throw new Error('Solo se mide con la app publicada'); return f(); };
  const medidas = await Promise.all([
    ...(['lecturas', 'escrituras'] as const).map((q) => prueba(q, () => nube(async () => ({ usado: await deLaBase(q, cfg.proyecto, await tokenDe(), ahora), tope: TOPES[q] })))),
    prueba('fotos', () => nube(() => deLasFotos(cuentaFotos()))),
  ]);
  const u: Uso = { en, medidas };
  await db.doc('sistema/uso').set(u);
  return u;
}
export async function ahora(s: Sesion, d: { ap?: unknown }) {
  await exige(s, apVale(d.ap), 'personas');
  return mide();
}
