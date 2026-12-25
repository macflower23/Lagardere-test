// Incidencias de Vigo: trabajos, presupuestos, albaranes, precios y certificaciones ya cobradas.
import type { Albaran } from '../../src/comun/albaranes.ts';
import type { Catalogo, Certificacion, Contrato, Cuenta, Empresa, Linea, Obra, Precios } from '../../src/comun/certificacion.ts';
import { lineasDe, mesMas, refDe } from '../../src/comun/certificacion.ts';
import { leeImporte, porCantidad, redondea, type Centimos } from '../../src/comun/dinero.ts';
import { diaDe, esDia, esHora, ultimoDia, type Dia } from '../../src/comun/fechas.ts';
import { pasoDe, type Documento, type Importe, type Presupuesto } from '../../src/comun/importes.ts';
import { esObra, hayQueCobrar } from '../../src/comun/operaciones.ts';
import type { Autoria, Comentario, Estado, Gasto, Movimiento, Trabajo } from '../../src/comun/tipos.ts';
import { ruta } from '../../src/servidor/base.ts';
import type { Origen } from './origen.ts';
import { dMA, enFrase, idCorto, iso, limpio, lista, mediodia, NADIE, trabajoVacio, type Destino, type J } from './util.ts';

const AP = 'VGO', MOD = 'incidencias' as const;
const ESTADO: Record<string, Estado> = { PENDIENTE: 'previsto', PRESUPUESTO: 'previsto', 'ESPERA DE CONDICIÓN': 'previsto', 'ESPERA DE APROBACIÓN': 'previsto', 'EN PROGRESO': 'curso', 'ESPERA DE MATERIAL': 'material', 'N/A': 'noaplica', COMPLETADO: 'completado' };
/** Cada campo del historial con el nombre que tiene ahora. Los marcados solo los ve quien ve importes. */
const CAMPO: Record<string, [string, boolean?]> = {
  incidencia: ['Título'], categoria: ['Categoría'], comentarioTecnico: ['Comentario del técnico'], detalle: ['Detalle'], descripcion: ['Qué hacer'], estado: ['Estado'], fechaIncidencia: ['Fecha de apertura'], fechaResuelto: ['Fecha de cierre'], horaInicio: ['Hora de inicio'], horaFin: ['Hora de fin'], material: ['Material'], observaciones: ['Nota para el informe'], tecnico: ['Técnico'], ubicacion: ['Lugar'], numRef: ['Nº de aviso'], esMaximo: ['MÁXIMO'], esObraMenor: ['Obra menor'], fotos: ['Fotos'], estadoMaterial: ['Pedido de material'],
  algVezMaterial: ['Alguna vez en espera de material'], pdfs: ['Ofertas', true], pdfsSaidres: ['Presupuestos propios', true], pedidos: ['Pedidos', true], importePresup: ['% de margen', true], aprobadoPM: ['Aprobado por la empresa', true], aprobadoPMFecha: ['Fecha de aprobación interna', true], certifImporte: ['Importe certificado', true], certifFacturada: ['Certificada', true], certifMesFac: ['Mes de certificación', true], estadoPresupManual: ['Estado del presupuesto', true], rechazadoPM: ['Rechazado', true], rechazadoPMFecha: ['Fecha de rechazo', true], rechazadoPMMotivo: ['Motivo del rechazo', true], aprobadoAENA: ['Aprobado por AENA', true], aprobadoAENAFecha: ['Fecha de aprobación de AENA', true], esSubcontrata: ['Subcontrata', true], enviado: ['Enviado', true], ejecutado: ['Ejecutado', true],
};
const verdad = (v: unknown) => v === true || v === 'true';
const dicho = (v: unknown): string => (Array.isArray(v) ? (v.length ? String(v.length) : '') : typeof v === 'boolean' ? (v ? 'Sí' : '') : v && typeof v === 'object' ? String(Object.keys(v).length) : limpio(v));

