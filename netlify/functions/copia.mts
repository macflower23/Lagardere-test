import { copia } from '../../src/servidor/copias.ts';

/** De madrugada, aparte del repaso de series: si una falla, la otra sigue. */
export default async () => { await copia(); };
export const config = { schedule: '45 2 * * *' };
