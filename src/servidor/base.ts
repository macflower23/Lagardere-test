import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { lee, type Config } from './entorno.ts';

let hecho: { cfg: Config; db: Firestore; auth: Auth } | undefined;
export function base() {
  if (hecho) return hecho;
  const cfg = lee();
  const credencial = process.env.CREDENCIAL_FIREBASE;
  const app = getApps()[0] ?? initializeApp({ projectId: cfg.proyecto, ...(credencial && cfg.entorno !== 'local' && { credential: cert(JSON.parse(credencial)) }) });
  const db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });
  return (hecho = { cfg, db, auth: getAuth(app) });
}
export const ruta = {
  persona: (uid: string) => `personas/${uid}`,
  aeropuerto: (ap: string) => `aeropuertos/${ap}`,
  miembro: (ap: string, uid: string) => `aeropuertos/${ap}/miembros/${uid}`,
  trabajo: (ap: string, id: string) => `aeropuertos/${ap}/trabajos/${id}`,
  historial: (ap: string, id: string) => `aeropuertos/${ap}/historial/${id}`,
  importe: (ap: string, id: string) => `aeropuertos/${ap}/importes/${id}`,
  certificacion: (ap: string, mes: string) => `aeropuertos/${ap}/certificaciones/${mes}`,
  albaran: (ap: string, id: string) => `aeropuertos/${ap}/albaranes/${id}`,
  importeAlbaran: (ap: string, id: string) => `aeropuertos/${ap}/importesAlbaran/${id}`,
  contrato: (ap: string) => `aeropuertos/${ap}/reservado/contrato`,
  precios: (ap: string) => `aeropuertos/${ap}/reservado/precios`,
  catalogo: (ap: string) => `aeropuertos/${ap}/config/materiales`,
  festivos: (ap: string) => `aeropuertos/${ap}/config/festivos`,
  tipo: (ap: string, id: string) => `aeropuertos/${ap}/tipos/${id}`,
  serie: (ap: string, id: string) => `aeropuertos/${ap}/series/${id}`,
  zona: (ap: string, id: string) => `aeropuertos/${ap}/zonas/${id}`,
  formaZ: (ap: string, id: string, n: number) => `aeropuertos/${ap}/zonas/${id}/formas/${n}`,
  cfgVeg: (ap: string) => `aeropuertos/${ap}/config/vegetacion`,
  cfgPartes: (ap: string) => `aeropuertos/${ap}/config/partes`,
  informe: (ap: string, mes: string) => `aeropuertos/${ap}/informes/${mes}`,
  entrega: (ap: string, id: string) => `aeropuertos/${ap}/entregas/${id}`,
  aviso: (uid: string, id: string) => `personas/${uid}/avisos/${id}`,
  archivo: (ap: string, id: string) => `aeropuertos/${ap}/archivos/${id}`,
  registro: (ap: string, id: string) => `aeropuertos/${ap}/registro/${id}`,
  contador: (ap: string) => `aeropuertos/${ap}/privado/contadores`,
  secreto: (uid: string) => `secretos/${uid}`,
  dispositivo: (id: string) => `dispositivos/${id}`,
  invitacion: (id: string) => `invitaciones/${id}`,
  intento: (id: string) => `intentos/${id}`,
  sesion: (id: string) => `sesiones/${id}`,
  solicitud: (id: string) => `solicitudes/${id}`,
};