/** «2 x Cerradura» o «6 botes de sellador»: la cantidad de delante. Sin ella, uno. */
export function leeMaterial(t: string): { nombre: string; cantidad: number }[] {
  return limpio(t).split('\n').map((l) => l.replace(/^[-•·*\s]+/, '').trim()).filter(Boolean).map((l) => {
    const m = /^(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:x|×|ud\.?s?|uds\.?|unidades?|unidad)?\s+(?:de\s+)?(\S.*)$/i.exec(l), n = m ? Number(m[1]!.replace(',', '.')) : 0;
    // Una medida («20 cm de tubo») no es una cantidad de piezas.
    return m && n > 0 && !/^(cm|mm|m|metros?|kg|gr?|l|litros?|%|horas?|hrs?|h)\b/i.test(m[2]!) ? { nombre: m[2]!.slice(0, 160), cantidad: n } : { nombre: l.slice(0, 160), cantidad: 1 };
  });
}
/** Convierte los guardados completos de la app anterior en lo que cambió de verdad en cada uno. */
export function cambiosDe(historial: J[]): { en: string; quien: string; campos: { campo: string; antes: string; despues: string; reservado: boolean }[] }[] {
  const ultimo: Record<string, string> = {};
  return historial.map((h) => ({
    en: iso(h.fecha), quien: limpio(h.tecnico),
    campos: lista(h.cambios).flatMap((c) => {
      if (c.campo === 'creación') return [{ campo: 'Creada', antes: '', despues: '', reservado: false }];
      const n = CAMPO[c.campo], v = dicho(c.valor), a = ultimo[c.campo] ?? '';
      if (!n) return [];
      ultimo[c.campo] = v;
      return v === a ? [] : [{ campo: n[0], antes: a.slice(0, 300), despues: v.slice(0, 300), reservado: !!n[1] }];
    }),
  }));
}
export interface OpcionesInc { fijo: Centimos; desde: string; /** El mes en que se hace el cambio, que aún no se ha certificado */ enMarcha: string }

