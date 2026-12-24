import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import { clearIndexedDbPersistence, connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, terminate } from 'firebase/firestore';
import { leeConfigWeb } from '../comun/configWeb.ts';

// Cada compilación lleva su entorno. Si las claves no son las suyas, la app no arranca.
export const ENTORNO: string = import.meta.env.VITE_ENTORNO ?? 'local';
const cfg = ENTORNO === 'local' ? { projectId: 'demo-saidres', apiKey: 'demo', appId: 'demo' } : leeConfigWeb(import.meta.env.VITE_FIREBASE);
const proyecto = String(cfg.projectId ?? '');
if ((ENTORNO === 'local') !== proyecto.startsWith('demo-') || (ENTORNO === 'test' && !proyecto.includes('test')) || !proyecto) throw new Error('Las claves no corresponden a este entorno');

const app = initializeApp(cfg);
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
export const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
if (ENTORNO === 'local') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
/** Al salir no queda en el aparato nada de lo que esa persona podía ver. */
export async function olvida() {
  await auth.signOut();
  await terminate(db);
  await clearIndexedDbPersistence(db).catch(() => {});
  await globalThis.caches?.delete('planos-saidres').catch(() => {});
}
