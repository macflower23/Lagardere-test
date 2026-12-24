import type { DocumentReference, Transaction } from 'firebase-admin/firestore';
import { hoy } from '../comun/fechas.ts';
import { esPuntos, esJunto, leeSitio, mezcla, ponSitio, tapados, junta, type Puntos } from '../comun/geo.ts';
import { esId } from '../comun/operaciones.ts';
import { CFG_PARTES, DATO, DOCUMENTO, TEXTO, type CfgPartes, type Entrega, type Informe } from '../comun/partes.ts';
import { ve, type Modulo } from '../comun/permisos.ts';
import { esDia } from '../comun/fechas.ts';
import type { Autoria, Trabajo } from '../comun/tipos.ts';
import { aporta, CATEGORIA, CATEGORIAS_Z, CFG_VEG, CLASE_Z, LABOR, limiteDe, mideZona, midePasada, poda, repinta, tituloLabor, TRAMAS, type CategoriaZ, type CfgVeg, type Labor, type Medida, type Zona } from '../comun/vegetacion.ts';
import type { Almacen } from './archivos.ts';
import { base, ruta } from './base.ts';
import { apVale } from './personas.ts';
import { Fallo } from './respuesta.ts';
import { exige, type Sesion } from './sesion.ts';
import { archivoPropio } from './trabajos.ts';

type D = Record<string, unknown>;
const txt = (v: unknown, max: number, que: string, falta = false) => { const t = typeof v === 'string' ? v.trim() : ''; if (t.length > max) throw new Fallo('datos', `${que}: máximo ${max} caracteres`); if (falta && !t) throw new Fallo('datos', `Falta: ${que.toLowerCase()}`); return t; };
const cambiado = (quien = 'Alguien') => new Fallo('conflicto', `${quien} acaba de cambiarlo. Míralo y repite si sigue haciendo falta`);
async function entra(s: Sesion, d: D, modulo: Modulo = 'vegetacion') {
  const ap = apVale(d.ap), m = await exige(s, ap, 'planificar'), f: Autoria = { por: s.uid, nombre: m.nombre, en: new Date().toISOString() };
  if (!ve(m, modulo)) throw new Fallo('permiso', 'No tienes acceso a este módulo');
  return { db: base().db, ap, m, f };
}

/* ---------- Zonas, vallados y señales ---------- */
interface Forma { puntos: Puntos; fuera: string }
const todas = async (tx: Transaction, ap: string) => (await tx.get(base().db.collection(`aeropuertos/${ap}/zonas`))).docs.map((x) => x.data() as Zona);
/** Qué cuadros tapan las zonas más pequeñas que tiene encima. */
const loTapado = (z: Zona, Z: Zona[]) => (z.clase !== 'area' ? '' : junta(tapados(z.puntos, Z.filter((o) => o.id !== z.id && o.clase === 'area' && !o.baja).map((o) => o.puntos))));
const conMedida = (z: Zona): Zona => ({ ...z, medida: mideZona(z) });