export function incidencias(o: Origen, D: Destino, op: OpcionesInc): void {
  const L = D.libro, P = D.personas, I = lista(o.incidencias.inc), T = new Map<number, Trabajo>(), IM = new Map<number, Importe>(), facturada = new Map<number, string>();
  const avisos = new Map<string, number[]>();
  for (const i of I) {
    const n = i.id as number, id = `inc-${n}`, a0 = iso(i.createdAt) || (esDia(i.fechaIncidencia) ? mediodia(i.fechaIncidencia) : iso(i.updatedAt)), fin = iso(i.estadoCambiadoAt) || iso(i.updatedAt) || a0;
    L.lee('Incidencias', n);
    const est = ESTADO[i.estado as string];
    if (!est) { L.descarta('Incidencias', n, `Estado que no se conoce: ${i.estado}`); continue; }
    const tec = P.busca(i.tecnico), suyo: Autoria = { ...tec, en: fin }, apertura: Dia = esDia(i.fechaIncidencia) ? i.fechaIncidencia : diaDe(a0);
    let dia: Dia = limpio(i.fechaResuelto);
    if (est === 'completado') {
      if (/^00\d\d-/.test(dia)) { const b = `20${dia.slice(2)}`; L.mira('Fecha de cierre corregida', n, `Decía ${dia}. Se ha leído ${b}`); dia = b; }
      if (!esDia(dia)) { L.mira('Completada sin fecha de cierre', n, `Se ha puesto el día en que se marcó, ${diaDe(fin)}`); dia = diaDe(fin); }
      if (dia < apertura) L.mira('Cerrada antes de abrirse', n, `Abierta el ${apertura}, cerrada el ${dia}`);
    }
    const notaTec = limpio(i.comentarioTecnico), comentarios: Record<string, Comentario> = {};
    if (notaTec) comentarios['c-tecnico'] = { ...suyo, texto: notaTec.slice(0, 2000) };
    const espera = ({ 'ESPERA DE CONDICIÓN': 'Espera de condición', 'ESPERA DE APROBACIÓN': 'Espera de aprobación' } as Record<string, string>)[i.estado];
    if (espera) { comentarios['c-condicion'] = { por: 'origen', nombre: NADIE, en: fin, texto: `Estaba en «${espera}».` }; L.mira(`Estaba en «${espera}»`, n, 'La app nueva no tiene ese estado: queda como pendiente, con un comentario'); }
    for (const [k, c] of lista(i.comentarios).entries()) {
      L.lee('Comentarios de incidencias', `${n}/${k + 1}`);
      comentarios[`c-${String(k + 1).padStart(4, '0')}`] = { ...P.busca(c.autor), en: iso(c.fecha) || a0, texto: limpio(c.texto).slice(0, 2000) };
      L.migra('Comentarios de incidencias', `${n}/${k + 1}`, id);
    }
    const materiales: Record<string, Gasto> = {};
    for (const [k, m] of leeMaterial(i.material).entries()) materiales[`g-${String(k + 1).padStart(4, '0')}`] = { ...suyo, nombre: m.nombre, cantidad: m.cantidad };
    const aviso = limpio(i.numRef);
    if (aviso) avisos.set(aviso, [...(avisos.get(aviso) ?? []), n]);
    const t: Trabajo = {
      ...structuredClone(trabajoVacio), id, modulo: MOD, numero: `${String(n).padStart(4, '0')}`, origen: `incidencias/${n}`,
      titulo: D.corta(i.incidencia, 160, 'Título', n) || 'Sin título', descripcion: D.corta([i.descripcion, i.detalle].map(limpio).filter(Boolean).join('\n'), 4000, 'Descripción', n), lugar: D.corta(i.ubicacion, 160, 'Lugar', n), categoria: enFrase(limpio(i.categoria)).slice(0, 60),
      previsto: apertura, apertura, ...(est !== 'completado' && est !== 'noaplica' && { sinFecha: true }), tecnicos: P.tecnicos(i.tecnico), estado: est, motivo: est === 'noaplica' ? 'Marcada «N/A» en la app anterior' : est === 'material' ? 'Esperaba material en la app anterior' : '', abierto: est !== 'completado' && est !== 'noaplica',
      fotos: D.fotos(AP, id, MOD, `Incidencia ${n}`, i.fotos, suyo), comentarios, aviso: aviso.slice(0, 20), maximo: verdad(i.esMaximo), menor: verdad(i.esObraMenor), pedido: ['solicitado', 'listo'].includes(i.estadoMaterial) ? i.estadoMaterial : '',
      horaInicio: esHora(i.horaInicio) ? i.horaInicio : '', horaFin: esHora(i.horaFin) ? i.horaFin : '', informe: D.corta(i.observaciones, 2000, 'Nota', n), materiales,
      ...(est === 'completado' && { completado: { ...suyo, dia }, cerrado: dia }), ...(est === 'noaplica' && { cerrado: diaDe(fin) }),
      creado: { ...P.busca(lista(i.historial)[0]?.tecnico), en: a0 }, cambiado: { por: 'origen', nombre: NADIE, en: iso(i.updatedAt) || fin },
    };
    if (est === 'completado' && !Object.keys(t.fotos).length) t.sinFoto = 'Sin foto en la app anterior';
    const im = importe(i, t, D);
    if (im) { IM.set(n, im); const p = pasoDe(im); if (p) t.presupuesto = p; }
    if (verdad(i.certifFacturada)) {
      const mes = limpio(i.certifMesFac).slice(0, 7) || dia.slice(0, 7);
      // El mes en marcha no se ha cerrado: se certifica en la app nueva, con todo lo que se haga hasta fin de mes.
      if (mes >= op.enMarcha) { if (im) delete im.certificada; L.mira('Marcada como certificada en el mes en marcha', n, `En ${mes}. Queda sin certificar hasta que se emita el mes`); }
      else { facturada.set(n, mes); t.certificado = mes; }
    }
    t.porCobrar = hayQueCobrar(t);
    T.set(n, t);
    historia(i, t, D);
    L.migra('Incidencias', n, id);
  }
  for (const [a, l] of avisos) if (l.length > 1) L.mira('Mismo número de aviso en varias incidencias', l.join(', '), `Aviso ${a}`);
  const precios = catalogo(o, D);
  certificaciones(o, D, op, T, IM, facturada);
  albaranes(o, D, T);
  for (const t of T.values()) D.pon(ruta.trabajo(AP, t.id), t);
  for (const [n, im] of IM) { const t = T.get(n)!; D.pon(ruta.importe(AP, t.id), { ...im, vivo: !im.certificada && !t.baja } satisfies Importe); }
  D.pon(ruta.precios(AP), precios);
  const resto = (tipo: string, l: string[], motivo: string) => l.forEach((k) => { L.lee(tipo, k); L.descarta(tipo, k, motivo); });
  resto('Avisos internos de incidencias', [...Object.entries(o.incidencias.notifications ?? {}), ...Object.entries(o.incidencias.techNotifs ?? {})].flatMap(([q, v], i) => Object.keys(v as object).map((k) => `${i}-${idCorto(q)}/${k}`)), 'Avisos de la campanilla de la app anterior, no trabajo. La nueva crea los suyos');
  resto('Cuentas de incidencias', Object.keys(o.incidencias.users ?? {}).map(idCorto), 'No se migran cuentas ni contraseñas: cada persona recibe una invitación');
}

