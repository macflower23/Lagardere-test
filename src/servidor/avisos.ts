import type { Transaction } from 'firebase-admin/firestore';
import { AVISOS, type Aviso, type TipoAviso } from '../comun/avisos.ts';
import { estaFuera, type Operacion } from '../comun/operaciones.ts';
import { puede, ve, type Miembro } from '../comun/permisos.ts';
import type { Trabajo } from '../comun/tipos.ts';
import { base, ruta } from './base.ts';
import { apVale } from './personas.ts';
import { Fallo } from './respuesta.ts';
import type { Sesion } from './sesion.ts';

export type Envio = [uid: string, a: Aviso];
export async function gente(tx: Transaction, ap: string): Promise<(Miembro & { uid: string })[]> {
  return (await tx.get(base().db.collection(`aeropuertos/${ap}/miembros`))).docs.map((d) => ({ uid: d.id, ...(d.data() as Miembro) }));
}
const quiere = (m: Miembro, t: TipoAviso) => m.activo && !m.sinAviso?.includes(t);

/** A quién hay que avisar de lo que acaba de pasar. Nunca a quien lo ha hecho. */
export async function paraTrabajo(tx: Transaction, ap: string, op: Operacion, antes: Trabajo | null, t: Trabajo, yo: { uid: string; nombre: string }, pasa = ''): Promise<Envio[]> {
  const nuevos = Object.keys(t.tecnicos).filter((u) => !antes?.tecnicos[u] && u !== yo.uid);
  const menciones = op.tipo === 'comentar' && Array.isArray(op.datos.menciones) ? op.datos.menciones.slice(0, 20) : [];
  const fuera = !!pasa || (estaFuera(t) && !(antes && estaFuera(antes))), aviso = op.tipo === 'crear' && (!t.labor || t.labor === 'aviso' || t.labor === 'peligro' || t.labor === 'actuacion');
  if (!nuevos.length && !menciones.length && !fuera && !aviso) return [];
  const g = (await gente(tx, ap)).filter((m) => m.uid !== yo.uid && ve(m, t.modulo)), l: Envio[] = [];
  const mete = (uid: string, tipo: TipoAviso, texto: string) => l.push([uid, { ap, trabajo: t.id, modulo: t.modulo, tipo, texto: texto.slice(0, 200), titulo: t.titulo, por: yo.nombre, en: t.cambiado.en }]);
  const autor = aviso ? (await tx.get(base().db.doc(ruta.miembro(ap, yo.uid)))).data() as Miembro | undefined : undefined;
  for (const m of g) {
    if (menciones.includes(m.uid) && quiere(m, 'mencion') && op.tipo === 'comentar') mete(m.uid, 'mencion', op.datos.texto);
    if (nuevos.includes(m.uid) && quiere(m, 'asignado')) mete(m.uid, 'asignado', t.lugar);
    if (puede(m, 'planificar') && fuera && quiere(m, 'limite')) mete(m.uid, 'limite', pasa || 'Medida fuera de límite');
    if (puede(m, 'planificar') && aviso && (t.modulo === 'incidencias' || !puede(autor, 'planificar')) && quiere(m, 'nueva')) mete(m.uid, 'nueva', t.lugar || t.descripcion);
  }
  return l;
}
export function avisa(tx: Transaction, id: string, l: Envio[]) {
  for (const [uid, a] of l) tx.set(base().db.doc(ruta.aviso(uid, `${id}-${a.tipo}`)), a);
}
/** Un aviso visto se borra: lo que pasó sigue en el historial del trabajo. */
export async function limpia(s: Sesion, d: { trabajo?: unknown; ids?: unknown }) {
  const { db } = base(), ids = Array.isArray(d.ids) ? d.ids.filter((x) => typeof x === 'string' && /^[\w-]{4,90}$/.test(x)).slice(0, 100) : [];
  const w = db.batch();
  for (const id of ids) w.delete(db.doc(ruta.aviso(s.uid, id as string)));
  await w.commit();
  return { hecho: true };
}
export async function preferencias(s: Sesion, d: { ap?: unknown; sinAviso?: unknown }) {
  const ap = apVale(d.ap), l = Array.isArray(d.sinAviso) ? d.sinAviso.filter((x) => AVISOS.includes(x)) : [], ref = base().db.doc(ruta.miembro(ap, s.uid));
  if (!((await ref.get()).data() as Miembro | undefined)?.activo) throw new Fallo('permiso', 'Tu acceso está dado de baja');
  await ref.update({ sinAviso: l });
  return { hecho: true };
}