export async function guardaZona(s: Sesion, d: D) {
  const { db, ap, f } = await entra(s, d), x = (d.zona ?? {}) as Zona, id = d.id;
  if (!esId(id) || !Object.hasOwn(CLASE_Z, x.clase)) throw new Fallo('datos', 'Zona no válida');
  if (!esPuntos(x.puntos, x.clase === 'area' ? 3 : x.clase === 'vallado' ? 2 : 1) || (x.clase === 'senal' && x.puntos.length !== 2)) throw new Fallo('datos', 'El dibujo no es válido');
  if (!CATEGORIAS_Z.includes(x.categoria)) throw new Fallo('datos', 'Elige una categoría');
  if (x.etiqueta && !leeSitio(x.etiqueta)) throw new Fallo('datos', 'El sitio del nombre no es válido');
  const p = {
    clase: x.clase, nombre: txt(x.nombre, 80, 'Nombre', true), descripcion: txt(x.descripcion, 1000, 'Descripción'), categoria: x.categoria, puntos: x.puntos.map((n) => Math.round(n * 1e7) / 1e7), etiqueta: x.etiqueta ? ponSitio(leeSitio(x.etiqueta)!) : '',
    trama: Object.hasOwn(TRAMAS, x.trama) ? x.trama : 'liso' as const, fuerza: typeof x.fuerza === 'number' ? Math.min(80, Math.max(5, Math.round(x.fuerza))) : 25, tramos: Array.isArray(x.tramos) ? [...new Set(x.tramos.filter((t) => typeof t === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(t)))].slice(0, 30) : [],
  };
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.zona(ap, id)), cr = db.doc(ruta.contador(ap)), Z = await todas(tx, ap), v = Z.find((z) => z.id === id), clave = `zona-${p.clase}`, n = v ? 0 : (((await tx.get(cr)).data()?.[clave] ?? 0) as number) + 1;
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado.nombre);
    if (v && v.clase !== p.clase) throw new Fallo('datos', 'Una zona no cambia de clase');
    if (v?.baja) throw new Fallo('estado', 'Esta zona está dada de baja');
    const forma = !v ? 1 : v.puntos.join() === p.puntos.join() ? v.forma : v.forma + 1;
    let z: Zona = { ...(v ?? { id, codigo: CLASE_Z[p.clase].letra + String(n).padStart(2, '0'), fuera: '', medida: 0, hechos: {}, medidas: {} }), ...p, forma, cambiado: f, version: (v?.version ?? 0) + 1 };
    const otras = Z.filter((o) => o.id !== id && !o.baja);
    z = conMedida({ ...z, fuera: loTapado(z, otras) });
    // Lo ya hecho se pasa al contorno nuevo. Cada trabajo conserva lo que se pintó entonces.
    if (v && forma !== v.forma && z.clase === 'area') z.hechos = Object.fromEntries(Object.entries(z.hechos).map(([k, h]) => (h.forma === v.forma ? [k, { ...h, forma, celdas: repinta(v.puntos, h.celdas, z.puntos) }] : [k, h])));
    if (v && forma !== v.forma && z.clase === 'vallado') z.hechos = Object.fromEntries(Object.entries(z.hechos).map(([k, h]) => [k, { ...h, forma }]));
    if (!v) tx.set(cr, { [clave]: n }, { merge: true });
    tx.set(ref, z);
    if (forma !== v?.forma) tx.set(db.doc(ruta.formaZ(ap, id, forma)), { puntos: z.puntos } satisfies Omit<Forma, 'fuera'>);
    vecinas(tx, ap, [...otras, z], id);
    return { version: z.version, codigo: z.codigo };
  });
}
/** Al dibujar una zona dentro de otra, la de fuera deja de contar ese hueco. */
function vecinas(tx: Transaction, ap: string, Z: Zona[], menos: string) {
  for (const o of Z) {
    if (o.id === menos || o.clase !== 'area') continue;
    const fuera = loTapado(o, Z);
    if (fuera !== o.fuera) { const { medida } = conMedida({ ...o, fuera }); tx.update(base().db.doc(ruta.zona(ap, o.id)), { fuera, medida }); }
  }
}
export async function bajaZona(s: Sesion, d: D) {
  const { db, ap, f } = await entra(s, d), id = d.id, vuelve = d.vuelve === true, motivo = vuelve ? '' : txt(d.motivo, 300, 'Motivo', true);
  if (!esId(id)) throw new Fallo('datos', 'Zona no válida');
  return db.runTransaction(async (tx) => {
    const Z = await todas(tx, ap), v = Z.find((z) => z.id === id);
    if (!v) throw new Fallo('noexiste', 'Esta zona no existe');
    if (v.version !== d.version) throw cambiado(v.cambiado.nombre);
    if (!vuelve) {
      const l = (await tx.get(db.collection(`aeropuertos/${ap}/trabajos`).where('zonaId', '==', id).where('abierto', '==', true))).size;
      if (l) throw new Fallo('estado', l === 1 ? 'Tiene un trabajo sin terminar. Quítalo o complétalo antes' : `Tiene ${l} trabajos sin terminar. Quítalos o complétalos antes`);
    }
    const { baja: _, ...x } = v, z: Zona = { ...x, ...(!vuelve && { baja: { ...f, motivo } }), cambiado: f, version: v.version + 1 };
    tx.set(db.doc(ruta.zona(ap, id)), z);
    vecinas(tx, ap, Z.map((o) => (o.id === id ? z : o)).filter((o) => !o.baja), id);
    return { version: z.version };
  });
}

