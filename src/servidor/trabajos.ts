import { aplica, ErrorOp, esId, type Operacion, type TipoOp } from '../comun/operaciones.ts';
import { MODULO, puede, ve, type Miembro, type Modulo } from '../comun/permisos.ts';
import type { Movimiento, Trabajo } from '../comun/tipos.ts';
import type { Adjunto, Albaran } from '../comun/albaranes.ts';
import type { Importe } from '../comun/importes.ts';
import { claveArchivo, TIPOS, type Almacen } from './archivos.ts';
import { base, ruta } from './base.ts';
import { apVale } from './personas.ts';
import { avisa, paraTrabajo } from './avisos.ts';
import { Fallo } from './respuesta.ts';
import { fichaDe } from './preventivos.ts';
import { relleno } from './planificar.ts';
import type { Sesion } from './sesion.ts';
import { apunta, deZona, metros, mide } from './vegetacion.ts';


/** Comprueba, guarda y anota en una sola operación. Repetir un envío no cambia nada. */
export async function opera(s: Sesion, op: Operacion, almacen: Almacen) {
  const { db } = base(), ap = apVale(op?.ap);
  if (!esId(op.id) || !esId(op.trabajo) || !op.datos || typeof op.datos !== 'object') throw new Fallo('datos', 'Operación no válida');
  if (op.tipo === 'foto') {
    // Se busca en la carpeta del trabajo. Si el trabajo no está, lo dice la operación.
    const modulo = (await db.doc(ruta.trabajo(ap, op.trabajo)).get()).data()?.modulo;
    if (!esId(op.datos.archivo) || (modulo && !(await almacen.existe(claveArchivo(ap, op.datos.archivo, modulo), op.datos.tipo)))) throw new Fallo('noexiste', 'La foto no ha llegado todavía');
  }
  try {
    return await db.runTransaction(async (tx) => {
      const hr = db.doc(ruta.historial(ap, op.id)), tr = db.doc(ruta.trabajo(ap, op.trabajo));
      const [h, md, td] = await tx.getAll(hr, db.doc(ruta.miembro(ap, s.uid)), tr);
      const miembro = (md!.data() as Miembro | undefined) ?? null, antes = (td!.data() as Trabajo | undefined) ?? null;
      if (h!.exists) {
        if (h!.data()!.por !== s.uid) throw new Fallo('datos', 'Operación no válida');
        return { version: antes?.version ?? 0, numero: antes?.numero, repetida: true };
      }
      if (!miembro?.activo) throw new Fallo('permiso', 'Tu acceso está dado de baja');

      const envio = structuredClone(op) as Operacion;
      const tec = envio.tipo === 'crear' ? envio.datos.tecnicos : envio.tipo === 'editar' ? envio.datos.cambios?.tecnicos : undefined;
      if (tec && typeof tec === 'object') {
        const mod = envio.tipo === 'crear' ? envio.datos.modulo : antes?.modulo, ids = Object.keys(tec).filter(esId).slice(0, 12);
        const ms = ids.length ? await tx.getAll(...ids.map((u) => db.doc(ruta.miembro(ap, u)))) : [];
        ms.forEach((x, i) => {
          const m = x.data() as Miembro | undefined, ya = antes?.tecnicos[ids[i]!];
          if (!ya && !(mod && ve(m, mod) && puede(m, 'trabajar'))) throw new Fallo('datos', 'Esa persona no puede hacer este trabajo');
          tec[ids[i]!] = m?.nombre ?? ya!;
        });
      }
      if (envio.tipo === 'crear') {
        const c = envio.datos;
        delete c.ficha;
        if (c.labor && c.zonaId !== undefined) Object.assign(c, await deZona(tx, ap, c.zonaId, c.labor));
        if (c.tipo !== undefined && puede(miembro, 'planificar')) {
          const t = await fichaDe(tx, ap, c.tipo, c.modulo, c.previsto, c.aposta === true);
          Object.assign(c, { ficha: t, tipoVersion: t.version, descripcion: c.descripcion || t.descripcion, categoria: t.nombre, lugar: c.lugar || relleno(t, c.previsto).lugar, hasta: c.hasta || relleno(t, c.previsto).hasta || '' });
        }
      }
      if (envio.tipo === 'foto') {
        const a = (await tx.get(db.doc(ruta.archivo(ap, envio.datos.archivo)))).data();
        if (!a || a.trabajo !== op.trabajo || a.por !== s.uid || a.tipo !== envio.datos.tipo) throw new Fallo('datos', 'Esa foto no es de este trabajo');
      }

      if (envio.tipo === 'pintar') Object.assign(envio.datos, await mide(tx, ap, antes, envio.datos));

      const en = new Date().toISOString();
      const { trabajo, cambios } = aplica(antes, envio, { uid: s.uid, nombre: miembro.nombre, miembro }, en);
      if (envio.tipo === 'completar' && trabajo.labor === 'corte' && trabajo !== antes) { const p = await metros(tx, ap, trabajo); if (p) trabajo.pasada = p; }
      const zona = trabajo === antes ? null : await apunta(tx, ap, antes, trabajo);
      let suma: (() => void) | undefined;
      if (!antes) {
        const cr = db.doc(ruta.contador(ap)), n = ((await tx.get(cr)).data()?.[trabajo.modulo] ?? 0) + 1;
        trabajo.numero = MODULO[trabajo.modulo].letra + String(n).padStart(trabajo.modulo === 'incidencias' ? 4 : 3, '0');
        suma = () => { tx.set(cr, { [trabajo.modulo]: n }, { merge: true }); };
      }
      const avisos = trabajo === antes ? [] : await paraTrabajo(tx, ap, envio, antes, trabajo, { uid: s.uid, nombre: miembro.nombre }, zona?.pasa);
      suma?.();
      zona?.escribe();
      if (trabajo !== antes) tx.set(tr, trabajo);
      avisa(tx, op.id, avisos);
      if (cambios.length) {
        const mov: Movimiento = { ...(trabajo !== antes && trabajo.cambiado), por: s.uid, nombre: miembro.nombre, en, id: op.id, trabajo: op.trabajo, modulo: trabajo.modulo, tipo: op.tipo satisfies TipoOp, cambios, reservado: false };
        tx.set(hr, mov);
      }
      return { version: trabajo.version, numero: trabajo.numero };
    });
  } catch (e) {
    if (e instanceof ErrorOp) throw new Fallo(e.codigo, e.message, e.conflictos.length ? { conflictos: e.conflictos } : {});
    throw e;
  }
}

