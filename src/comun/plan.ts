// La hoja de cada día: qué hay que cubrir y en qué apartado va. Oficina y móvil usan la misma.
import { diaDe, diasEntre, sumaDias, type Dia } from './fechas.ts';
import { vacias } from './fichas.ts';
import { estaAtrasado, falta, fotosDe, visibles, type Datos } from './operaciones.ts';
import type { Modulo } from './permisos.ts';
import type { Trabajo } from './tipos.ts';

export const SECCION = {
  extra: 'Actuación extraordinaria', preventivos: 'Preventivos', incidencias: 'Incidencias', avisos: 'Avisos', mensual: 'Checklist mensual', diario: 'Checklist diario', desbroce: 'Desbroces', vallado: 'Tramos de vallado', puntual: 'Actuaciones puntuales', parte: 'Parte de trabajos',
} as const;
export type Seccion = keyof typeof SECCION;
export const SECCIONES = Object.keys(SECCION) as Seccion[];
/** Donde no cabe el nombre entero: las columnas de la semana. */
export const SECCION_C: Record<Seccion, string> = { ...SECCION, extra: 'Extraordinaria', mensual: 'Mensual', diario: 'Checklist', vallado: 'Vallado', puntual: 'Puntuales', parte: 'Parte' };

/** La ficha de las fotos del parte de trabajos. */
export const TIPO_PARTE = 'tv-fotos';

export function seccionDe(t: Pick<Trabajo, 'modulo' | 'labor' | 'bloques' | 'tipo'>): Seccion {
  if (t.modulo === 'incidencias' || t.modulo === 'preventivos') return t.modulo;
  switch (t.labor) {
    case 'extra': return 'extra';
    case 'aviso': case 'peligro': return 'avisos';
    case 'desbroce': return 'desbroce';
    case 'corte': return 'vallado';
    case 'actuacion': return 'puntual';
    // El control de alturas (RGS02) es una tarea más del día que toca; el de ayudas visuales (RGS03) dura todo el mes.
    default: return t.tipo === TIPO_PARTE ? 'parte' : t.bloques.some((b) => b.modelo === 'rgs03') ? 'mensual' : 'diario';
  }
}
/** Los apartados de la hoja de un aeropuerto. Salen todos, también los que ese día no tienen nada. */
export const seccionesDe = (mods: readonly Modulo[]): Seccion[] => SECCIONES.filter((k) => (k === 'preventivos' || k === 'incidencias' ? mods.includes(k) : k === 'diario' || k === 'avisos' ? mods.includes('limpieza') || mods.includes('vegetacion') : mods.includes('vegetacion')));

