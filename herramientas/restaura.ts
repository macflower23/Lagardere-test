// Ensayo de restauración: carga una copia en el emulador, vacío, y cuenta lo que ha llegado.
//   node herramientas/restaura.ts [nombre de la copia]
import './entorno-local.ts';
import { base } from '../src/servidor/base.ts';
import { copiasLocales, leeTodo, reune, type Fila } from '../src/servidor/copias.ts';

export async function restaura(filas: Fila[]) {
  const { db, cfg } = base();
  if (cfg.entorno !== 'local') throw new Error('Solo se ensaya en el emulador');
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${cfg.proyecto}/databases/(default)/documents`, { method: 'DELETE' });
  for (let i = 0; i < filas.length; i += 400) { const w = db.batch(); for (const [r, v] of filas.slice(i, i + 400)) w.set(db.doc(r), v); await w.commit(); }
  return (await leeTodo(db)).length;
}
if (process.argv[1]?.endsWith('restaura.ts')) {
  const { cfg } = base(), { nombre, filas } = await reune(copiasLocales(cfg.copias), cfg.clave, process.argv[2]), n = await restaura(filas);
  console.log(n === filas.length ? `Bien: ${n} fichas de ${nombre}` : `MAL: la copia tiene ${filas.length} y han llegado ${n}`);
  process.exit(n === filas.length ? 0 : 1);
}