/* ---------- Los trabajos, al guardarse ---------- */
/** Un trabajo de una zona lleva el nombre que tiene la zona en el servidor. */
export async function deZona(tx: Transaction, ap: string, id: unknown, labor: Labor): Promise<{ titulo: string; zona: string; lugar: string; categoria: string }> {
  if (!esId(id)) throw new Fallo('datos', 'Zona no válida');
  const z = (await tx.get(base().db.doc(ruta.zona(ap, id)) as DocumentReference)).data() as Zona | undefined;
  if (!z || z.baja) throw new Fallo('noexiste', 'Esa zona ya no está en el plano');
  if (LABOR[labor].en !== z.clase) throw new Fallo('datos', 'Ese trabajo no se hace ahí');
  return { titulo: tituloLabor(labor, z), zona: z.nombre, lugar: CATEGORIA[z.categoria], categoria: LABOR[labor].nombre };
}
/** La superficie de lo pintado se mide aquí, con el contorno que tenía delante quien lo pintó. */
export async function mide(tx: Transaction, ap: string, t: Trabajo | null, p: { forma: number; celdas: string; antes: string }): Promise<{ celdas: string; m2: number; total: number; antes: string }> {
  const { db } = base();
  if (!t?.zonaId || !Number.isInteger(p.forma)) throw new Fallo('datos', 'Este trabajo no tiene zona');
  if (typeof p.celdas !== 'string' || p.celdas.length > 30_000) throw new Fallo('datos', 'Lo marcado en el plano no es válido');
  const [zd, fd] = await tx.getAll(db.doc(ruta.zona(ap, t.zonaId)), db.doc(ruta.formaZ(ap, t.zonaId, p.forma))), z = zd!.data() as Zona | undefined, f = fd!.data() as Forma | undefined;
  if (!z || !f) throw new Fallo('noexiste', 'El contorno de esa zona ya no existe');
  // Lo que otra persona haya pintado mientras tanto se conserva.
  const ya = t.pasada?.celdas ?? '', suma = ya !== p.antes && esJunto(p.antes) && esJunto(p.celdas) && (!t.pasada || t.pasada.forma === p.forma);
  return { ...midePasada(f.puntos, z.forma === p.forma ? z.fuera : '', suma ? mezcla(p.antes, p.celdas, ya) : p.celdas), antes: suma ? ya : p.antes };
}
/** Los metros de un vallado, al darlo por cortado. */
export async function metros(tx: Transaction, ap: string, t: Trabajo): Promise<Trabajo['pasada']> {
  const z = (await tx.get(base().db.doc(ruta.zona(ap, t.zonaId!)))).data() as Zona | undefined;
  return z && { forma: z.forma, celdas: '', m2: z.medida, total: z.medida };
}
const conTramos = (t: Trabajo | null) => t?.bloques.find((b) => b.clase === 'tabla' && b.modelo === 'rgs02');
/** Apunta en la zona lo que el trabajo acaba de cambiar. Devuelve cómo escribirlo y si alguna altura se pasa. */
export async function apunta(tx: Transaction, ap: string, antes: Trabajo | null, t: Trabajo): Promise<{ escribe: () => void; pasa: string }> {
  const { db } = base(), b = conTramos(t), H = hoy(), nada = { escribe: () => {}, pasa: '' };
  if (b && (t.completado || antes?.completado)) {
    const vive = !!t.completado && !t.baja, l = (await todas(tx, ap)).filter((z) => (z.tramos.length || z.medidas[t.id]) && !z.baja), cfg = await cfgVeg(tx, ap), cs: [Zona, Record<string, Medida>][] = [], pasan: string[] = [];
    for (const z of l) {
      const cm = vive ? Math.max(-1, ...z.tramos.flatMap((f) => b.columnas!.filter((c) => c.clase === 'numero').map((c) => t.respuestas[`${b.id}.${f}.${c.id}`]?.valor)).filter((x) => typeof x === 'number')) : -1, { [t.id]: ya, ...resto } = z.medidas;
      if (cm < 0 ? !ya : ya && ya.cm === cm && ya.dia === t.completado!.dia) continue;
      if (cm > limiteDe(z, cfg) && !ya) pasan.push(z.codigo);
      cs.push([z, poda(cm < 0 ? resto : { ...resto, [t.id]: { dia: t.completado!.dia, en: t.completado!.en, nombre: t.completado!.nombre, cm } }, H)]);
    }
    return { pasa: pasan.length ? `Altura sobre el límite en ${pasan.slice(0, 6).join(', ')}` : '', escribe: () => { for (const [z, medidas] of cs) tx.update(db.doc(ruta.zona(ap, z.id)), { medidas }); } };
  }
  if (!t.zonaId || (!t.completado && !antes?.completado)) return nada;
  const ref = db.doc(ruta.zona(ap, t.zonaId)), z = (await tx.get(ref)).data() as Zona | undefined;
  if (!z) return nada;
  const a = aporta(t), { [t.id]: _h, ...hs } = z.hechos, { [t.id]: ya, ...ms } = z.medidas;
  if (a.hecho && a.hecho.forma !== z.forma && z.clase === 'area') { const f = (await tx.get(db.doc(ruta.formaZ(ap, z.id, a.hecho.forma)))).data() as Forma | undefined; if (f) a.hecho = { ...a.hecho, forma: z.forma, celdas: repinta(f.puntos, a.hecho.celdas, z.puntos) }; }
  const lim = a.medida && !ya ? limiteDe(z, await cfgVeg(tx, ap)) : Infinity;
  return { pasa: a.medida && a.medida.cm > lim ? `Mide ${a.medida.cm} cm y el límite son ${lim}` : '', escribe: () => { tx.update(ref, { hechos: poda(a.hecho ? { ...hs, [t.id]: a.hecho } : hs, H), medidas: poda(a.medida ? { ...ms, [t.id]: a.medida } : ms, H) }); } };
}