/** El día al que pertenece algo cerrado. Un preventivo, al que tocaba: se mira si se cumplió. Lo que no aplica, al suyo, se descarte cuando se descarte: no se hizo ningún otro. */
export const diaCerrado = (t: Trabajo): Dia => (t.modulo === 'preventivos' ? t.previsto : t.estado === 'noaplica' && !t.sinFecha ? t.hasta || t.previsto : t.completado?.dia ?? t.cerrado ?? t.previsto);
/** Lo que se cuenta como hecho en toda cifra: lo cerrado, también lo que no aplica. Con lo que queda por hacer y lo atrasado suma siempre el total. */
export const yaEsta = (t: Pick<Trabajo, 'abierto'>): boolean => !t.abierto;
export const cuantosHechos = (l: readonly Trabajo[]): number => l.filter(yaEsta).length;
/** Atrasado de verdad. Un aviso no se atrasa, y en la oficina lo que espera el visto bueno del presupuesto está parado, no atrasado. */
export const vaTarde = (t: Trabajo, hoy: Dia, oficina = true): boolean => estaAtrasado(t, hoy) && seccionDe(t) !== 'avisos' && !(oficina && t.presupuesto === 'aprobar');
/** Hecho antes del día para el que estaba. En la oficina sigue a la vista ese día: si no, parece que se ha borrado. */
export const adelantado = (t: Trabajo, d: Dia): boolean => t.estado === 'completado' && t.previsto === d && diaCerrado(t) < d;
/** Un día de los de en medio de un trabajo de varios: no suma, pero ocupa a quien lo lleva. El control del mes tiene su propio sitio. */
export const sigueEn = (t: Trabajo, d: Dia): boolean => t.abierto && !t.sinFecha && t.previsto <= d && d < (t.hasta || '') && seccionDe(t) !== 'mensual';
/** Los de varios días que pisan esas fechas, por orden de llegada: la franja que cruza la semana. */
export const tramosDe = <T extends Trabajo>(l: readonly T[], de: Dia, a: Dia): T[] => l.filter((t) => t.previsto <= a && (t.hasta || '') >= de && sigueEn(t, t.previsto)).sort((x, y) => x.previsto.localeCompare(y.previsto) || y.hasta!.localeCompare(x.hasta!) || x.titulo.localeCompare(y.titulo, 'es', { numeric: true }) || x.id.localeCompare(y.id));
/** «toca» ese día, viene «tarde» de antes, o nada. Los avisos no se atrasan: siguen saliendo hasta que se resuelven. */
export function enDia(t: Trabajo, d: Dia, hoy: Dia, oficina = true): 'toca' | 'tarde' | null {
  if (!t.abierto) return diaCerrado(t) === d || (d === hoy && t.cerrado === hoy) || (oficina && adelantado(t, d)) ? 'toca' : null;
  if (t.sinFecha) return d === hoy && t.estado === 'curso' ? 'toca' : null;
  const fin = t.hasta || t.previsto;
  if (t.previsto <= d && d <= fin) return 'toca';
  if (d >= hoy && fin < d && seccionDe(t) === 'avisos') return 'toca';
  if (d !== hoy || fin > hoy) return null;
  return seccionDe(t) === 'extra' ? 'toca' : oficina && t.presupuesto === 'aprobar' ? null : 'tarde';
}
/** Una extraordinaria que ya exige actuar: la de hoy y la que quedó sin hacer. La de otro día no sale hasta que llega. */
export const extraYa = (t: Trabajo, hoy: Dia): boolean => t.abierto && t.labor === 'extra' && enDia(t, hoy, hoy) === 'toca';
/** El único día en que un trabajo suma en el avance: hecho, el suyo; sin hacer, el último que tiene. Así la semana es la suma de sus días. */
export const cuentaEn = (t: Trabajo): Dia | null => (!t.abierto ? diaCerrado(t) : t.sinFecha ? null : t.hasta || t.previsto);
/** Por qué se enseña un día algo que no suma en él. Con esto se titula su grupo. */
export const OTROS = { antes: 'Siguen abiertos de antes', marcha: 'En curso sin día puesto', dura: 'Siguen otros días', hecho: 'Hechos hoy, de otro día', no: 'No aplican, de otro día', ya: 'Hechos antes de su día' } as const;
export const porQueSale = (t: Trabajo, d: Dia): keyof typeof OTROS => (!t.abierto ? (adelantado(t, d) ? 'ya' : t.estado === 'noaplica' ? 'no' : 'hecho') : t.sinFecha ? 'marcha' : (t.hasta || t.previsto) < d ? 'antes' : 'dura');
/** Un apartado del día: `l`, todo lo que enseña; `suyo`, lo que suma ese día (de ahí `hechos` y `total`); `otros`, lo que se enseña sin sumar: avisos de antes, incidencias en marcha sin día, lo que dura hasta otro día. */
export interface Apartado<T extends Trabajo> { k: Seccion; l: T[]; suyo: T[]; otros: T[]; hechos: number; total: number }
export interface Hoja<T extends Trabajo> { secciones: Apartado<T>[]; /** Todo lo que se enseña ese día sin sumar */ otros: T[]; tarde: T[]; hechos: number; total: number; faltan: number; /** Lo de varios días que ese día está a medias */ duran: T[]; /** Lo que quedó sin hacer, también las extraordinarias, que siguen arriba en su apartado: los mismos que «Atrasados» en la semana y en el mes */ sinHacer: T[]; /** Las extraordinarias que quedaron sin hacer */ extras: T[]; /** Lo que hay que cubrir ese día y no tiene a nadie: lo que cuenta, lo de varios días y las extraordinarias que quedaron */ sinTecnico: T[]; /** Lo mismo en el resto de lo que se enseña sin sumar */ sinOtros: T[]; /** Avisos de otros días que siguen sin resolver */ siguen: number }
/** Sin hacer y sin nadie puesto. */
export const deNadie = (t: Pick<Trabajo, 'abierto' | 'tecnicos'>): boolean => t.abierto && !Object.keys(t.tecnicos).length;
const orden = (a: Trabajo, b: Trabajo) => Number(!a.abierto) - Number(!b.abierto) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }) || a.id.localeCompare(b.id);
/** Lo que viene de antes, del más antiguo al más nuevo: es lo que más ha esperado. */
const porViejo = (d: Dia) => (a: Trabajo, b: Trabajo) => { const v = (t: Trabajo) => porQueSale(t, d) === 'antes'; return v(a) && v(b) ? (a.hasta || a.previsto).localeCompare(b.hasta || b.previsto) || orden(a, b) : orden(a, b); };
export function hojaDe<T extends Trabajo>(l: readonly T[], d: Dia, hoy: Dia, mods: readonly Modulo[], oficina = true): Hoja<T> {
  const toca = l.filter((t) => enDia(t, d, hoy, oficina) === 'toca').sort(orden), fijas = seccionesDe(mods), con = new Set(toca.map(seccionDe));
  const secciones = SECCIONES.filter((k) => fijas.includes(k) || con.has(k)).map((k) => { const s = toca.filter((t) => seccionDe(t) === k), c = s.filter((t) => cuentaEn(t) === d); return { k, l: s, suyo: c, otros: s.filter((t) => cuentaEn(t) !== d).sort(porViejo(d)), hechos: cuantosHechos(c), total: c.length }; });
  // Se enseña, pero no suma, lo que cuenta en otro día: una incidencia en marcha sin fecha, un aviso de la semana pasada, un control que dura todo el mes.
  const cuenta = toca.filter((t) => cuentaEn(t) === d), otros = toca.filter((t) => cuentaEn(t) !== d), duran = otros.filter((t) => sigueEn(t, d)), hechos = cuantosHechos(cuenta),
    tarde = l.filter((t) => enDia(t, d, hoy, oficina) === 'tarde').sort((a, b) => a.previsto.localeCompare(b.previsto)), extras = otros.filter((t) => seccionDe(t) === 'extra' && vaTarde(t, hoy, oficina) && porQueSale(t, d) === 'antes');
  return { secciones, otros, tarde, extras, sinHacer: [...extras, ...tarde], hechos, total: cuenta.length, faltan: cuenta.length - hechos, duran, sinTecnico: [...cuenta, ...duran, ...extras].filter(deNadie), sinOtros: otros.filter((t) => deNadie(t) && !duran.includes(t) && !extras.includes(t)), siguen: otros.filter((t) => t.abierto && seccionDe(t) === 'avisos').length };
}
/** Si un día ya pasado dejó algo atrasado. Es lo único que lo pinta de rojo, en todas las pantallas: un aviso abierto no se atrasa. */
export const quedoMal = (l: readonly Trabajo[], d: Dia, hoy: Dia, oficina = true): boolean => d < hoy && l.some((t) => cuentaEn(t) === d && vaTarde(t, hoy, oficina));
/** Quién lleva qué. Lo que hacen dos cuenta en los dos: no se puede sumar. Lo que no es de nadie, al final con `uid` vacío. */
export interface Reparto { uid: string; nombre: string; hechos: number; total: number; /** De varios días a medias, o una extraordinaria que quedó: no suman, pero ocupan */ sigue: number }
export function repartoDe(l: readonly Trabajo[], duran: readonly Trabajo[] = []): Reparto[] {
  const m = new Map<string, Reparto>();
  for (const [i, t] of [...l, ...duran].entries()) {
    // Lo hecho es de quien lo hizo aunque estuviera asignado a otro.
    const firma = t.completado && t.completado.por !== 'origen' ? { [t.completado.por]: t.completado.nombre } : null, q = Object.entries(firma ?? t.tecnicos);
    for (const [uid, nombre] of q.length ? q : [['', 'Sin técnico']] as [string, string][]) { const r = m.get(uid) ?? { uid, nombre, hechos: 0, total: 0, sigue: 0 }; if (i >= l.length) r.sigue++; else { r.total++; if (yaEsta(t)) r.hechos++; } m.set(uid, r); }
  }
  return [...m.values()].sort((a, b) => Number(!a.uid) - Number(!b.uid) || a.nombre.localeCompare(b.nombre, 'es'));
}
/** Cuánto lleva una tabla, contando filas acabadas: «12 de 96 elementos». */
const QUE: Record<string, string> = { rgs02: 'zonas', rgs03: 'elementos', limpieza: 'puestos' };
export function llevaTabla(t: Pick<Trabajo, 'bloques' | 'respuestas'>): { n: number; de: number; que: string } | null {
  const b = visibles(t as Trabajo).find((x) => x.clase === 'tabla' && x.filas?.length);
  if (!b) return null;
  const faltan = new Set(vacias(b, t.respuestas).map((x) => x.f.id)), F = b.filas!;
  return { n: F.filter((f) => !faltan.has(f.id)).length, de: F.length, que: QUE[b.modelo ?? ''] ?? 'filas' };
}
/** Mover un trabajo de varios días mueve también su último día: si no, encoge o da error. */
export const cambiosDeDia = (t: Pick<Trabajo, 'previsto' | 'hasta'>, dia: Dia): { previsto: Dia; hasta?: Dia } => (t.hasta ? { previsto: dia, hasta: sumaDias(dia, diasEntre(t.previsto, t.hasta)) } : { previsto: dia });
/** Pasar un trabajo a otro día y su vuelta exacta: el día, el último si dura varios, y sin día si no lo tenía. `tec`: a quién se le da de paso, si no es de nadie. */
export function pasoA(t: Pick<Trabajo, 'previsto' | 'hasta' | 'tecnicos' | 'abierto' | 'sinFecha'>, dia: Dia, tec: Record<string, string> = {}): { ida: Datos['editar']; vuelta: Datos['editar'] } {
  const de = cambiosDeDia(t, dia), da = deNadie(t) && Object.keys(tec).length > 0, cambios = { ...de, ...(da && { tecnicos: tec }) }, antes = { previsto: t.previsto, ...(de.hasta && { hasta: t.hasta! }), ...(da && { tecnicos: t.tecnicos }) };
  return { ida: { cambios, antes }, vuelta: { cambios: antes, antes: cambios, ...(t.sinFecha && { sinFecha: true }) } };
}
/** Empezó antes de ese día y sigue sin acabar: lo ocupa hasta el último, también ese. */
export const enMarcha = (t: Trabajo, d: Dia): boolean => t.abierto && !t.sinFecha && t.previsto < d && d <= (t.hasta || '');
/** Lo que tiene cada zona y cada tramo, visto desde un día. `suyo`: lo que ya lo ocupa, empiece en él o esté en marcha. De varios, el que empieza en él, que es el que se puede quitar. `otros`: lo abierto en otros días; de varios, el más antiguo. */
export function zonasEn<T extends Trabajo>(l: readonly T[], d: Dia): { suyo: Map<string, T>; otros: Map<string, T> } {
  const L = l.filter((t) => t.zonaId && (t.labor === 'desbroce' || t.labor === 'corte') && !t.baja && t.estado !== 'noaplica' && !t.sinFecha), va = (t: T) => (t.previsto !== d ? 1 : t.abierto ? 2 : 0), mapa = (x: T[]) => new Map(x.map((t) => [t.zonaId!, t]));
  return { suyo: mapa(L.filter((t) => t.previsto === d || enMarcha(t, d)).sort((a, b) => va(a) - va(b))), otros: mapa(L.filter((t) => t.abierto && t.previsto !== d && !enMarcha(t, d)).sort((a, b) => b.previsto.localeCompare(a.previsto))) };
}
/** Un parte es de su fecha: el RGS03, de su mes; el de limpieza y el de trabajos, de su día. Informes los busca por ahí, así que no se mueven. El RGS02 sí: vale el día en que se mide. */
export const fijoDe = (t: Pick<Trabajo, 'bloques' | 'tipo'>): 'mes' | 'dia' | '' => (t.bloques.some((b) => b.modelo === 'rgs03') ? 'mes' : t.bloques.some((b) => b.modelo === 'limpieza') || t.tipo === TIPO_PARTE ? 'dia' : '');
/** Al pasar trabajos a un día, lo de serie que ese día ya tiene igual, y de lo mismo atrasado varias veces, todo menos uno: las papeleras de cada día no se hacen dos veces en uno. */
export function repetidos<T extends Trabajo>(l: readonly T[], todo: readonly Trabajo[], d: Dia): T[] {
  const cual = (t: Trabajo) => [t.modulo, t.tipo, t.titulo, t.punto, t.zonaId, t.lugar].join('|'), ya = new Set(todo.filter((t) => t.tipo && !t.baja && !t.sinFecha && t.previsto === d).map(cual));
  return l.filter((t) => { if (!t.serie || !t.tipo || t.previsto === d) return false; const k = cual(t), si = ya.has(k); ya.add(k); return si; });
}
/** Si la casilla lo da por hecho de un toque o abre la ficha donde falta algo. Un desbroce se pinta siempre y un parte sin fotos no es un parte. */
export const queHace = (t: Trabajo): 'marca' | 'abre' => (t.labor === 'desbroce' || (t.tipo === TIPO_PARTE && !fotosDe(t).length) || falta(t) ? 'abre' : 'marca');
/** Lo mismo que quedó sin hacer varios días va junto: diez filas iguales no dicen más que una. */
export interface Grupo<T extends Trabajo> { k: string; t: string; l: T[] }
export function agrupa<T extends Trabajo>(l: readonly T[]): Grupo<T>[] {
  const m = new Map<string, T[]>();
  for (const t of l) { const k = t.tipo ? `${t.modulo}|${t.tipo}` : t.id, y = m.get(k); if (y) y.push(t); else m.set(k, [t]); }
  return [...m].map(([k, v]) => ({ k, t: v[0]!.tipo ? v[0]!.categoria || v[0]!.titulo : v[0]!.titulo, l: v })).sort((a, b) => b.l.length - a.l.length || a.l[0]!.previsto.localeCompare(b.l[0]!.previsto) || a.t.localeCompare(b.t, 'es'));
}
/** «Desbroce Z-47 EXPROPIADAS» dentro de Desbroces es «Z-47 EXPROPIADAS». Una medida conserva «Altura»: medir no es segar. */
export const corto = (t: Pick<Trabajo, 'titulo' | 'zonaId'>): string => (t.zonaId ? t.titulo.replace(/^(Desbroce|Corte) /, '') : t.titulo);
/** El nombre y el primer apellido, sin partir un «de la». */
export const breve = (n: string) => /^\S+(?: (?:de|del|la|las|los|y))* \S+/i.exec(n)?.[0] ?? n;
/** Quién lo hizo o lo tiene, con nombre y primer apellido. Lo que venía sin firmar no se atribuye a nadie. */
export const quienDe = (t: Pick<Trabajo, 'completado' | 'tecnicos'>): string => (t.completado ? (t.completado.por === 'origen' ? [] : [t.completado.nombre]) : Object.values(t.tecnicos)).map(breve).join(', ');
/** Desde cuándo falta: «desde el 11/12». */
export const desdeCuando = (l: readonly Trabajo[]): Dia => l.reduce((a, t) => (t.previsto < a ? t.previsto : a), l[0]?.previsto ?? diaDe(Date.now()));
