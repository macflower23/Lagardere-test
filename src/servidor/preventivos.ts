import type { DocumentReference, Transaction } from 'firebase-admin/firestore';
import { esDia, esHora, enCorto, hoy, type Dia } from '../comun/fechas.ts';
import { COLORES, type Tipo } from '../comun/fichas.ts';
import { ErrorOp, esId, leeBloques } from '../comun/operaciones.ts';
import { MODULO, MODULOS, puede, ve, type Miembro, type Modulo } from '../comun/permisos.ts';
import { esFestivos, horizonte, leeRegla, nombreRegla, type Ciclo, type Festivos, type Serie } from '../comun/series.ts';
import type { Autoria, Trabajo } from '../comun/tipos.ts';
import { avisa } from './avisos.ts';
import { base, ruta } from './base.ts';
import { azar } from './claves.ts';
import { apVale } from './personas.ts';
import { idDe, igual, intacto, planifica, relleno, repasa, type Plan } from './planificar.ts';
import { Fallo } from './respuesta.ts';
import { exige, type Sesion } from './sesion.ts';
import { claveArchivo } from './trabajos.ts';
import type { Almacen } from './archivos.ts';

type D = Record<string, unknown>;
const txt = (v: unknown, max: number, que: string, falta = false) => { const t = typeof v === 'string' ? v.trim() : ''; if (t.length > max) throw new Fallo('datos', `${que}: máximo ${max} caracteres`); if (falta && !t) throw new Fallo('datos', `Falta: ${que.toLowerCase()}`); return t; };
const cambiado = (quien = 'Alguien') => new Fallo('conflicto', `${quien} acaba de cambiarlo. Míralo y repite si sigue haciendo falta`);
const SISTEMA: Omit<Autoria, 'en'> = { por: 'sistema', nombre: 'Planificación' };
async function entra(s: Sesion, d: D) {
  const ap = apVale(d.ap), m = await exige(s, ap, 'planificar'), f: Autoria = { por: s.uid, nombre: m.nombre, en: new Date().toISOString() };
  return { db: base().db, ap, m, f };
}
const conModulo = (m: Miembro, mod: unknown): Modulo => { if (!MODULOS.includes(mod as Modulo) || mod === 'incidencias' || !ve(m, mod as Modulo)) throw new Fallo('permiso', 'No tienes acceso a ese módulo'); return mod as Modulo; };
/** Las comprobaciones que comparte con las operaciones del móvil hablan su propio idioma de errores. */
const lee = <T>(h: () => T): T => { try { return h(); } catch (e) { if (e instanceof ErrorOp) throw new Fallo(e.codigo, e.message); throw e; } };
const festivosDe = async (tx: Transaction, ap: string): Promise<Festivos> => ((await tx.get(base().db.doc(ruta.festivos(ap)))).data()?.dias ?? {}) as Festivos;

function leeCiclo(v: unknown): Ciclo | undefined {
  if (v === undefined || v === null) return undefined;
  const c = v as Ciclo, l = Array.isArray(c.lugares) ? c.lugares.map((x) => txt(x, 160, 'Ubicación')).filter(Boolean) : [];
  if (!l.length) return undefined;
  if ((c.cada !== 'laborable' && c.cada !== 'mes') || !esDia(c.desde) || l.length > 120 || !Number.isInteger(c.empieza) || c.empieza < 1 || c.empieza > l.length) throw new Fallo('datos', 'Las ubicaciones que rotan no son válidas');
  return { cada: c.cada, desde: c.desde, empieza: c.empieza, lugares: l };
}

/* ---------- Planificar ---------- */
interface Cuenta { creados: number; cambiados: number; quitados: number }
const suma = (a: Cuenta, b: Cuenta): Cuenta => ({ creados: a.creados + b.creados, cambiados: a.cambiados + b.cambiados, quitados: a.quitados + b.quitados });
const NADA: Cuenta = { creados: 0, cambiados: 0, quitados: 0 };
const deTipo = (ap: string, tipo: string, desde: Dia) => base().db.collection(`aeropuertos/${ap}/trabajos`).where('tipo', '==', tipo).where('previsto', '>=', desde);