function importe(i: J, t: Trabajo, D: Destino): Importe | null {
  const n = i.id as number, L = D.libro, venta = leeImporte(limpio(i.certifImporte).replace(/^(-?\d+)\.(\d{1,2})$/, '$1,$2')), docs = [...lista(i.pdfs), ...lista(i.pdfsSaidres), ...lista(i.pedidos)], manual = limpio(i.estadoPresupManual), margen = limpio(i.importePresup);
  const con = i.estado === 'PRESUPUESTO' || docs.length > 0 || verdad(i.aprobadoPM) || verdad(i.rechazadoPM) || (t.menor && (!!manual || !!margen));
  if (margen) {
    L.mira('Margen sin coste', n, `Tenía anotado «${margen}» en «% Margen». Sin el coste no se puede calcular nada, así que queda solo en el historial`);
    D.movimiento(AP, { id: `h-${t.id}-margen`, trabajo: t.id, modulo: MOD, tipo: 'origen', por: 'origen', nombre: NADIE, en: t.cambiado.en, reservado: true, cambios: [{ campo: '% de margen en la app anterior', antes: '', despues: margen }] });
  }
  if (!con && venta === null) return null;
  const im: Importe = { id: t.id, modulo: MOD, numero: t.numero!, titulo: t.titulo, precios: {}, coste: null, venta, mes: '', motivoMes: '', vivo: true, cambiado: t.cambiado, version: 1 };
  if (con) {
    const documentos: Record<string, Documento> = {}, nadie = { por: 'origen', nombre: NADIE };
    for (const [clase, campo] of [['oferta', 'pdfs'], ['propio', 'pdfsSaidres'], ['pedido', 'pedidos']] as const) for (const [k, d] of lista(i[campo]).entries()) {
      const id = `${n}/${campo}/${k + 1}`, dia = dMA(d.fecha) || diaDe(t.creado.en);
      L.lee('Documentos de presupuesto', id);
      documentos[`d-${clase}-${k + 1}`] = { ...nadie, en: mediodia(dia), clase, nombre: limpio(d.nombre).slice(0, 160) || 'Documento', ...D.archivo(AP, t.id, MOD, String(d.url), limpio(d.nombre)) };
      L.migra('Documentos de presupuesto', id, `${t.id}/d-${clase}-${k + 1}`);
    }
    const hito = (dia: Dia) => ({ ...nadie, en: mediodia(dia), dia, ...(venta !== null && { importe: venta }) }), dPM = dMA(i.aprobadoPMFecha), dAE = dMA(i.aprobadoAENAFecha), p: Presupuesto = { documentos, sinOferta: !lista(i.pdfs).length && lista(i.pdfsSaidres).length > 0 };
    const cierre = t.completado?.dia ?? diaDe(t.cambiado.en);
    if (verdad(i.aprobadoPM) || manual === 'aprobado') p.interno = hito(dPM || cierre);
    if (verdad(i.aprobadoAENA) || manual === 'aprobado_aena') { p.aena = hito(dAE || cierre); p.interno ??= hito(dPM || dAE || cierre); if (!dAE) L.mira('Aprobación de AENA sin fecha', n, `Se ha puesto ${cierre}`); }
    if (verdad(i.enviado)) { p.enviado = hito(dPM || cierre); }
    if (verdad(i.ejecutado)) { p.ejecutado = hito(t.completado?.dia ?? cierre); if (!t.completado) L.mira('Ejecutada pero sin completar', n, 'Consta como ejecutada y sigue en «Presupuesto»'); }
    if (verdad(i.rechazadoPM)) p.rechazo = { ...nadie, en: mediodia(dMA(i.rechazadoPMFecha) || cierre), motivo: limpio(i.rechazadoPMMotivo) || 'Sin motivo anotado' };
    if (manual === 'pend_apro' && p.interno) L.mira('Presupuesto con dos estados', n, 'Aprobado por la empresa y a la vez marcado a mano como «Pendiente de aprobación». Se migra como aprobado');
    im.presupuesto = p;
  }
  if (verdad(i.certifFacturada)) {
    im.certificada = limpio(i.certifMesFac).slice(0, 7);
    if (esObra(t) && !im.presupuesto?.aena) { im.excepcion = { por: 'origen', nombre: NADIE, en: t.cambiado.en, motivo: 'Certificada en la app anterior sin aprobación de AENA anotada' }; L.mira('Obra certificada sin aprobación de AENA anotada', n); }
  }
  return im;
}

