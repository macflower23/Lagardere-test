// Foto fija de las tres apps y lectura de lo que llevaban escrito en el código. El origen nunca se modifica.
import { createContext, Script } from 'node:vm';
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import type { J } from './util.ts';

/** Con `ORIGEN=produccion` se leen los repositorios de las apps en uso. Nunca se escribe en ninguno. */
const SUFIJO = process.env.ORIGEN === 'produccion' ? '' : '-test';
/** Qué se copia de cada repositorio. Una carpeta: el archivo más reciente que contenga. */
const PIEZAS: Record<string, { repo: string; copia: string; mas: string[] }> = {
  incidencias: { repo: `incidencias-vgo${SUFIJO}`, copia: 'backups', mas: ['js/06-certificacion.js'] },
  preventivos: { repo: `preventivos-vgo${SUFIJO}`, copia: 'backups', mas: ['js/00-config.js', 'js/05-ficha.js', 'plano-vegetacion.jpg'] },
  vegetacion: { repo: `vegetacion-ibz${SUFIJO}`, copia: 'backup', mas: ['js/17-hoy.js', 'js/18-rgs03.js', 'js/19-rgs01.js', 'aena-logo.png'] },
};
export interface FotoFija { carpeta: string; en: string; huella: string; piezas: { app: string; archivo: string; bytes: number; sha256: string }[] }
const sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');

/** `COPIA_INCIDENCIAS` y compañía permiten dar una copia más reciente sin tocar el repositorio. */
export async function fotografia(repos: string, destino: string, ahora = new Date()): Promise<FotoFija> {
  const piezas: FotoFija['piezas'] = [], carpeta = join(destino, `foto-${ahora.toISOString().slice(0, 19).replace(/[:T]/g, '-')}`);
  const copia = async (app: string, de: string, como: string) => {
    const a = join(carpeta, app, como);
    await mkdir(dirname(a), { recursive: true });
    await copyFile(de, a);
    const b = await readFile(a);
    if (sha(b) !== sha(await readFile(de))) throw new Error(`La copia de ${de} no es igual`);
    piezas.push({ app, archivo: como, bytes: (await stat(a)).size, sha256: sha(b) });
  };
  for (const [app, p] of Object.entries(PIEZAS)) {
    const dir = join(repos, p.repo, p.copia), dada = process.env[`COPIA_${app.toUpperCase()}`], ultima = (await readdir(dir)).filter((x) => x.endsWith('.json')).sort((a, b) => fechaDe(a).localeCompare(fechaDe(b))).at(-1);
    if (!dada && !ultima) throw new Error(`No hay ninguna copia de ${app}`);
    await copia(app, dada ?? join(dir, ultima!), 'copia.json');
    piezas.at(-1)!.archivo = `copia.json (${(dada ?? ultima!).split('/').pop()})`;
    for (const m of p.mas) await copia(app, join(repos, p.repo, m), m);
  }
  const f = { carpeta, en: ahora.toISOString(), huella: sha(piezas.map((p) => p.sha256).join()), piezas };
  await writeFile(join(carpeta, 'foto.json'), JSON.stringify(f, null, 2));
  return f;
}
const fechaDe = (n: string) => /\d{4}-\d\d-\d\dT[\d-]+/.exec(n)?.[0] ?? '';

/** Lee constantes de un archivo del origen sin ejecutar nada más que su definición, aislado y sin acceso a nada. */
export function constantes(codigo: string, nombres: string[]): J {
  const trozos = nombres.map((n) => {
    const m = new RegExp(`(?:var|let|const)\\s+${n}\\s*=\\s*`).exec(codigo);
    if (!m) throw new Error(`No está ${n} en el origen`);
    return `r[${JSON.stringify(n)}]=${expresion(codigo, m.index + m[0].length)};`;
  });
  const c = createContext({ r: {} }, { codeGeneration: { strings: false, wasm: false } });
  new Script(trozos.join('\n')).runInContext(c, { timeout: 1000 });
  return JSON.parse(JSON.stringify((c as J).r)) as J;
}
/** El valor que empieza ahí, hasta el punto y coma que lo cierra. */
function expresion(s: string, i: number): string {
  let n = 0, q = '';
  for (let k = i; k < s.length; k++) {
    const c = s[k]!;
    if (q) { if (c === '\\') k++; else if (c === q) q = ''; continue; }
    if (c === '/' && s[k + 1] === '/') { k = s.indexOf('\n', k); if (k < 0) break; continue; }
    if (c === '/' && s[k + 1] === '*') { k = s.indexOf('*/', k) + 1; continue; }
    if ('"\'`'.includes(c)) q = c;
    else if ('([{'.includes(c)) n++;
    else if (')]}'.includes(c)) n--;
    else if (n === 0 && (c === ';' || (c === '\n' && /\S/.test(s.slice(i, k)) && !/[,+?:|&=(]\s*$/.test(s.slice(i, k))))) return s.slice(i, k);
  }
  return s.slice(i);
}
const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', laquo: '«', raquo: '»', ntilde: 'ñ', Ntilde: 'Ñ', ordm: 'º', ordf: 'ª', iquest: '¿', iexcl: '¡', middot: '·', ndash: '–', mdash: '—', uuml: 'ü', Uuml: 'Ü' };
export const deHtml = (t: string): string => t.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&([a-z]+|#\d+);/gi, (m, e: string) => (e[0] === '#' ? String.fromCodePoint(Number(e.slice(1))) : ENT[e] ?? (/^[aeiou]acute$/i.test(e) ? 'áéíóúÁÉÍÓÚ'['aeiouAEIOU'.indexOf(e[0]!)]! : m))).trim();

export interface Origen { incidencias: J; preventivos: J; vegetacion: J; js: Record<string, string>; carpeta: string }
export async function leeFoto(carpeta: string): Promise<Origen> {
  const js: Record<string, string> = {}, t = (...p: string[]) => readFile(join(carpeta, ...p), 'utf8');
  for (const [app, p] of Object.entries(PIEZAS)) for (const m of p.mas) if (m.endsWith('.js')) js[m] = await t(app, m);
  const [incidencias, preventivos, vegetacion] = await Promise.all(Object.keys(PIEZAS).map(async (a) => { const x = JSON.parse(await t(a, 'copia.json')) as J; return (x.data ?? x) as J; }));
  return { incidencias: incidencias!, preventivos: preventivos!, vegetacion: vegetacion!, js, carpeta };
}
