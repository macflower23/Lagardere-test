import { adjuntosDe, type Albaran } from '../comun/albaranes.ts';
import { esImporte, eur } from '../comun/dinero.ts';
import { esDia } from '../comun/fechas.ts';
import { esId, type Cambio } from '../comun/operaciones.ts';
import { puede, ve } from '../comun/permisos.ts';
import type { Autoria, Movimiento, Trabajo } from '../comun/tipos.ts';
import type { Almacen } from './archivos.ts';
import { base, ruta } from './base.ts';
import { azar } from './claves.ts';
import { apVale } from './personas.ts';
import { Fallo } from './respuesta.ts';
import { exige, type Sesion } from './sesion.ts';
import { archivoPropio } from './trabajos.ts';

async function entra(s: Sesion, d: { ap?: unknown; id?: unknown }) {
  const ap = apVale(d.ap), m = await exige(s, ap, 'planificar');
  if (!ve(m, 'incidencias')) throw new Fallo('permiso', 'No tienes acceso a los albaranes');
  if (!esId(d.id)) throw new Fallo('datos', 'Albarán no válido');
  return { ap, m, id: d.id, f: { por: s.uid, nombre: m.nombre, en: new Date().toISOString() } as Autoria };
}
const texto = (v: unknown, max: number, que: string) => { const t = typeof v === 'string' ? v.trim() : ''; if (t.length > max) throw new Fallo('datos', `${que}: máximo ${max} caracteres`); return t; };
const mov = (ap: string, id: string, f: Autoria, cambios: Cambio[], reservado = false): [FirebaseFirestore.DocumentReference, Movimiento] => {
  const k = azar(15);
  return [base().db.doc(ruta.historial(ap, k)), { ...f, id: k, trabajo: id, modulo: 'incidencias', tipo: 'albaran', cambios, reservado }];
};
export async function guarda(s: Sesion, d: { ap?: unknown; id?: unknown; version?: unknown; titulo?: unknown; fecha?: unknown; proveedor?: unknown; numero?: unknown; trabajos?: unknown; importe?: unknown }) {
  const { db } = base(), { ap, m, id, f } = await entra(s, d);
  if (!esDia(d.fecha)) throw new Fallo('datos', 'Fecha no válida');
  const ids = Array.isArray(d.trabajos) ? [...new Set(d.trabajos)].filter(esId).slice(0, 40) : [], cambiaImporte = d.importe !== undefined;
  if (cambiaImporte && (!puede(m, 'importes') || (d.importe !== null && !esImporte(d.importe)))) throw new Fallo('permiso', 'No puedes cambiar el importe');
  const campos = { titulo: texto(d.titulo, 160, 'Título'), fecha: d.fecha, proveedor: texto(d.proveedor, 120, 'Proveedor'), numero: texto(d.numero, 40, 'Número') };
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.albaran(ap, id)), ir = db.doc(ruta.importeAlbaran(ap, id)), cr = db.doc(ruta.contador(ap));
    const [a, i, c] = await tx.getAll(ref, ir, cr), v = a!.data() as Albaran | undefined;
    if ((v?.version ?? 0) !== d.version) throw new Fallo('conflicto', `${v?.cambiado.nombre ?? 'Alguien'} acaba de cambiarlo. Míralo y repite`);
    if (v?.baja) throw new Fallo('estado', 'Este albarán está dado de baja');
    const ts = ids.length ? await tx.getAll(...ids.map((x) => db.doc(ruta.trabajo(ap, x)))) : [], n = v ? 0 : (c!.data()?.albaranes ?? 0) + 1;
    const trabajos = Object.fromEntries(ts.filter((x) => x.exists && x.data()!.modulo === 'incidencias').map((x) => { const t = x.data() as Trabajo; return [x.id, { numero: t.numero ?? '', titulo: t.titulo }]; }));
    const nuevo: Albaran = { ...(v ?? { id, codigo: `ALB-${String(n).padStart(4, '0')}`, adjuntos: {}, creado: f, vivo: true, version: 0 }), ...campos, trabajos, cambiado: f, version: (v?.version ?? 0) + 1 };
    if (!v) tx.set(cr, { albaranes: n }, { merge: true });
    tx.set(ref, nuevo);
    const lista = (x?: Albaran) => Object.values(x?.trabajos ?? {}).map((t) => t.numero).join(', ');
    const NOM = { titulo: 'Título', fecha: 'Fecha', proveedor: 'Proveedor', numero: 'Número' } as const, cs: Cambio[] = v ? [] : [{ campo: 'Albarán creado', antes: '', despues: campos.titulo }];
    if (v) for (const k of Object.keys(NOM) as (keyof typeof NOM)[]) if (v[k] !== campos[k]) cs.push({ campo: NOM[k], antes: v[k], despues: campos[k] });
    if (v && lista(v) !== lista(nuevo)) cs.push({ campo: 'Incidencias', antes: lista(v), despues: lista(nuevo) });
    if (cs.length) tx.set(...mov(ap, id, f, cs));
    const vi = (i!.data()?.importe ?? null) as number | null;
    if (cambiaImporte && vi !== d.importe) {
      tx.set(ir, { importe: d.importe });
      tx.set(...mov(ap, id, f, [{ campo: 'Importe', antes: vi === null ? '' : eur(vi), despues: d.importe === null ? '' : eur(d.importe as number) }], true));
    }
    return { version: nuevo.version, codigo: nuevo.codigo };
  });
}
export async function adjunta(s: Sesion, d: { ap?: unknown; id?: unknown; adjunto?: unknown; archivo?: unknown; nombre?: unknown; tipo?: unknown; quitar?: unknown }, almacen: Almacen) {
  const { db } = base(), { ap, id, f } = await entra(s, d), x = d.adjunto;
  if (!esId(x)) throw new Fallo('datos', 'Archivo no válido');
  if (d.quitar !== true) await archivoPropio(s, ap, d.archivo, id, d.tipo, 'incidencias', almacen);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.albaran(ap, id)), v = (await tx.get(ref)).data() as Albaran | undefined;
    if (!v || v.baja) throw new Fallo('noexiste', 'Este albarán no está');
    const ya = v.adjuntos[x];
    if (d.quitar === true ? !ya || ya.baja : ya) return { version: v.version };
    if (!ya && adjuntosDe(v).length >= 30) throw new Fallo('datos', 'Máximo 30 archivos por albarán');
    const nuevo = ya ? { ...ya, baja: f } : { ...f, archivo: d.archivo as string, nombre: texto(d.nombre, 160, 'Nombre') || 'Archivo', tipo: d.tipo as string };
    tx.set(ref, { ...v, adjuntos: { ...v.adjuntos, [x]: nuevo }, cambiado: f, version: v.version + 1 });
    tx.set(...mov(ap, id, f, [{ campo: 'Archivo', antes: ya ? ya.nombre : '', despues: ya ? '' : nuevo.nombre }]));
    return { version: v.version + 1 };
  });
}
export async function baja(s: Sesion, d: { ap?: unknown; id?: unknown; recuperar?: unknown }) {
  const { db } = base(), { ap, id, f } = await entra(s, d), vuelve = d.recuperar === true;
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.albaran(ap, id)), v = (await tx.get(ref)).data() as Albaran | undefined;
    if (!v) throw new Fallo('noexiste', 'Este albarán no está');
    if (!!v.baja === !vuelve) return { version: v.version };
    const { baja: _, ...r } = v;
    tx.set(ref, { ...r, ...(!vuelve && { baja: f }), vivo: vuelve, cambiado: f, version: v.version + 1 });
    tx.set(...mov(ap, id, f, [{ campo: vuelve ? 'Recuperado' : 'Dado de baja', antes: '', despues: v.titulo }]));
    return { version: v.version + 1 };
  });
}