/** Deja la serie como dice su regla de aquí a doce meses. Repetirlo no cambia nada. */
async function sincroniza(tx: Transaction, ap: string, serie: Serie, tipo: Tipo, f: Autoria, o: { antes?: { serie: Serie; tipo: Tipo } | undefined; desde?: Dia; festivos?: Festivos } = {}): Promise<{ cuenta: Cuenta; serie: Serie; escribe: () => void; primero: Trabajo | undefined }> {
  const { db } = base(), H = hoy(), desde = o.desde && o.desde > H ? o.desde : H, hasta = horizonte(H);
  const festivos = o.festivos ?? (await festivosDe(tx, ap)), hay = (await tx.get(deTipo(ap, tipo.id, desde))).docs.map((x) => x.data() as Trabajo);
  const e = { serie, tipo, festivos, hoy: H, desde, hasta, f, ...(o.antes && { antes: o.antes }) };
  let p: Plan = planifica({ ...e, hay });
  if (p.crear.length) {
    // Alguno puede estar movido a un día anterior y no salir en la búsqueda.
    const ya = (await tx.getAll(...p.crear.map((t) => db.doc(ruta.trabajo(ap, t.id))))).filter((x) => x.exists).map((x) => x.data() as Trabajo);
    if (ya.length) p = planifica({ ...e, hay: [...hay, ...ya] });
  }
  const cr = db.doc(ruta.contador(ap)), n0 = p.crear.length ? (((await tx.get(cr)).data()?.[tipo.modulo] ?? 0) as number) : 0;
  const crear = p.crear.sort((a, b) => a.previsto.localeCompare(b.previsto)).map((t, i) => ({ ...t, numero: MODULO[tipo.modulo].letra + String(n0 + i + 1).padStart(3, '0') }));
  return {
    cuenta: { creados: crear.length, cambiados: p.cambiar.length, quitados: p.quitar.length + p.borrar.length }, primero: crear[0], serie: { ...serie, hecha: hasta, tipoVersion: tipo.version },
    escribe: () => {
      if (crear.length) tx.set(cr, { [tipo.modulo]: n0 + crear.length }, { merge: true });
      for (const t of crear) tx.create(db.doc(ruta.trabajo(ap, t.id)), t);
      for (const t of [...p.cambiar, ...p.quitar]) tx.set(db.doc(ruta.trabajo(ap, t.id)), t);
      for (const id of p.borrar) tx.delete(db.doc(ruta.trabajo(ap, id)));
    },
  };
}
const seriesDe = async (ap: string, tipo?: string): Promise<Serie[]> => {
  const q = base().db.collection(`aeropuertos/${ap}/series`).where('activa', '==', true);
  return (await (tipo ? q.where('tipo', '==', tipo) : q).get()).docs.map((x) => x.data() as Serie);
};
/** Vuelve a leer la serie y su tipo dentro de la operación: puede haber cambiado entre medias. */
const repasaSerie = (ap: string, id: string, f: Autoria, o: { tipoAntes?: Tipo; soloLoNuevo?: boolean } = {}) => base().db.runTransaction(async (tx) => {
  const { db } = base(), sr = db.doc(ruta.serie(ap, id)), serie = (await tx.get(sr)).data() as Serie | undefined;
  if (!serie?.activa) return NADA;
  const tipo = (await tx.get(db.doc(ruta.tipo(ap, serie.tipo)))).data() as Tipo | undefined;
  if (!tipo?.activo) return NADA;
  const alDia = serie.tipoVersion === tipo.version, antes = alDia ? undefined : o.tipoAntes?.version === serie.tipoVersion ? o.tipoAntes : ((await tx.get(db.doc(`${ruta.tipo(ap, tipo.id)}/versiones/${serie.tipoVersion}`))).data() as Tipo | undefined);
  if (o.soloLoNuevo && alDia && serie.hecha >= horizonte(hoy())) return NADA;
  const r = await sincroniza(tx, ap, serie, tipo, f, { antes: antes && { serie, tipo: antes }, ...(o.soloLoNuevo && alDia && { desde: serie.hecha }) });
  r.escribe();
  tx.set(sr, r.serie);
  return r.cuenta;
});
async function repasaSeries(ap: string, l: Serie[], f: Autoria, o: Parameters<typeof repasaSerie>[3] = {}): Promise<Cuenta> {
  let c = NADA;
  for (const s of l) c = suma(c, await repasaSerie(ap, s.id, f, o));
  return c;
}
/** Cada noche: añade los días nuevos y termina lo que se quedara a medias. */
export async function mantiene(): Promise<Record<string, Cuenta>> {
  const l: Record<string, Cuenta> = {}, f = { ...SISTEMA, en: new Date().toISOString() };
  for (const a of (await base().db.collection('aeropuertos').get()).docs) l[a.id] = await repasaSeries(a.id, await seriesDe(a.id), f, { soloLoNuevo: true });
  return l;
}

