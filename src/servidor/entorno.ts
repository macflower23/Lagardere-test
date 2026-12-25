// Cada entorno tiene su proyecto y sus claves. Si no casan, el servidor no arranca.
export type Entorno = 'local' | 'test' | 'produccion';

export interface Config { entorno: Entorno; proyecto: string; clave: string; archivos: string; copias: string }

export function lee(env: Record<string, string | undefined> = process.env): Config {
  const entorno = (env.ENTORNO ?? '') as Entorno, proyecto = (env.PROYECTO ?? '').trim(), clave = (env.CLAVE_SERVIDOR ?? '').trim();
  if (!['local', 'test', 'produccion'].includes(entorno)) throw new Error('ENTORNO tiene que ser local, test o produccion');
  if (clave.length < 32) throw new Error('CLAVE_SERVIDOR tiene que tener al menos 32 caracteres');
  const demo = proyecto.startsWith('demo-'), emu = !!env.FIRESTORE_EMULATOR_HOST && !!env.FIREBASE_AUTH_EMULATOR_HOST;
  if (entorno === 'local' && !(demo && emu)) throw new Error('En local solo se trabaja con el emulador y un proyecto demo-');
  if (entorno !== 'local' && (demo || !proyecto || env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST))
    throw new Error('El proyecto no corresponde a este entorno');
  if (entorno === 'test' && !/test/.test(proyecto)) throw new Error('En test, el proyecto tiene que llevar «test» en el nombre');
  return { entorno, proyecto, clave, archivos: env.ARCHIVOS_LOCAL ?? '.local/archivos', copias: env.COPIAS_LOCAL ?? '.local/copias' };
}
