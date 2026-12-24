import { PUERTO } from '../../herramientas/entorno-local.ts';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithCustomToken, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import type { Datos, TipoOp } from '../../src/comun/operaciones.ts';
import { CLAVE, DISPOSITIVO, PIN, SECRETO } from '../../herramientas/semilla.ts';
import api from '../../src/servidor/api.ts';
import { codigo, pasoDe } from '../../src/servidor/claves.ts';

export interface Resp { estado: number; d: Record<string, any> }
export async function pide(que: string, cuerpo: unknown, token?: string): Promise<Resp> {
  const r = await api(new Request(`http://x/api/${que}`, { method: 'POST', body: JSON.stringify(cuerpo), headers: { ...(token && { authorization: `Bearer ${token}` }) } }));
  return { estado: r.status, d: await r.json() };
}
let n = 0;
export interface Cliente { app: FirebaseApp; db: Firestore; uid: string; token: () => Promise<string>; pide: (que: string, c: unknown) => Promise<Resp>; op: <T extends TipoOp>(ap: string, trabajo: string, tipo: T, datos: Datos[T], id?: string) => Promise<Resp> }
/** Entra como lo haría el navegador: PIN en el móvil o correo en la oficina. */
export async function entra(uid: string): Promise<Cliente> {
  const app = initializeApp({ projectId: 'demo-saidres', apiKey: 'demo' }, `c${++n}`), auth = getAuth(app), db = getFirestore(app);
  connectAuthEmulator(auth, `http://127.0.0.1:${PUERTO.cuentas}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', PUERTO.datos);
  if (['jefe', 'oficina', 'visor'].includes(uid)) await signInWithEmailAndPassword(auth, `${uid}@ejemplo.test`, CLAVE);
  else await signInWithCustomToken(auth, (await pide('entrar', { uid, pin: PIN, dispositivo: DISPOSITIVO })).d.token);
  const token = () => auth.currentUser!.getIdToken();
  const p = async (que: string, c: unknown) => pide(que, c, await token());
  return { app, db, uid, token, pide: p, op: (ap, trabajo, tipo, datos, id = `op-prueba-${++n}`) => p('operacion', { op: { id, ap, trabajo, tipo, datos, momento: new Date().toISOString() } }) };
}
export const codigoAhora = (mas = 0) => codigo(SECRETO, pasoDe(Date.now()) + mas);
export const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 0xff, 0xd9]);