/* ---------- Tipos ---------- */
export async function guardaTipo(s: Sesion, d: D, almacen: Almacen) {
  const { db, ap, m, f } = await entra(s, d), x = (d.tipo ?? {}) as Tipo, id = d.id;
  if (!esId(id)) throw new Fallo('datos', 'Tipo no válido');
  const modulo = conModulo(m, x.modulo), ciclo = leeCiclo(x.ciclo), bloques = lee(() => leeBloques(x.bloques));
  const p = { nombre: txt(x.nombre, 120, 'Nombre', true), descripcion: txt(x.descripcion, 4000, 'Qué hacer'), importante: txt(x.importante, 2000, 'Importante'), herramienta: txt(x.herramienta, 160, 'Herramienta'), lugar: txt(x.lugar, 160, 'Lugar'), color: Object.hasOwn(COLORES, x.color) ? x.color : 'azul' as const, fotoOpcional: x.fotoOpcional === true, bloques, ...(ciclo && { ciclo }), ...((x.dura === 'semana' || x.dura === 'mes') && { dura: x.dura }) };
  for (const b of bloques) if (b.archivo && !(await almacen.existe(claveArchivo(ap, b.archivo), String((await db.doc(ruta.archivo(ap, b.archivo)).get()).data()?.tipo ?? 'image/jpeg')))) throw new Fallo('noexiste', 'La imagen no ha llegado todavía');
  const r = await db.runTransaction(async (tx) => {
    const tr = db.doc(ruta.tipo(ap, id)), v = (await tx.get(tr)).data() as Tipo | undefined;
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado.nombre);
    if (v && v.modulo !== modulo) throw new Fallo('datos', 'Un tipo no cambia de módulo');
    const nuevo: Tipo = { ...p, id, modulo, activo: true, version: (v?.version ?? 0) + 1, cambiado: f };
    // Los que se pusieron a mano y nadie ha empezado también se ponen al día.
    const sueltos = v ? (await tx.get(deTipo(ap, id, hoy()))).docs.map((y) => y.data() as Trabajo).filter((t) => !t.serie && !t.baja && intacto(t)) : [];
    let n = 0;
    for (const t of sueltos) {
      const { lugar, ...viejo } = relleno(v!, t.previsto), { lugar: _, ...nue } = relleno(nuevo, t.previsto), y = repasa(t, viejo, nue, f);
      if (y) { tx.set(db.doc(ruta.trabajo(ap, t.id)), y); n++; }
    }
    tx.set(tr, nuevo);
    tx.set(db.doc(`${ruta.tipo(ap, id)}/versiones/${nuevo.version}`), nuevo);
    return { v, version: nuevo.version, n };
  });
  const c = r.v ? await repasaSeries(ap, await seriesDe(ap, id), f, { tipoAntes: r.v }) : NADA;
  return { version: r.version, cambiados: c.cambiados + r.n };
}
export async function bajaTipo(s: Sesion, d: D) {
  const { db, ap, m, f } = await entra(s, d), id = d.id;
  if (!esId(id)) throw new Fallo('datos', 'Tipo no válido');
  if (d.activo !== true && (await seriesDe(ap, id)).length) throw new Fallo('estado', 'Tiene series en marcha. Quítalas antes');
  return db.runTransaction(async (tx) => {
    const tr = db.doc(ruta.tipo(ap, id)), v = (await tx.get(tr)).data() as Tipo | undefined;
    if (!v) throw new Fallo('noexiste', 'Este tipo no existe');
    conModulo(m, v.modulo);
    if (v.version !== d.version) throw cambiado(v.cambiado.nombre);
    tx.set(tr, { ...v, activo: d.activo === true, version: v.version + 1, cambiado: f });
    tx.set(db.doc(`${ruta.tipo(ap, id)}/versiones/${v.version + 1}`), { ...v, activo: d.activo === true, version: v.version + 1, cambiado: f });
    return { version: v.version + 1 };
  });
}