function historia(i: J, t: Trabajo, D: Destino) {
  for (const [k, h] of cambiosDe(lista(i.historial)).entries()) {
    const id = `${i.id}/${k + 1}`, en = h.en || t.creado.en;
    D.libro.lee('Historial de incidencias', id);
    if (!h.campos.length) { D.libro.une('Historial de incidencias', id, 'Se guardó sin cambiar nada respecto al anterior'); continue; }
    for (const r of [false, true]) {
      const c = h.campos.filter((x) => x.reservado === r).map(({ campo, antes, despues }) => ({ campo, antes, despues }));
      if (c.length) D.movimiento(AP, { id: `h-${t.id}-${k + 1}${r ? 'r' : ''}`, trabajo: t.id, modulo: MOD, tipo: 'origen', ...D.personas.busca(h.quien), en, cambios: c, reservado: r } satisfies Movimiento);
    }
    D.libro.migra('Historial de incidencias', id, t.id);
  }
}

/* ---------- Precios, contrato y certificaciones ---------- */
const idMat = (nombre: string) => `m-${idCorto(nombre.toUpperCase())}`;
const punto = (v: unknown): Centimos | null => { const t = limpio(v); return /^-?\d+([.,]\d+)?$/.test(t) ? Math.round(Number(t.replace(',', '.')) * 100) : null; };
function catalogo(o: Origen, D: Destino): Precios {
  const c: Catalogo = { lista: {}, version: 1 }, p: Precios = {};
  for (const [nombre, precio] of Object.entries((o.incidencias.certif?.catalogoMateriales ?? {}) as J)) {
    D.libro.lee('Materiales del catálogo', nombre);
    const id = idMat(limpio(nombre)), v = punto(precio);
    c.lista[id] = { nombre: limpio(nombre).slice(0, 160) };
    if (v !== null) p[id] = [{ desde: '2026-04-01', importe: v }]; else D.libro.mira('Material del catálogo sin precio', nombre);
    D.libro.migra('Materiales del catálogo', nombre, id);
  }
  D.pon(ruta.catalogo(AP), c);
  return p;
}
const empresa = (e: J | undefined): Empresa => ({ nombre: limpio(e?.empresa), nif: limpio(e?.nif), direccion: limpio(e?.direccion), cp: limpio(e?.cp), ciudad: limpio(e?.ciudad), telefono: limpio(e?.telefono), correo: limpio(e?.email) });

