import type { Transaction } from 'firebase-admin/firestore';
import { calcula, certVacia, EMPRESA, type Catalogo, type Certificacion, type Contrato, type Empresa, type Precios } from '../comun/certificacion.ts';
import { esImporte, eur } from '../comun/dinero.ts';
import { esDia, hoy, nombreMes } from '../comun/fechas.ts';
import { aplicaImporte, esMes, PASO, pasoDe, permisoDe, type Accion, type Importe } from '../comun/importes.ts';
import { ErrorOp, esId, hayQueCobrar, type Cambio } from '../comun/operaciones.ts';
import { puede, ve, type Miembro } from '../comun/permisos.ts';
import type { Autoria, Movimiento, Trabajo } from '../comun/tipos.ts';
import type { Almacen } from './archivos.ts';
import { avisa, gente } from './avisos.ts';
import { base, ruta } from './base.ts';
import { azar } from './claves.ts';
import { apVale } from './personas.ts';
import { Fallo } from './respuesta.ts';
import { exige, type Sesion } from './sesion.ts';
import { archivoPropio } from './trabajos.ts';

const firmaDe = (s: Sesion, m: Miembro): Autoria => ({ por: s.uid, nombre: m.nombre, en: new Date().toISOString() });
const cambiado = (quien: string) => new Fallo('conflicto', `${quien} acaba de cambiarlo. Míralo y repite si sigue haciendo falta`);
/** Todo lo económico deja rastro reservado: solo lo lee quien puede ver importes. */
export function anota(tx: Transaction, ap: string, sobre: string, tipo: string, f: Autoria, cambios: Cambio[]) {
  const id = azar(15), m: Movimiento = { ...f, id, trabajo: sobre, modulo: 'incidencias', tipo, cambios, reservado: true };
  tx.set(base().db.doc(ruta.historial(ap, id)), m);
}
async function conImportes(s: Sesion, ap: string, p: Parameters<typeof exige>[2]) {
  const m = await exige(s, ap, p);
  if (!puede(m, 'importes') || !ve(m, 'incidencias')) throw new Fallo('permiso', 'No tienes permiso para ver importes');
  return m;
}

export async function cambia(s: Sesion, d: { ap?: unknown; trabajo?: unknown; version?: unknown; accion?: Accion }, almacen: Almacen) {
  const { db } = base(), ap = apVale(d.ap), a = d.accion;
  if (!esId(d.trabajo) || !a || typeof a !== 'object') throw new Fallo('datos', 'Cambio no válido');
  const id = d.trabajo, m = await conImportes(s, ap, permisoDe(a)), f = firmaDe(s, m);
  if (a.que === 'documento') await archivoPropio(s, ap, a.archivo, id, a.tipo, 'incidencias', almacen);
  try {
    return await db.runTransaction(async (tx) => {
      const ir = db.doc(ruta.importe(ap, id)), tr = db.doc(ruta.trabajo(ap, id)), [i, t] = (await tx.getAll(ir, tr)).map((x) => x.data()) as [Importe | undefined, Trabajo | undefined];
      if (!t) throw new Fallo('noexiste', 'Este trabajo no existe');
      if ((i?.version ?? 0) !== d.version) throw cambiado(i?.cambiado.nombre ?? 'Alguien');
      const { importe, cambios } = aplicaImporte(i ?? null, t, a, { uid: s.uid, nombre: m.nombre, miembro: m }, f);
      const paso = pasoDe(importe), antes = i ? pasoDe(i) : undefined, sinCobro = importe.mes === 'no';
      const envios = paso !== antes && (paso === 'propio' || paso === 'aprobar' || paso === 'interno' || paso === 'aena' || paso === 'rechazado')
        ? (await gente(tx, ap)).filter((x) => x.uid !== s.uid && puede(x, 'importes') && !x.sinAviso?.includes('presupuesto') && (paso !== 'aprobar' || puede(x, 'aprobar')) && (paso !== 'propio' || puede(x, 'planificar')))
          .map((x) => [x.uid, { ap, trabajo: id, modulo: t.modulo, tipo: 'presupuesto' as const, texto: PASO[paso].nombre, titulo: t.titulo, por: m.nombre, en: f.en }] as [string, never]) : [];
      tx.set(ir, importe);
      if (paso !== t.presupuesto || sinCobro !== !!t.sinCobro) {
        const n: Trabajo = { ...t, version: t.version + 1, sinCobro };
        if (paso) n.presupuesto = paso; else delete n.presupuesto;
        tx.set(tr, { ...n, porCobrar: hayQueCobrar(n) });
      }
      anota(tx, ap, id, 'importe', f, cambios);
      avisa(tx, azar(10), envios);
      return { version: importe.version };
    });
  } catch (e) {
    if (e instanceof ErrorOp) throw new Fallo(e.codigo, e.message);
    throw e;
  }
}