/* ---------- Series ---------- */
export async function guardaSerie(s: Sesion, d: D) {
  const { db, ap, m, f } = await entra(s, d), x = (d.serie ?? {}) as Serie, id = d.id, regla = leeRegla(x.regla), H = hoy();
  if (!esId(id) || id.length > 48 || !esId(x.tipo) || !regla) throw new Fallo('datos', 'Serie no válida');
  if (!esDia(x.desde)) throw new Fallo('datos', 'Fecha no válida');
  if (x.hora && !esHora(x.hora)) throw new Fallo('datos', 'Hora no válida');
  const ids = Object.keys(x.tecnicos ?? {}).filter(esId).slice(0, 12);
  return db.runTransaction(async (tx) => {
    const sr = db.doc(ruta.serie(ap, id)), [sd, td, ...ms] = await tx.getAll(sr, db.doc(ruta.tipo(ap, x.tipo)), ...ids.map((u) => db.doc(ruta.miembro(ap, u))));
    const v = sd!.data() as Serie | undefined, tipo = td!.data() as Tipo | undefined;
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambios.at(-1)?.nombre);
    if (v && !v.activa) throw new Fallo('estado', 'Esta serie está quitada');
    if (!tipo?.activo) throw new Fallo('noexiste', 'Ese tipo ya no se usa');
    if (v && v.tipo !== x.tipo) throw new Fallo('datos', 'Una serie no cambia de tipo');
    conModulo(m, tipo.modulo);
    if (x.desde < H && x.desde !== v?.desde) throw new Fallo('datos', 'La serie no puede empezar antes de hoy');
    if (x.desde > horizonte(H)) throw new Fallo('datos', 'La serie tiene que empezar en los próximos doce meses');
    const tecnicos = Object.fromEntries(ids.map((u, i) => { const y = ms[i]!.data() as Miembro | undefined; if (!v?.tecnicos[u] && !(ve(y, tipo.modulo) && puede(y, 'trabajar'))) throw new Fallo('datos', 'Esa persona no puede hacer este trabajo'); return [u, y?.nombre ?? v!.tecnicos[u]!]; }));
    const nueva: Serie = { id, modulo: tipo.modulo, tipo: tipo.id, titulo: txt(x.titulo, 160, 'Título'), lugar: txt(x.lugar, 160, 'Lugar'), hora: x.hora || '', tecnicos, regla, desde: x.desde, hecha: v?.hecha ?? H, tipoVersion: v?.tipoVersion ?? tipo.version, activa: true, cambios: v?.cambios ?? [], version: (v?.version ?? 0) + 1 };
    const cs = !v ? [`Serie creada: ${nombreRegla(regla)}`] : [!igual(v.regla, regla) && `${nombreRegla(v.regla)} pasa a ${nombreRegla(regla).toLowerCase()}`, v.desde !== nueva.desde && `Empieza el ${enCorto(nueva.desde)}`, !igual(v.tecnicos, tecnicos) && `Técnico: ${Object.values(tecnicos).join(', ') || 'sin asignar'}`, v.titulo !== nueva.titulo && `Título: ${nueva.titulo || tipo.nombre}`, v.lugar !== nueva.lugar && `Lugar: ${nueva.lugar || 'el del tipo'}`, v.hora !== nueva.hora && `Hora: ${nueva.hora || 'sin hora'}`].filter((y) => y !== false);
    if (v && !cs.length) return { version: v.version, ...NADA };
    nueva.cambios = [...nueva.cambios, { ...f, texto: cs.join('. ') }].slice(-40);
    const tipoAntes = v && v.tipoVersion !== tipo.version ? ((await tx.get(db.doc(`${ruta.tipo(ap, tipo.id)}/versiones/${v.tipoVersion}`))).data() as Tipo | undefined) ?? tipo : tipo;
    const r = await sincroniza(tx, ap, nueva, tipo, f, { antes: v && { serie: v, tipo: tipoAntes } });
    r.escribe();
    tx.set(sr, r.serie);
    // Un solo aviso por serie, no uno por cada día.
    if (r.primero) avisa(tx, azar(10), ids.flatMap((u, i) => { const y = ms[i]!.data() as Miembro | undefined; return u !== s.uid && !v?.tecnicos[u] && y?.activo && !y.sinAviso?.includes('asignado') ? [[u, { ap, trabajo: r.primero!.id, modulo: tipo.modulo, tipo: 'asignado' as const, texto: nombreRegla(regla), titulo: nueva.titulo || tipo.nombre, por: m.nombre, en: f.en }] as [string, never]] : []; }));
    return { version: nueva.version, ...r.cuenta };
  });
}
/** Quita lo que queda de la serie desde hoy. Lo hecho, lo empezado y lo atrasado se queda. */
export async function quitaSerie(s: Sesion, d: D) {
  const { db, ap, m, f } = await entra(s, d), id = d.id, motivo = txt(d.motivo, 300, 'Motivo', true);
  if (!esId(id)) throw new Fallo('datos', 'Serie no válida');
  return db.runTransaction(async (tx) => {
    const sr = db.doc(ruta.serie(ap, id)), v = (await tx.get(sr)).data() as Serie | undefined;
    if (!v) throw new Fallo('noexiste', 'Esta serie no existe');
    conModulo(m, v.modulo);
    if (v.version !== d.version) throw cambiado(v.cambios.at(-1)?.nombre);
    if (!v.activa) return { version: v.version, ...NADA };
    const tipo = (await tx.get(db.doc(ruta.tipo(ap, v.tipo)))).data() as Tipo, r = await sincroniza(tx, ap, { ...v, activa: false }, tipo, f);
    r.escribe();
    tx.set(sr, { ...v, activa: false, version: v.version + 1, cambios: [...v.cambios, { ...f, texto: `Serie quitada: ${motivo}` }] });
    return { version: v.version + 1, ...r.cuenta };
  });
}