/* ---------- Reglas, textos y entregas ---------- */
const cfgVeg = async (tx: Transaction, ap: string): Promise<CfgVeg> => ({ ...CFG_VEG, ...((await tx.get(base().db.doc(ruta.cfgVeg(ap)))).data() as CfgVeg | undefined) });
const entero = (v: unknown, a: number, b: number, que: string) => (Number.isInteger(v) && (v as number) >= a && (v as number) <= b ? (v as number) : (() => { throw new Fallo('datos', `${que}: entre ${a} y ${b}`); })());
export async function guardaReglas(s: Sesion, d: D) {
  const { db, ap, f } = await entra(s, d), x = (d.reglas ?? {}) as CfgVeg, L = x.limites ?? {}, m = x.mapa;
  const limites = { resto: entero(L.resto, 1, 300, 'Altura máxima'), ...Object.fromEntries(CATEGORIAS_Z.filter((k) => L[k] !== undefined && L[k] !== null).map((k: CategoriaZ) => [k, entero(L[k], 1, 300, CATEGORIA[k])])) };
  if (!m || ![m.lat, m.lng, m.z, m.giro].every((n) => typeof n === 'number' && Number.isFinite(n)) || Math.abs(m.lat) > 80 || Math.abs(m.lng) > 180 || m.z < 10 || m.z > 19 || Math.abs(m.giro) > 180) throw new Fallo('datos', 'La vista del plano no es válida');
  const p = { caduca: entero(x.caduca, 7, 365, 'Días que cuenta como hecho'), freno: entero(x.freno, 0, 30, 'Días antes de repetir'), aviso: entero(x.aviso, 1, 60, 'Días de aviso'), limites, mapa: { lat: m.lat, lng: m.lng, z: m.z, giro: m.giro } };
  return db.runTransaction(async (tx) => {
    const r = db.doc(ruta.cfgVeg(ap)), v = (await tx.get(r)).data();
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado?.nombre);
    tx.set(r, { ...p, version: (v?.version ?? 0) + 1, cambiado: f });
    return { version: (v?.version ?? 0) + 1 };
  });
}
export async function guardaDatos(s: Sesion, d: D, almacen: Almacen) {
  const { db, ap, f } = await entra(s, d), x = (d.datos ?? {}) as CfgPartes;
  const datos = Object.fromEntries((Object.keys(DATO) as (keyof typeof DATO)[]).map((k) => [k, txt(x.datos?.[k], 300, DATO[k])])), textos = Object.fromEntries((Object.keys(TEXTO) as (keyof typeof TEXTO)[]).map((k) => [k, txt(x.textos?.[k], 6000, TEXTO[k])]));
  const contactos = (Array.isArray(x.contactos) ? x.contactos : []).slice(0, 12).map((c) => ({ nombre: txt(c?.nombre, 80, 'Nombre'), cargo: txt(c?.cargo, 80, 'Cargo'), telefono: txt(c?.telefono, 30, 'Teléfono'), correo: txt(c?.correo, 120, 'Correo') })).filter((c) => Object.values(c).some(Boolean));
  const antes = (await db.doc(ruta.cfgPartes(ap)).get()).data() as CfgPartes | undefined;
  if (x.logo && x.logo !== antes?.logo) await archivoPropio(s, ap, x.logo, 'logo-partes', 'image/jpeg', 'vegetacion', almacen);
  return db.runTransaction(async (tx) => {
    const r = db.doc(ruta.cfgPartes(ap)), v = (await tx.get(r)).data();
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado?.nombre);
    tx.set(r, { datos: { ...CFG_PARTES.datos, ...datos }, textos: { ...CFG_PARTES.textos, ...textos }, contactos, ...(x.logo && { logo: x.logo }), version: (v?.version ?? 0) + 1, cambiado: f });
    return { version: (v?.version ?? 0) + 1 };
  });
}
export async function guardaInforme(s: Sesion, d: D) {
  const { db, ap, f } = await entra(s, d), mes = String(d.mes ?? '');
  if (!esDia(`${mes}-01`)) throw new Fallo('datos', 'Mes no válido');
  const semanas = Object.fromEntries(Object.entries((d.semanas ?? {}) as Record<string, unknown>).filter(([k]) => esDia(k)).slice(0, 7).map(([k, t]) => [k, txt(t, 6000, 'Texto de la semana')]).filter(([, t]) => t)), consideraciones = txt(d.consideraciones, 6000, 'Consideraciones');
  return db.runTransaction(async (tx) => {
    const r = db.doc(ruta.informe(ap, mes)), v = (await tx.get(r)).data() as Informe | undefined;
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado.nombre);
    tx.set(r, { id: mes, semanas, consideraciones, cambiado: f, version: (v?.version ?? 0) + 1 } satisfies Informe);
    return { version: (v?.version ?? 0) + 1 };
  });
}
/** Guarda el PDF tal como se entregó. Entregar otra vez el mismo periodo deja los dos. */
export async function entrega(s: Sesion, d: D, almacen: Almacen) {
  const doc = d.documento as Entrega['documento'];
  if (!Object.hasOwn(DOCUMENTO, String(doc))) throw new Fallo('datos', 'Documento no válido');
  const { db, ap, f } = await entra(s, d, doc === 'limpieza' ? 'limpieza' : 'vegetacion'), id = d.id;
  if (!esId(id) || !/^20\d\d-\d\d$/.test(String(d.mes)) || !/^20\d\d-\d\d(-\d\d)?$/.test(String(d.periodo))) throw new Fallo('datos', 'Periodo no válido');
  await archivoPropio(s, ap, d.archivo, id, 'application/pdf', 'vegetacion', almacen);
  await db.doc(ruta.entrega(ap, id)).create({ ...f, id, documento: doc, periodo: String(d.periodo), mes: String(d.mes), titulo: txt(d.titulo, 160, 'Nombre', true), archivo: String(d.archivo) } satisfies Entrega).catch((e) => { if ((e as { code?: number }).code !== 6) throw e; });
  return { hecho: true };
}
export async function quitaEntrega(s: Sesion, d: D) {
  const ap0 = apVale(d.ap), id = d.id;
  if (!esId(id)) throw new Fallo('datos', 'Documento no válido');
  const r = base().db.doc(ruta.entrega(ap0, id)), v = (await r.get()).data(), { f } = await entra(s, d, v?.documento === 'limpieza' ? 'limpieza' : 'vegetacion');
  if (!v) throw new Fallo('noexiste', 'Ese documento no existe');
  await r.update({ baja: f });
  return { hecho: true };
}