/* ---------- Certificación ---------- */
const texto = (v: unknown, max: number, que: string, falta = false): string => {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t.length > max || (falta && !t)) throw new Fallo('datos', t ? `${que}: máximo ${max} caracteres` : `Falta: ${que.toLowerCase()}`);
  return t;
};
const importe = (v: unknown, min = 0): number => { if (!esImporte(v) || v < min || v > 1e10) throw new Fallo('datos', 'Importe no válido'); return v; };
const cantidad = (v: unknown): number => { if (typeof v !== 'number' || !(v > 0) || v > 100_000) throw new Fallo('datos', 'La cantidad no es válida'); return Math.round(v * 1000) / 1000; };
export type CambioCert = { que: 'numero'; valor: string } | { que: 'ajuste'; id: string; valor: Certificacion['ajustes'][string] | null } | { que: 'linea'; id: string; valor: Certificacion['lineas'][string] | null };

export async function guardaCert(s: Sesion, d: { ap?: unknown; mes?: unknown; version?: unknown; cambio?: CambioCert }) {
  const { db } = base(), ap = apVale(d.ap), c = d.cambio;
  if (!esMes(d.mes) || !c) throw new Fallo('datos', 'Mes no válido');
  const mes = d.mes, m = await conImportes(s, ap, 'planificar'), f = firmaDe(s, m);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.certificacion(ap, mes)), v = ((await tx.get(ref)).data() as Certificacion | undefined) ?? certVacia(mes, f), n = { ...v, cambiado: f, version: v.version + 1 };
    if (v.estado === 'emitida') throw new Fallo('estado', 'Esta certificación ya está emitida');
    if (v.version !== d.version) throw cambiado(v.cambiado.nombre);
    let cb: Cambio;
    if (c.que === 'numero') { n.numero = texto(c.valor, 40, 'Número'); cb = { campo: 'Número de certificación', antes: v.numero, despues: n.numero }; }
    else {
      if (!esId(c.id)) throw new Fallo('datos', 'Línea no válida');
      if (c.que === 'ajuste') {
        const a = v.ajustes[c.id], x = c.valor;
        n.ajustes = { ...v.ajustes };
        if (!x) delete n.ajustes[c.id];
        else {
          const tipo = x.tipo === 'penalizacion' ? 'penalizacion' : 'regularizacion', imp = importe(x.importe, -1e10);
          n.ajustes[c.id] = { tipo, concepto: texto(x.concepto, 160, 'Concepto', true), importe: tipo === 'penalizacion' ? -Math.abs(imp) : imp };
        }
        const y = n.ajustes[c.id];
        cb = { campo: (x ?? a)?.tipo === 'penalizacion' ? 'Penalización' : 'Regularización', antes: a ? `${a.concepto}: ${eur(a.importe)}` : '', despues: y ? `${y.concepto}: ${eur(y.importe)}` : '' };
      } else {
        const a = v.lineas[c.id], x = c.valor;
        n.lineas = { ...v.lineas };
        if (!x) delete n.lineas[c.id];
        else n.lineas[c.id] = { nombre: texto(x.nombre, 160, 'Material', true), cantidad: cantidad(x.cantidad), precio: x.precio === null ? null : importe(x.precio), ...(esId(x.material) && { material: x.material }) };
        if (Object.keys(n.lineas).length > 300) throw new Fallo('datos', 'Máximo 300 líneas');
        const ver = (l?: Certificacion['lineas'][string]) => (l ? `${l.cantidad} × ${l.nombre}${l.precio === null ? '' : `, ${eur(l.precio)}`}` : '');
        cb = { campo: 'Material del mes', antes: ver(a), despues: ver(n.lineas[c.id]) };
      }
    }
    tx.set(ref, n);
    anota(tx, ap, `cert-${mes}`, 'certificacion', f, [cb]);
    return { version: n.version };
  });
}