function certificaciones(o: Origen, D: Destino, op: OpcionesInc, T: Map<number, Trabajo>, IM: Map<number, Importe>, facturada: Map<number, string>) {
  const c = (o.incidencias.certif ?? {}) as J, L = D.libro, expediente = limpio(c.doc?.nomCertif), emp = empresa(c.proveedor), cli = empresa(c.cliente);
  D.pon(ruta.contrato(AP), { expediente, empresa: emp, cliente: cli, fijos: [{ desde: op.desde, importe: op.fijo }], version: 1 } satisfies Contrato);
  const prev = (c.matPrevPorMes ?? {}) as Record<string, unknown>, meses = [...new Set([...facturada.values(), ...Object.keys(prev)])].sort(), ultimo = limpio(c.mesPrevGlobal) || meses.at(-1)!;
  for (let m = op.desde; m < meses.at(-1)!; m = mesMas(m, 1)) if (!meses.includes(m)) meses.push(m);
  for (const mes of meses.sort()) {
    const lineas: Certificacion['lineas'] = {}, material: Linea[] = [], obras: Obra[] = [], trabajos: string[] = [];
    let exacto = 0;
    for (const [k, l] of lista(prev[mes]).entries()) {
      const id = `${mes}/${k + 1}`, nombre = limpio(l.nombre), cantidad = Number(limpio(l.cantidad).replace(',', '.')), precio = punto(l.precioUnit);
      L.lee('Líneas de material del mes', id);
      if (!nombre || !(cantidad > 0)) { L.descarta('Líneas de material del mes', id, nombre ? `«${nombre}» sin cantidad: no sumaba nada` : 'Línea en blanco'); continue; }
      const kl = `l-${String(k + 1).padStart(4, '0')}`;
      lineas[kl] = { nombre: nombre.slice(0, 160), cantidad, precio };
      exacto += cantidad * (Number(limpio(l.precioUnit).replace(',', '.')) || 0) * 100;
      material.push({ id: kl, ref: 'Preventivos', nombre, cantidad, precio, importe: precio === null ? 0 : porCantidad(cantidad, precio) });
      L.migra('Líneas de material del mes', id, `Certificación ${mes}`);
    }
    for (const [n] of [...facturada].filter(([, m]) => m === mes).sort(([a], [b]) => a - b)) {
      const t = T.get(n)!, im = IM.get(n);
      trabajos.push(t.id);
      if (esObra(t)) { obras.push({ trabajo: t.id, ref: refDe(t), nombre: t.titulo, importe: im?.venta ?? 0, aprobada: !!im?.presupuesto?.aena, excepcion: im?.excepcion?.motivo ?? '' }); if (im?.venta === null || !im) L.mira('Obra certificada sin importe', n); continue; }
      const l = lineasDe(t, im, {});
      material.push(...l);
      exacto += l.reduce((a, x) => a + x.importe, 0);
      if (!l.length) L.mira('Certificada sin material ni importe', n, `En ${mes}`);
      else if (l.some((x) => x.precio === null)) L.mira('Certificada sin importe', n, `En ${mes}`);
    }
    const s = (l: { importe: number }[]) => l.reduce((a, x) => a + x.importe, 0), en = mediodia(ultimoDia(mes)), f = { por: 'origen', nombre: NADIE, en };
    // Se conserva el total que se dio, que sumaba antes de redondear. Con medios céntimos, puede no ser la suma de las líneas.
    const mat = redondea(exacto);
    if (mat !== s(material)) L.mira('Certificación con medio céntimo', mes, `Las líneas suman ${s(material) / 100} € y el total que se dio es ${mat / 100} €. Se conserva el que se dio`);
    if (mes >= op.enMarcha) { D.pon(ruta.certificacion(AP, mes), { id: mes, estado: 'borrador', numero: '', ajustes: {}, lineas, reaperturas: [], cambiado: f, version: 1 } satisfies Certificacion); continue; }
    const cuenta: Cuenta = { mes, fijo: op.fijo, ajustes: [], material, obras, trabajos, totales: { fijo: op.fijo, ajustes: 0, neto: op.fijo, material: mat, obras: s(obras), total: op.fijo + mat + s(obras) } };
    // El número solo está anotado en la última. Las anteriores se cuentan hacia atrás.
    const numero = Number(limpio(c.doc?.numCertif)) - (Number(ultimo.slice(0, 4)) * 12 + Number(ultimo.slice(5)) - Number(mes.slice(0, 4)) * 12 - Number(mes.slice(5)));
    D.pon(ruta.certificacion(AP, mes), { id: mes, estado: 'emitida', numero: numero > 0 ? String(numero) : '', ajustes: {}, lineas, emision: { ...f, cuenta, expediente, empresa: emp, cliente: cli }, reaperturas: [], cambiado: f, version: 1 } satisfies Certificacion);
  }
  for (const [k, l] of lista(c.materialesPreventivos).entries()) { L.lee('Líneas de material del mes', `borrador/${k + 1}`); L.descarta('Líneas de material del mes', `borrador/${k + 1}`, limpio(l.nombre) ? `Borrador sin guardar en ningún mes: ${limpio(l.cantidad)} × «${limpio(l.nombre)}», sin precio` : 'Línea en blanco'); }
}

