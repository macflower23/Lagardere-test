import { mantiene } from '../../src/servidor/preventivos.ts';

/** De madrugada en España: mantiene doce meses de preventivos por delante. */
export default async () => { await mantiene(); };
export const config = { schedule: '15 2 * * *' };