export async function emite(s: Sesion, d: { ap?: unknown; mes?: unknown; version?: unknown; total?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  if (!esMes(d.mes)) throw new Fallo('datos', 'Mes no válido');
  const mes = d.mes, m = await conImportes(s, ap, 'emitir'), f = firmaDe(s, m);
  if (mes > hoy().slice(0, 7)) throw new Fallo('estado', 'Ese mes todavía no ha empezado');
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.certificacion(ap, mes));
    const [certs, ct, pr, ts] = await Promise.all([
      tx.get(db.collection(`aeropuertos/${ap}/certificaciones`)), tx.get(db.doc(ruta.contrato(ap))), tx.get(db.doc(ruta.precios(ap))),
      tx.get(db.collection(`aeropuertos/${ap}/trabajos`).where('modulo', '==', 'incidencias').where('porCobrar', '==', true)),
    ]);
    const cert = (certs.docs.find((x) => x.id === mes)?.data() as Certificacion | undefined) ?? null, contrato = (ct.data() as Contrato | undefined) ?? null, trabajos = ts.docs.map((x) => x.data() as Trabajo);
    if (cert?.estado === 'emitida') throw new Fallo('estado', 'Esta certificación ya está emitida');
    if ((cert?.version ?? 0) !== d.version) throw cambiado(cert?.cambiado.nombre ?? 'Alguien');
    const is = trabajos.length ? await tx.getAll(...trabajos.map((t) => db.doc(ruta.importe(ap, t.id)))) : [];
    const importes = Object.fromEntries(is.map((x) => [x.id, x.data() as Importe | undefined])), precios = (pr.data()?.precios ?? {}) as Precios;
    const { cuenta, problemas } = calcula({ mes, cert, contrato, precios, trabajos, importes, emitidos: new Set(certs.docs.filter((x) => x.data().estado === 'emitida').map((x) => x.id)) });
    if (problemas.length) throw new Fallo('estado', problemas.length === 1 ? 'Queda algo por resolver' : `Quedan ${problemas.length} cosas por resolver`);
    // Se emite exactamente lo que la persona tenía delante.
    if (cuenta.totales.total !== d.total) throw new Fallo('conflicto', `El total ha cambiado mientras la revisabas: ahora es ${eur(cuenta.totales.total)}`);
    if (cuenta.trabajos.length > 200) throw new Fallo('estado', 'Demasiados trabajos en un solo mes');
    const c0 = cert ?? certVacia(mes, f);
    tx.set(ref, { ...c0, estado: 'emitida', cambiado: f, version: c0.version + 1, emision: { ...f, cuenta, expediente: contrato!.expediente, empresa: contrato!.empresa, cliente: contrato!.cliente } } satisfies Certificacion);
    for (const id of cuenta.trabajos) {
      const t = trabajos.find((x) => x.id === id)!, i = importes[id];
      tx.set(db.doc(ruta.trabajo(ap, id)), { ...t, certificado: mes, porCobrar: false, version: t.version + 1 });
      if (i) tx.set(db.doc(ruta.importe(ap, id)), { ...i, certificada: mes, vivo: false, version: i.version + 1 });
      anota(tx, ap, id, 'certificacion', f, [{ campo: 'Certificado', antes: '', despues: nombreMes(mes) }]);
    }
    anota(tx, ap, `cert-${mes}`, 'certificacion', f, [{ campo: 'Emitida', antes: '', despues: eur(cuenta.totales.total) }]);
    return { version: c0.version + 1, total: cuenta.totales.total };
  });
}
/** Reabrir no borra lo emitido: queda anotado quién, por qué y con qué total. */
export async function reabre(s: Sesion, d: { ap?: unknown; mes?: unknown; motivo?: unknown }) {
  const { db } = base(), ap = apVale(d.ap);
  if (!esMes(d.mes)) throw new Fallo('datos', 'Mes no válido');
  const mes = d.mes, motivo = texto(d.motivo, 500, 'Motivo', true), m = await conImportes(s, ap, 'reabrir'), f = firmaDe(s, m);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.certificacion(ap, mes)), c = (await tx.get(ref)).data() as Certificacion | undefined;
    if (c?.estado !== 'emitida' || !c.emision) throw new Fallo('estado', 'Esta certificación no está emitida');
    const ids = c.emision.cuenta.trabajos, ds = ids.length ? await tx.getAll(...ids.flatMap((id) => [db.doc(ruta.trabajo(ap, id)), db.doc(ruta.importe(ap, id))])) : [];
    ids.forEach((_, k) => {
      const t = ds[k * 2]!, i = ds[k * 2 + 1]!;
      if (t.exists) { const { certificado: _c, ...r } = t.data() as Trabajo, n = { ...r, version: r.version + 1 }; tx.set(t.ref, { ...n, porCobrar: hayQueCobrar(n) }); }
      if (i.exists) { const { certificada: _c, ...r } = i.data() as Importe; tx.set(i.ref, { ...r, vivo: true, version: r.version + 1 }); }
    });
    const { emision, ...r } = c, total = emision.cuenta.totales.total;
    tx.set(ref, { ...r, estado: 'borrador', cambiado: f, version: c.version + 1, reaperturas: [...c.reaperturas, { ...f, motivo, total }] });
    // La emisión completa se guarda aparte, tal como se envió.
    tx.set(ref.collection('emisiones').doc(`v${c.version}`), emision);
    anota(tx, ap, `cert-${mes}`, 'certificacion', f, [{ campo: 'Reabierta', antes: eur(total), despues: motivo }]);
    return { version: c.version + 1 };
  });
}

