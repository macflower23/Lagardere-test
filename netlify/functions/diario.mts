import { mantiene } from '../../src/servidor/preventivos.ts';
import { mide } from '../../src/servidor/uso.ts';

/** De madrugada en España: mantiene doce meses de preventivos por delante y mira el gasto. Si una falla, la otra sigue. */
export default async () => { const r = await Promise.allSettled([mantiene(), mide()]); for (const x of r) if (x.status === 'rejected') throw x.reason; };
export const config = { schedule: '15 2 * * *' };
