// Prepara la base y le mete la copia migrada. Sin su propia clave puesta en el sitio no responde, y una vez
// estrenada la app se cierra para siempre. Si alguien del equipo ya ha entrado, no borra nada sin confirmarlo.
// Las cuentas de personas nunca se borran.
import { getSecurityRules } from 'firebase-admin/security-rules';
import { MODULOS, PERFIL, revisaMiembro, type Miembro, type Modulo } from '../comun/permisos.ts';
import { claveArchivo, TIPOS } from './archivos.ts';
import { base, ruta } from './base.ts';
import { huella, iguales } from './claves.ts';
import { almacenNube, cuentaFotos } from './nube.ts';
import { guardaSerie } from './preventivos.ts';
import { Fallo } from './respuesta.ts';
import { invita } from './sesion.ts';
import { tokenDe } from './uso.ts';

export function permitida(r: Request, env: Record<string, string | undefined> = process.env) {
  // CLAVE_CARGA es la huella (SHA-256) de la clave: quien la vea no puede cargar nada. La clave solo la tiene quien carga.
  // Al pegar es fácil que se cuele un salto de línea o un espacio, que no se ven.
  const clave = (env.CLAVE_CARGA ?? '').trim().toLowerCase(), trae = (r.headers.get('x-clave-carga') ?? '').trim();
  if (!/^[0-9a-f]{64}$/.test(clave)) return false;
  if (trae.length < 32 || !iguales(huella(trae), clave)) throw new Fallo('permiso', `La clave de carga no coincide con la del sitio. Han llegado ${trae.length} caracteres`);
  return true;
}
/** Solo datos de aeropuertos, y nunca los permisos de nadie. */
const RUTA = /^aeropuertos\/[A-Z]{3}(\/(?!miembros\/)[A-Za-z]+\/[\w-]{1,64}(\/[A-Za-z]+\/[\w-]{1,64})?)?$/;
type Persona = { uid: string; nombre: string; correo?: string; aps: string[]; perfil: Miembro['perfil'] };
type Paso =
  | { que: 'prepara'; reglas: string; indices: { collectionGroup: string }[] }
  | { que: 'vacia'; ap: string; confirma?: string }
  | { que: 'fichas'; l: [string, Record<string, unknown>][]; confirma?: string }
  | { que: 'cierra' }
  | { que: 'persona'; p: Persona }
  | { que: 'serie'; d: Parameters<typeof guardaSerie>[1] }
  | { que: 'archivo'; ap: string; id: string; modulo: string; tipo: string; origen: string }
  | { que: 'lee'; c: string; tras?: string }
  | { que: 'cuenta'; c: string };

const CIERRE = 'sistema/carga';
/** Desde que entra alguien más que el jefe de proyecto puede haber trabajo apuntado: hay que escribir el proyecto para borrarlo. */
async function sinNadie(confirma: unknown) {
  const { db, cfg } = base();
  if (cfg.entorno !== 'produccion' || confirma === cfg.proyecto) return;
  const de = [...new Set((await db.collection('invitaciones').where('usada', '==', true).get()).docs.map((x) => String(x.data().uid)))];
  for (const uid of de) if (!(await db.doc(ruta.persona(uid)).get()).data()?.direccion) throw new Fallo('estado', 'Ya hay gente usando la app: volver a cargar borraría lo que han apuntado');
}