// En la app anterior el título de los albaranes era siempre el nombre del proveedor.
function albaranes(o: Origen, D: Destino, T: Map<number, Trabajo>) {
  const l = lista(o.incidencias.albaranes).sort((a, b) => (dMA(a.fecha) || '').localeCompare(dMA(b.fecha) || '') || a.id - b.id);
  for (const [k, a] of l.entries()) {
    const id = `alb-${a.id}`, dia = dMA(a.fecha) || diaDe(a.id), f = { por: 'origen', nombre: NADIE, en: iso(a.id) || mediodia(dia) };
    D.libro.lee('Albaranes', a.id);
    const ts = lista<number>(a.incidencias).flatMap((n) => { const t = T.get(Number(n)); if (!t) D.libro.mira('Albarán de una incidencia que no existe', a.id, `Incidencia ${n}`); return t ? [[t.id, { numero: t.numero!, titulo: t.titulo }]] : []; });
    const adjuntos = Object.fromEntries(lista(a.fotos).map((x, i) => {
      const c = `${a.id}/${i + 1}`;
      D.libro.lee('Adjuntos de albaranes', c); D.libro.migra('Adjuntos de albaranes', c, id);
      return [`a-${String(i + 1).padStart(4, '0')}`, { ...f, en: iso(x.at) || f.en, nombre: limpio(x.name) || 'Foto', ...D.archivo(AP, id, MOD, String(x.url), limpio(x.name)) }];
    }));
    if (!Object.keys(adjuntos).length) D.libro.mira('Albarán sin foto', a.id, limpio(a.titulo));
    D.pon(ruta.albaran(AP, id), { id, codigo: `ALB-${String(k + 1).padStart(4, '0')}`, titulo: limpio(a.titulo).slice(0, 160) || 'Albarán', fecha: dia, proveedor: limpio(a.titulo).slice(0, 120), numero: '', trabajos: Object.fromEntries(ts), adjuntos, creado: f, cambiado: f, vivo: true, version: 1 } satisfies Albaran);
    D.libro.migra('Albaranes', a.id, id);
  }
}
