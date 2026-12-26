import { deleteApp, initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, inMemoryPersistence, sendEmailVerification, signInWithEmailAndPassword } from 'firebase/auth';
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
// Los correos de confirmar y de cambiar la contraseña, en español.
auth.languageCode = 'es';
/** Tras pedir acceso, manda el correo para confirmar que la dirección es suya. Va con una sesión aparte, que no se guarda: quien lo pide todavía no entra. */
export async function confirmaCorreo(correo: string, clave: string): Promise<boolean> {
  const otra = initializeApp(cfg, 'pide-acceso');
  try {
    const a = initializeAuth(otra, { persistence: inMemoryPersistence });
    a.languageCode = 'es';
    if (ENTORNO === 'local') connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
    await sendEmailVerification((await signInWithEmailAndPassword(a, correo, clave)).user);
    return true;
  } catch { return false; } finally { await deleteApp(otra).catch(() => {}); }
}
/** Al salir no queda en el aparato nada de lo que esa persona podía ver. */
export async function olvida() {
  await auth.signOut();
  await terminate(db);
  await clearIndexedDbPersistence(db).catch(() => {});
  for (const k of ['planos-saidres', 'fotos-a-medias']) await globalThis.caches?.delete(k).catch(() => {});
  try { sessionStorage.clear(); } catch { /* Sin almacén no hay nada que borrar */ }
}