export async function carga(d: Paso): Promise<unknown> {
  const { db, auth, cfg } = base();
  if ((await db.doc(CIERRE).get()).data()?.cerrada) throw new Fallo('estado', 'La carga está cerrada: la app ya se ha estrenado');
  switch (d.que) {
    case 'prepara': {
      if (cfg.entorno === 'local') throw new Fallo('datos', 'En local las reglas las pone el emulador');
      await getSecurityRules().releaseFirestoreRulesetFromSource(d.reglas);
      const t = await tokenDe(), mal: string[] = [];
      for (const { collectionGroup, ...i } of d.indices) {
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${cfg.proyecto}/databases/(default)/collectionGroups/${collectionGroup}/indexes`, { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': 'application/json' }, body: JSON.stringify(i) });
        if (!r.ok && r.status !== 409) mal.push(`${collectionGroup}: ${r.status}`);
      }
      return { mal };
    }
    case 'vacia': {
      if (!/^[A-Z]{3}$/.test(d.ap)) throw new Fallo('datos', 'Aeropuerto no válido');
      await sinNadie(d.confirma);
      for (const c of await db.doc(ruta.aeropuerto(d.ap)).listCollections()) {
        if (c.id === 'miembros') continue;
        const l = (await c.limit(c.id === 'tipos' || c.id === 'zonas' || c.id === 'certificaciones' ? 40 : 400).get()).docs;
        if (!l.length) continue;
        const dentro = ['tipos', 'zonas', 'certificaciones'].includes(c.id) ? (await Promise.all(l.map(async (x) => (await Promise.all((await x.ref.listCollections()).map((s) => s.get()))).flatMap((s) => s.docs)))).flat() : [];
        for (let i = 0, t = [...dentro, ...l]; i < t.length; i += 400) { const w = db.batch(); for (const x of t.slice(i, i + 400)) w.delete(x.ref); await w.commit(); }
        return { quedan: true };
      }
      return { quedan: false };
    }
    case 'fichas': {
      if (!Array.isArray(d.l) || d.l.length > 400 || !d.l.every(([r]) => RUTA.test(r))) throw new Fallo('datos', 'Fichas no válidas');
      await sinNadie(d.confirma);
      const w = db.batch();
      for (const [r, v] of d.l) w.set(db.doc(r), v);
      await w.commit();
      return { puestas: d.l.length };
    }
    case 'persona': {
      const { uid, nombre, correo = '', aps, perfil } = d.p, ya = (await db.doc(ruta.persona(uid)).get()).data();
      if (!/^[\w-]{3,40}$/.test(uid) || !PERFIL[perfil] || (perfil !== 'tecnico' && !correo)) throw new Fallo('datos', 'Persona no válida');
      if (!ya) {
        await auth.createUser({ uid, displayName: nombre, ...(correo && { email: correo }) }).catch((e) => { if (e.code !== 'auth/uid-already-exists') throw e; });
        await db.doc(ruta.persona(uid)).set({ nombre, correo, acceso: correo ? 'correo' : 'pin', activa: true, aeropuertos: [...aps].sort(), ...(perfil === 'jefe' && { direccion: true }) });
      }
      for (const ap of aps) {
        const modulos = ((await db.doc(ruta.aeropuerto(ap)).get()).data()?.modulos ?? []) as Modulo[], m: Miembro = { nombre, perfil, activo: true, modulos: MODULOS.filter((x) => modulos.includes(x)), permisos: PERFIL[perfil].permisos }, mal = revisaMiembro(m), r = db.doc(ruta.miembro(ap, uid));
        if (mal) throw new Fallo('datos', mal);
        if (!(await r.get()).exists) await r.set(m);
      }
      // Los técnicos reciben la suya desde la pantalla de Personas, cuando toque.
      return { invitacion: perfil === 'jefe' && !ya?.segundo ? await invita(uid, 'carga') : null };
    }
    case 'serie': {
      const j = (await db.collection('personas').where('direccion', '==', true).limit(1).get()).docs[0];
      if (!j) throw new Fallo('estado', 'Antes de las series hay que dar de alta al jefe de proyecto');
      return guardaSerie({ uid: j.id, nombre: 'Migración', id: 'migracion' } as Parameters<typeof guardaSerie>[0], d.d);
    }
    case 'archivo': {
      if (!TIPOS[d.tipo] || !/^(https:\/\/res\.cloudinary\.com\/|data:)/.test(d.origen)) throw new Fallo('datos', 'Origen no válido');
      // Si ya estaba, se queda la que hay: se puede repetir sin gastar de más.
      await almacenNube(cuentaFotos()).trae(claveArchivo(d.ap, d.id, d.modulo), d.tipo, d.origen);
      return { hecho: true };
    }
    case 'cierra': await db.doc(CIERRE).set({ cerrada: new Date().toISOString() }); return { hecho: true };
    case 'lee': {
      if (!/^aeropuertos\/[A-Z]{3}\/(trabajos|zonas|certificaciones)$/.test(d.c)) throw new Fallo('datos', 'Eso no se lee');
      const q = db.collection(d.c).orderBy('__name__'), l = (await (d.tras ? q.startAfter(d.tras) : q).limit(300).get()).docs;
      return { l: l.map((x) => x.data()), tras: l.length === 300 ? l.at(-1)!.id : null };
    }
    case 'cuenta':
      if (!/^aeropuertos\/[A-Z]{3}\/[A-Za-z]+$/.test(d.c)) throw new Fallo('datos', 'Eso no se cuenta');
      return { n: (await db.collection(d.c).count().get()).data().count };
    default: throw new Fallo('datos', 'No se entiende la petición');
  }
}
