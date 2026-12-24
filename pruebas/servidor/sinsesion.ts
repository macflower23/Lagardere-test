import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithCustomToken } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { PUERTO } from '../../herramientas/entorno-local.ts';

let n = 0;
function nueva() {
  const app = initializeApp({ projectId: 'demo-saidres', apiKey: 'demo' }, `s${++n}`), db = getFirestore(app), auth = getAuth(app);
  connectAuthEmulator(auth, `http://127.0.0.1:${PUERTO.cuentas}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', PUERTO.datos);
  return { db, auth };
}
export const entrada = () => nueva().db;
export async function conFicha(token: string) {
  const { db, auth } = nueva();
  await signInWithCustomToken(auth, token);
  return { db, token: await auth.currentUser!.getIdToken() };
}
