// Lleva la copia migrada al sitio por su puerta de carga.
//   node herramientas/sube.ts https://SITIO                       reglas, datos y series
//   node herramientas/sube.ts https://SITIO --jefe CORREO NOMBRE  además da de alta al jefe de proyecto y enseña su invitación
//   node herramientas/sube.ts https://SITIO --fotos               además copia las fotos a la carpeta de esta app
//   node herramientas/sube.ts https://SITIO --cierra              cierra la carga para siempre: el día del estreno
//   … --borra-lo-apuntado PROYECTO                                solo si ya ha entrado gente y se quiere volver a cargar
// La clave está en el archivo que diga ARCHIVO_CLAVE, fuera del repositorio. En el sitio, CLAVE_CARGA es solo su huella.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ruta } from '../src/servidor/base.ts';
import { altas, ensayo, MODULOS } from './migra.ts';

const sitio = new URL(process.argv[2] ?? '').origin, clave = (await readFile(process.env.ARCHIVO_CLAVE ?? '', 'utf8')).trim();
async function pide<T>(d: object, intento = 0): Promise<T> {
  const r = await fetch(`${sitio}/api/carga`, { method: 'POST', body: JSON.stringify(d), headers: { 'content-type': 'application/json', 'x-clave-carga': clave }, signal: AbortSignal.timeout(60_000) }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }) as Response);
  if (r.ok) return (await r.json()) as T;
  if ((r.status === 0 || r.status >= 500) && intento < 3) { await new Promise((x) => setTimeout(x, 1000 * 3 ** intento)); return pide(d, intento + 1); }
  throw new Error(`${(d as { que: string }).que}: ${r.status} ${(await r.text()).slice(0, 300)}`);
}
const deA = async <T,>(l: T[], n: number, f: (x: T) => Promise<unknown>) => { const c = [...l]; await Promise.all(Array.from({ length: n }, async () => { for (let x = c.shift(); x !== undefined; x = c.shift()) await f(x); })); };
const j = process.argv.indexOf('--jefe'), raiz = join(import.meta.dirname, '..'), k = process.argv.indexOf('--borra-lo-apuntado'), confirma = k > 0 ? process.argv[k + 1] : undefined;

if (process.argv.includes('--cierra')) { await pide({ que: 'cierra' }); console.log('Carga cerrada'); process.exit(0); }

await ensayo({
  nombre: new URL(sitio).host,
  async lee<T>(c: string) { const l: T[] = []; for (let tras: string | null | undefined; tras !== null;) { const r: { l: T[]; tras: string | null } = await pide({ que: 'lee', c, ...(tras && { tras }) }); l.push(...r.l); tras = r.tras; } return l; },
  async carga(D, foto, series) {
    if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(sitio)) {
      const { mal } = await pide<{ mal: string[] }>({ que: 'prepara', reglas: await readFile(join(raiz, 'firestore.rules'), 'utf8'), indices: JSON.parse(await readFile(join(raiz, 'firestore.indexes.json'), 'utf8')).indexes });
      if (mal.length) throw new Error(`No se ha cargado nada. Faltan índices, revisa el permiso «Administrador de índices de Cloud Datastore»: ${mal.join(', ')}`);
    }
    for (const ap of Object.keys(MODULOS)) while ((await pide<{ quedan: boolean }>({ que: 'vacia', ap, confirma })).quedan);
    const archivos = [...D.archivos.values()], l: [string, object][] = [...D.fichas, ...archivos.map((a): [string, object] => [ruta.archivo(a.ap, a.id), { trabajo: a.trabajo, modulo: a.modulo, tipo: a.tipo, bytes: 0, por: 'origen', en: foto.en }])];
    const tandas: [string, object][][] = [];
    for (let i = 0; i < l.length; i += 200) tandas.push(l.slice(i, i + 200));
    await deA(tandas, 3, (x) => pide({ que: 'fichas', l: x, confirma }));
    for (const [uid, p] of D.personas.lista) await pide({ que: 'persona', p: { uid, nombre: p.nombre, aps: [...p.ap], perfil: 'tecnico' } });
    if (j > 0) { const r = await pide<{ invitacion: string | null }>({ que: 'persona', p: { uid: 'jefe', correo: process.argv[j + 1], nombre: process.argv[j + 2], aps: Object.keys(MODULOS), perfil: 'jefe' } }); console.log(r.invitacion ? `Invitación del jefe de proyecto, para una vez y siete días: ${sitio}/#/invitacion/${r.invitacion}` : 'El jefe de proyecto ya tiene su acceso'); }
    for (const d of altas(series)) await pide({ que: 'serie', d });
    const propios = archivos.filter((a) => !a.origen.startsWith('https://')), de: Record<string, string> = { 'plano-vegetacion.jpg': 'preventivos', 'aena-logo.png': 'vegetacion' };
    if (!process.argv.includes('--fotos')) return;
    await deA(archivos, 4, async (a) => { const origen = propios.includes(a) ? `data:${a.tipo};base64,${(await readFile(join(foto.carpeta, de[a.origen]!, a.origen))).toString('base64')}` : a.origen; await pide({ que: 'archivo', ap: a.ap, id: a.id, modulo: a.modulo, tipo: a.tipo, origen }); });
  },
});