/* ---------- Contrato y lista de precios ---------- */
const empresa = (v: unknown): Empresa => Object.fromEntries(Object.entries(EMPRESA).map(([k, n]) => [k, texto((v as Record<string, unknown> | undefined)?.[k], 120, n)])) as unknown as Empresa;
export async function guardaContrato(s: Sesion, d: { ap?: unknown; version?: unknown; expediente?: unknown; empresa?: unknown; cliente?: unknown; fijo?: { desde?: unknown; importe?: unknown } | null }) {
  const { db } = base(), ap = apVale(d.ap), m = await conImportes(s, ap, 'emitir'), f = firmaDe(s, m);
  return db.runTransaction(async (tx) => {
    const ref = db.doc(ruta.contrato(ap)), v = (await tx.get(ref)).data() as Contrato | undefined;
    if ((v?.version ?? 0) !== d.version) throw cambiado(v?.cambiado?.nombre ?? 'Alguien');
    let fijos = v?.fijos ?? [];
    if (d.fijo) {
      if (!esMes(d.fijo.desde)) throw new Fallo('datos', 'Elige desde qué mes vale');
      const desde = d.fijo.desde;
      if ((await tx.get(db.collection(`aeropuertos/${ap}/certificaciones`))).docs.some((x) => x.id >= desde && x.data().estado === 'emitida')) throw new Fallo('estado', 'Hay una certificación emitida de ese mes o posterior. El cambio tiene que empezar después');
      fijos = [...fijos.filter((x) => x.desde !== desde), { desde, importe: importe(d.fijo.importe) }].sort((a, b) => a.desde.localeCompare(b.desde));
    }
    const n: Contrato = { expediente: texto(d.expediente, 120, 'Expediente'), empresa: empresa(d.empresa), cliente: empresa(d.cliente), fijos, cambiado: f, version: (v?.version ?? 0) + 1 };
    tx.set(ref, n);
    anota(tx, ap, 'contrato', 'contrato', f, [d.fijo ? { campo: 'Importe fijo', antes: '', despues: `${eur(d.fijo.importe as number)} desde ${nombreMes(d.fijo.desde as string).toLowerCase()}` } : { campo: 'Datos del contrato', antes: '', despues: 'Actualizados' }]);
    return { version: n.version };
  });
}
export async function guardaMaterial(s: Sesion, d: { ap?: unknown; id?: unknown; nombre?: unknown; precio?: { desde?: unknown; importe?: unknown } | null; baja?: unknown }) {
  const { db } = base(), ap = apVale(d.ap), m = await conImportes(s, ap, 'planificar'), f = firmaDe(s, m);
  if (!esId(d.id)) throw new Fallo('datos', 'Material no válido');
  const id = d.id, nombre = texto(d.nombre, 160, 'Nombre', true);
  return db.runTransaction(async (tx) => {
    const cr = db.doc(ruta.catalogo(ap)), pr = db.doc(ruta.precios(ap)), [c, p] = (await tx.getAll(cr, pr)).map((x) => x.data()) as [Catalogo | undefined, { precios: Precios } | undefined];
    const lista = { ...c?.lista }, antes = lista[id], igual = (a: string) => a.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (Object.entries(lista).some(([k, x]) => k !== id && !x.baja && igual(x.nombre) === igual(nombre))) throw new Fallo('datos', 'Ya hay un material con ese nombre');
    lista[id] = { nombre, ...(d.baja === true && { baja: true }) };
    const cs: Cambio[] = [];
    if (antes?.nombre !== nombre || !!antes?.baja !== (d.baja === true)) cs.push({ campo: 'Material', antes: antes?.nombre ?? '', despues: d.baja === true ? 'Retirado de la lista' : nombre });
    if (d.precio) {
      const { desde } = d.precio;
      if (!esDia(desde)) throw new Fallo('datos', 'Elige desde qué día vale');
      const x = { desde, importe: importe(d.precio.importe) }, l = p?.precios?.[id] ?? [];
      tx.set(pr, { precios: { ...p?.precios, [id]: [...l.filter((y) => y.desde !== desde), x].sort((a, b) => a.desde.localeCompare(b.desde)) } });
      cs.push({ campo: `Precio de ${nombre}`, antes: l.length ? eur(l.at(-1)!.importe) : '', despues: `${eur(x.importe)} desde ${desde.split('-').reverse().join('/')}` });
    }
    tx.set(cr, { lista, version: (c?.version ?? 0) + 1 });
    if (cs.length) anota(tx, ap, 'materiales', 'material', f, cs);
    return { hecho: true };
  });
}