async function miembroVe(s: Sesion, ap: string, modulo: unknown) {
  const m = (await base().db.doc(ruta.miembro(ap, s.uid)).get()).data() as Miembro | undefined;
  if (!m || !ve(m, modulo as Trabajo['modulo'])) throw new Fallo('permiso', 'No tienes acceso a este trabajo');
  return m;
}
/** Un archivo ya subido por esta misma persona para ese trabajo o albarán. */
export async function archivoPropio(s: Sesion, ap: string, id: unknown, dueno: string, tipo: unknown, modulo: Modulo, almacen: Almacen) {
  if (!esId(id) || !(await almacen.existe(claveArchivo(ap, id, modulo), String(tipo)))) throw new Fallo('noexiste', 'El archivo no ha llegado todavía');
  const a = (await base().db.doc(ruta.archivo(ap, id)).get()).data();
  if (!a || a.trabajo !== dueno || a.por !== s.uid || a.tipo !== tipo) throw new Fallo('datos', 'Ese archivo no es de aquí');
}
export async function permisoArchivo(s: Sesion, d: { ap?: unknown; id?: unknown; trabajo?: unknown; modulo?: unknown; tipo?: unknown; bytes?: unknown }, almacen: Almacen) {
  const { db } = base(), ap = apVale(d.ap), t = TIPOS[String(d.tipo)];
  if (!esId(d.id) || !esId(d.trabajo) || !t) throw new Fallo('datos', 'Archivo no válido');
  if (typeof d.bytes !== 'number' || d.bytes <= 0 || d.bytes > t.max) throw new Fallo('datos', 'El archivo es demasiado grande');
  if (!puede(await miembroVe(s, ap, d.modulo), String(d.tipo).startsWith('image/') ? 'trabajar' : 'planificar')) throw new Fallo('permiso', 'No tienes permiso para subir archivos');
  const ref = db.doc(ruta.archivo(ap, d.id)), ya = (await ref.get()).data();
  if (ya && (ya.por !== s.uid || ya.trabajo !== d.trabajo)) throw new Fallo('datos', 'Archivo no válido');
  if (!ya) await ref.set({ trabajo: d.trabajo, modulo: d.modulo, tipo: d.tipo, bytes: d.bytes, por: s.uid, en: new Date().toISOString() });
  return almacen.permiso(claveArchivo(ap, d.id, ya?.modulo ?? d.modulo), String(d.tipo));
}
/** Direcciones para ver las fotos de un trabajo. Caducan en una hora. */
export async function enlaces(s: Sesion, d: { ap?: unknown; trabajo?: unknown; de?: unknown }, almacen: Almacen) {
  const ap = apVale(d.ap);
  if (d.de === 'presupuesto' || d.de === 'albaran') {
    if (!esId(d.trabajo)) throw new Fallo('datos', 'Documento no válido');
    const m = await miembroVe(s, ap, 'incidencias'), pre = d.de === 'presupuesto';
    if (!puede(m, 'importes') && (pre || !puede(m, 'planificar'))) throw new Fallo('permiso', 'No tienes acceso a este documento');
    const x = (await base().db.doc((pre ? ruta.importe : ruta.albaran)(ap, d.trabajo)).get()).data() as (Importe & Albaran) | undefined;
    const l = Object.values((pre ? x?.presupuesto?.documentos : x?.adjuntos) ?? {}) as Adjunto[];
    return { enlaces: Object.fromEntries(l.filter((f) => !f.baja).map((f) => [f.archivo, almacen.enlace(claveArchivo(ap, f.archivo, 'incidencias'), f.tipo)])) };
  }
  if (d.de === 'tipo') {
    // Los planos y las imágenes de un tipo, también los de versiones anteriores: un trabajo antiguo los sigue enseñando.
    if (!esId(d.trabajo)) throw new Fallo('datos', 'Tipo no válido');
    const tp = (await base().db.doc(ruta.tipo(ap, d.trabajo)).get()).data();
    if (!tp) throw new Fallo('noexiste', 'Este tipo no existe');
    await miembroVe(s, ap, tp.modulo);
    const l = (await base().db.collection(`aeropuertos/${ap}/archivos`).where('trabajo', '==', d.trabajo).get()).docs;
    return { enlaces: Object.fromEntries(l.map((x) => [x.id, almacen.enlace(claveArchivo(ap, x.id, x.data().modulo), x.data().tipo)])) };
  }
  if (d.de === 'entrega' || d.de === 'logo') {
    const e = d.de === 'entrega' ? (esId(d.trabajo) ? (await base().db.doc(ruta.entrega(ap, d.trabajo)).get()).data() : undefined) : (await base().db.doc(ruta.cfgPartes(ap)).get()).data(), archivo = d.de === 'entrega' ? e?.archivo : e?.logo;
    await miembroVe(s, ap, e?.documento === 'limpieza' ? 'limpieza' : 'vegetacion');
    return { enlaces: archivo ? { [archivo]: almacen.enlace(claveArchivo(ap, archivo, 'vegetacion'), d.de === 'entrega' ? 'application/pdf' : 'image/jpeg') } : {} };
  }
  if (!esId(d.trabajo)) throw new Fallo('datos', 'Trabajo no válido');
  const t = (await base().db.doc(ruta.trabajo(ap, d.trabajo)).get()).data() as Trabajo | undefined;
  if (!t) throw new Fallo('noexiste', 'Este trabajo no existe');
  await miembroVe(s, ap, t.modulo);
  return { enlaces: Object.fromEntries(Object.values(t.fotos).filter((f) => !f.baja).map((f) => [f.archivo, almacen.enlace(claveArchivo(ap, f.archivo, t.modulo), f.tipo)])) };
}