/* ---------- Festivos ---------- */
export async function guardaFestivos(s: Sesion, d: D) {
  const { db, ap, f } = await entra(s, d);
  if (!esFestivos(d.dias)) throw new Fallo('datos', 'Los festivos no son válidos');
  const dias = Object.fromEntries(Object.entries(d.dias).map(([k, n]) => [k, n.trim()]));
  await db.runTransaction(async (tx) => {
    const r = db.doc(ruta.festivos(ap)), v = (await tx.get(r)).data();
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado?.nombre);
    tx.set(r, { dias, version: (v?.version ?? 0) + 1, cambiado: f });
  });
  return repasaSeries(ap, await seriesDe(ap), f);
}

/** Un trabajo suelto de un tipo lleva la ficha que tiene el servidor, no la que diga el móvil. */
export async function fichaDe(tx: Transaction, ap: string, tipo: unknown, modulo: unknown, dia: unknown, aposta: boolean): Promise<Tipo> {
  if (!esId(tipo)) throw new Fallo('datos', 'Tipo no válido');
  const { db } = base(), t = (await tx.get(db.doc(ruta.tipo(ap, tipo)) as DocumentReference)).data() as Tipo | undefined;
  if (!t?.activo || t.modulo !== modulo) throw new Fallo('noexiste', 'Ese tipo ya no se usa');
  if (!aposta && esDia(dia)) {
    const ya = (await tx.get(db.collection(`aeropuertos/${ap}/trabajos`).where('tipo', '==', tipo).where('previsto', '==', dia))).docs.map((x) => x.data() as Trabajo).find((x) => !x.baja);
    if (ya) throw new Fallo('estado', `Ya hay un «${t.nombre}» el ${enCorto(dia)} (${ya.numero})`);
  }
  return t;
}
export { idDe };
