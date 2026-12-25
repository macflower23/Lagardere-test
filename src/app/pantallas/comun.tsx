// Lo que usan varias pantallas: buscar, la tarjeta de actuación, lo que pide atención y cómo se llega a una lista ya filtrada.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { where } from 'firebase/firestore';
import { mesDeCobro, mesMas, type Certificacion } from '../../comun/certificacion.ts';
import { enCorto, mesDe, type Dia } from '../../comun/fechas.ts';
import { esMala } from '../../comun/fichas.ts';
import { pasoDe, type Importe } from '../../comun/importes.ts';
import { aperturaDe, comentariosDe, estaFuera, fotosDe } from '../../comun/operaciones.ts';
import { puede, type Modulo } from '../../comun/permisos.ts';
import { agrupa, enDia, quienDe, seccionDe } from '../../comun/plan.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { situa } from '../../comun/vegetacion.ts';
import { Ic, type Icono } from '../iconos.tsx';
import { conoce, deAqui, ficha, puedo, sinLeer, trabajos, useEstado, zonas, type Estado, type Vista } from '../nucleo.ts';
import { Act, Chip, claseDe, desdeEl, Et, Fallida, Hoja, Hueco, llano, Quien, recuerda, situacion, tecnicosDe, vaTarde, type Filtros, type PropsAct } from '../piezas.tsx';
import { abre, ruta, ve } from '../ruta.ts';
import { useDoc, useLista } from '../vivo.ts';
import { puedeMover } from './estados.tsx';
import { Fila, FilaGrupo } from './planificacion/Dia.tsx';

export const coincide = (t: Trabajo, q: string) => llano([t.numero, t.aviso, t.titulo, t.lugar, t.zona, t.categoria, t.descripcion, ...Object.values(t.tecnicos)].join(' ')).includes(llano(q.trim()));
export const usePiden = (si: boolean) => useDoc<{ n: number }>(si ? 'sistema/solicitudes' : null).d?.n ?? 0;

/* ---------- Tarjeta de actuación ---------- */
/** La actuación tal y como sale en toda lista de la oficina. `menu` abre el menú de estado; `kan` la pone en el Kanban. */
export function Actuacion({ t, menu, kan, k, chips }: { t: Vista; menu?: (t: Vista, junto: HTMLElement) => void; kan?: PropsAct['kan']; /** Color del borde: en el Kanban, el del grupo */ k?: string; /** En lugar de lugar y zona */ chips?: ReactNode }) {
  const s = useEstado(), e = t.baja ? (['borrar', 'gris', 'De baja'] as const) : situacion(t, s.hoy, true), desde = desdeEl(t, s.hoy);
  return (
    <Act id={t.id} n={t.numero ?? 'Nuevo'} abre={() => { if (t.baja) conoce(t); abre(t.id, t.presupuesto === 'aprobar' && kan ? 'economica' : null); }} k={k ?? e[1]} t={t.titulo} cat={claseDe(t)} fecha={t.abierto && t.sinFecha ? 'Sin fecha' : desde || enCorto(t.completado?.dia ?? t.previsto)} mal={vaTarde(t, s.hoy)}
      est={{ t: e[2], c: e[1], menu: menu && !t.baja && puedeMover(t) ? (b) => menu(t, b) : undefined }} {...(kan && { kan: puedo('trabajar', s) || (kan !== 'fija' && 'paso' in kan) ? kan : 'fija' })}
      ets={<>{t.maximo && <Et c="max">MÁXIMO</Et>}{t.menor && <Et c="obra">OBRA MENOR</Et>}{t.labor === 'extra' && <Et c="max">EXTRA</Et>}<Quien>{tecnicosDe(t) || quienDe(t)}</Quien></>}
      chips={chips ?? <>{t.lugar ? <Chip i="lugar">{t.lugar}</Chip> : <Chip i="lugar">Sin lugar</Chip>}{t.zona && <Chip i="capas">{t.zona}</Chip>}</>}
      cont={[['foto', fotosDe(t).length, 'fotos'], ['nota', comentariosDe(t).length, 'mensajes']]} />
  );
}
/** La situación en una frase, con su color y su icono. Vacía si no hay nada que decir. */
export function situaDe(t: Vista): { k: string; i: Icono; t: string } | null {
  if (t.rechazados) return { k: 'rojo', i: 'alerta', t: 'Hay cambios que no se han podido enviar' };
  const m = Object.values(t.respuestas).find((x) => x.motivo), mal = t.bloques.filter((b) => esMala(b, t.respuestas[b.id]));
  if (estaFuera(t)) return { k: 'rojo', i: 'calor', t: `Medida fuera de límite${m?.motivo ? `: ${m.motivo}` : ''}` };
  if (mal.length) return { k: 'rojo', i: 'alerta', t: `Anotado como mal: ${mal.map((b) => `${b.texto}${t.respuestas[b.id]!.donde ? ` (${t.respuestas[b.id]!.donde})` : ''}`).join(', ')}` };
  if (t.porEnviar) return { k: 'azul', i: 'nube', t: 'Guardado en este aparato. Se enviará solo' };
  if (t.estado === 'material') return { k: 'gris', i: 'caja', t: t.motivo ? `Falta material: ${t.motivo}` : 'Falta material' };
  if (t.presupuesto === 'aprobar') return { k: 'viola', i: 'sello', t: 'El presupuesto está listo y falta aprobarlo' };
  if (t.motivo) return { k: 'gris', i: 'nota', t: t.motivo };
  return null;
}

/* ---------- Ir a una lista ya filtrada ---------- */
/** Lo que recuerda cada lista: la celda pulsada en el total, lo escrito, los filtros y la vista van en `useRecuerdo('lista-<clave>')`. */
export interface EnLista { celdas: string[]; q: string; f: Filtros }
export const LISTA: EnLista = { celdas: [], q: '', f: {} };
let pedido: string | null = null;
/** Lo que se ha tocado en otra pantalla para esta. Se usa una vez. */
export const tomaPedido = () => { const x = pedido; pedido = null; return x; };
/** Abre una pantalla ya filtrada: `lleva('incidencias', { celdas: ['material'] })`. */
export function lleva(pantalla: string, x: Partial<EnLista> = {}) {
  pedido = x.celdas?.[0] ?? null;
  recuerda(`lista-${pantalla}`, { ...LISTA, ...x });
  recuerda(`vista-${pantalla}`, 'lista');
  ve(pantalla);
}

/* ---------- Lo que pide atención ---------- */
/** El número y la lista que abre salen del mismo sitio. «Por aprobar» es solo de quien ve importes. */
export const RAZON = {
  extra: { t: 'Actuaciones extraordinarias', i: 'rayo', c: 'rojo', en: 'vegetacion', si: (t: Vista) => t.abierto && t.labor === 'extra' },
  tarde: { t: 'Quedó sin hacer', i: 'hora', c: 'rojo', en: null, si: (t: Vista, hoy: Dia) => enDia(t, hoy, hoy) === 'tarde' },
  fuera: { t: 'Fuera de límite', i: 'calor', c: 'rojo', en: null, si: (t: Vista) => estaFuera(t) },
  avisos: { t: 'Avisos sin resolver', i: 'campana', c: 'ambar', en: 'vegetacion', si: (t: Vista) => t.abierto && seccionDe(t) === 'avisos' },
  aprobar: { t: 'Por aprobar', i: 'sello', c: 'viola', en: 'incidencias', si: (t: Vista) => t.presupuesto === 'aprobar' },
  material: { t: 'Sin material', i: 'caja', c: 'ambar', en: 'incidencias', si: (t: Vista, hoy: Dia) => t.modulo === 'incidencias' && t.abierto && t.estado === 'material' && !vaTarde(t, hoy) && t.presupuesto !== 'aprobar' },
  nadie: { t: 'Sin técnico', i: 'persona', c: 'ambar', en: 'incidencias', si: (t: Vista) => t.modulo === 'incidencias' && t.abierto && !Object.keys(t.tecnicos).length },
} satisfies Record<string, { t: string; i: Icono; c: string; en: Modulo | null; si: (t: Vista, hoy: Dia) => boolean }>;
export type Razon = keyof typeof RAZON;
export interface Atencion { /** `n`: cuántos son; «Por aprobar» se cuenta con sus importes, que están enteros aunque el trabajo ya no esté entre los cargados */ R: { k: Razon; l: Vista[]; n: number }[]; /** Zonas sobre el límite y zonas que tocan ya */ sobre: number; toca: number; /** Trabajos distintos, más las zonas */ n: number }
let memo: { claves: unknown[]; v: Atencion } | null = null;
function atencion(s: Estado, apr: string[] | null): Atencion {
  const T = trabajos(s), Z = zonas(s), mods = ficha(s)?.modulos ?? [], dinero = puedo('importes', s), claves = [T, Z, s.hoy, s.cfgVeg, mods, dinero, apr];
  if (memo?.claves.every((x, i) => x === claves[i])) return memo.v;
  const nivel = (k: 'limite' | 'toca') => (mods.includes('vegetacion') ? (Z ?? []).filter((z) => z.clase !== 'senal' && situa(z, s.hoy, s.cfgVeg).nivel === k).length : 0);
  const R = (Object.keys(RAZON) as Razon[]).map((k) => ({ k, l: T.filter((t) => RAZON[k].si(t, s.hoy)) })).map((x) => ({ ...x, n: (x.k === 'aprobar' && apr ? apr : x.l).length })).filter(({ k, n }) => n && (!RAZON[k].en || mods.includes(RAZON[k].en)) && (k !== 'aprobar' || dinero)), sobre = nivel('limite'), toca = nivel('toca');
  memo = { claves, v: { R, sobre, toca, n: new Set(R.flatMap((x) => (x.k === 'aprobar' && apr ? apr : x.l.map((t) => t.id)))).size + sobre + toca } };
  return memo.v;
}
/** Los importes en marcha, de quien los ve. `null` mientras se leen. */
function useVivos(): Importe[] | null {
  const s = useEstado(), si = !!ficha(s)?.modulos.includes('incidencias') && puedo('importes', s);
  return useLista<Importe>(si ? `impv-${s.ap}` : null, `aeropuertos/${s.ap}/importes`, where('vivo', '==', true)).d;
}
/** Los presupuestos por aprobar, de quien ve importes: los mismos en el Resumen, en Incidencias y en su lista. `null` mientras se leen. */
export function usePorAprobar(): string[] | null { const im = useVivos(); return useMemo(() => im && im.filter((i) => i.presupuesto && pasoDe(i) === 'aprobar').map((i) => i.id), [im]); }
/** Lo que pide atención, con los presupuestos por aprobar contados como en su lista. `aprobar`, si ya se sabe cuántos son. */
export function useAtencion(): Atencion & { aprobar: boolean } {
  const s = useEstado(), apr = usePorAprobar();
  return { ...atencion(s, apr), aprobar: !!apr };
}
/** Meses ya pasados sin certificar. Mira todo lo que queda por cobrar, no solo el mes anterior: lo olvidado no se cobra. */
export function useSinEmitir(): string[] | null {
  const s = useEstado(), ap = s.ap, m = ficha(s), si = !!m?.modulos.includes('incidencias') && puede(m, 'importes'), R = `aeropuertos/${ap}`, act = mesDe(s.hoy), certs = useLista<Certificacion>(si ? `certs-${ap}` : null, `${R}/certificaciones`).d, ts = useLista<Trabajo>(si ? `cobrar-${ap}` : null, `${R}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)).d, im = useVivos();
  if (!certs || !ts || !im) return null;
  const em = new Set(certs.filter((c) => c.estado === 'emitida').map((c) => c.id)), por = new Map(im.map((i) => [i.id, i]));
  return [...new Set([mesMas(act, -1), ...certs.map((c) => c.id), ...ts.map((t) => mesDeCobro(t, por.get(t.id), em) ?? act)])].filter((x) => x < act && !em.has(x)).sort();
}
/** Adónde lleva cada razón: la lista filtrada si la hay; si no, una ventana con lo que es. */
export const listaDe = (k: Razon): (() => void) | null => {
  if (k === 'aprobar') return () => lleva('presupuestos', { celdas: ['aprobar'] });
  if (k === 'material') return () => lleva('incidencias', { celdas: ['material'] });
  if (k === 'nadie') return () => lleva('incidencias', { f: { tecnico: '-' } });
  return k === 'avisos' ? () => lleva('avisos', { celdas: ['avisos'] }) : null;
};
/** Lo de una razón, en ventana. «Quedó sin hacer» va por mantenimiento: una fila por clase, no una por día. */
export function HojaRazon({ k, cierra }: { k: Razon; cierra: () => void }) {
  const s = useEstado(), l = trabajos(s).filter((t) => RAZON[k].si(t, s.hoy)), [g, pon] = useState<string | null>(null), G = agrupa(l), x = G.find((y) => y.k === g);
  return <Hoja t={x?.t ?? RAZON[k].t} sub={`${(x?.l ?? l).length} en ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`} cierra={cierra} {...(x && { pie: <button type="button" className="b2" onClick={() => pon(null)}><Ic n="izq" />Ver todos</button> })}><div className="filas">{x ? x.l.map((t) => <Fila key={t.id} t={t} fecha />) : k === 'tarde' ? G.map((y) => <FilaGrupo key={y.k} g={y} haz={(z) => pon(z.k)} />) : l.map((t) => <Fila key={t.id} t={t} conDia={!t.sinFecha} />)}</div></Hoja>;
}
/** El orden de siempre: lo último que se ha abierto, primero. */
export const masNuevo = (a: Trabajo, b: Trabajo) => aperturaDe(b).localeCompare(aperturaDe(a)) || (b.numero ?? '').localeCompare(a.numero ?? '');

/** Qué no se ha podido cargar, por su nombre, y de qué módulo depende. */
const FALTA: Record<string, [string, Modulo?]> = { incidencias: ['No se han podido cargar las incidencias', 'incidencias'], preventivos: ['No se han podido cargar los preventivos', 'preventivos'], desbroce: ['No se han podido cargar las zonas de desbroce', 'vegetacion'], revisiones: ['No se han podido cargar las revisiones', 'vegetacion'], avisos: ['No se han podido cargar los avisos', 'vegetacion'], planificacion: ['No se ha podido cargar la planificación'] };
/** Un aeropuerto que no se ha leído nunca en este aparato: se dice, con Reintentar y sin una sola cifra. Si el título nombra una lista («No se han…»), también que puede haber algo en ella. Debajo, lo creado aquí, que es lo único que se sabe. `fila`: cómo sale cada uno. */
export function NoLeido({ t = 'No se han podido cargar los trabajos', mod, fila }: { t?: string; mod?: Modulo | undefined; fila: (t: Vista) => ReactNode }) {
  const s = useEstado(), l = deAqui(s, mod);
  return <><Fallida t={t}>{s.enLinea ? 'Vuelve a intentarlo.' : 'La primera vez hace falta conexión.'}{/^No se han/.test(t) && ' Puede que haya, aunque no se vean.'}</Fallida>{l.length > 0 && <section aria-label="Creado en este aparato"><h2 className="tit">Creado en este aparato</h2><div className="filas">{l.map(fila)}</div></section>}</>;
}
/** Lo que se enseña hasta tener todos los trabajos: el esqueleto (con la mitad, las cuentas saldrían mal) o, si no se han leído nunca, el aviso con Reintentar. Con datos, `null`. */
export function sinCarga(s: Estado, x = FALTA[ruta()[0] ?? '']): ReactNode {
  if (s.carga === 'cargando') return <Hueco altos={[192, 64, 68, 58, 194, 194]} />;
  return sinLeer(s, x?.[1]) ? <NoLeido t={x?.[0]} mod={x?.[1]} fila={(t) => <Actuacion key={t.id} t={t} />} /> : null;
}

/* ---------- La lista desde la que se abre una ficha ---------- */
let orden: string[] = [];
const oyenO = new Set<() => void>();
const ponOrden = (l: string[]) => { orden = l; for (const f of oyenO) f(); };
/** La lista que se está viendo. En la ficha, «‹ ›» van a la anterior y a la siguiente de aquí. Al salir de la pantalla se olvida: toda pantalla con lista llama a esto. Con `null`, la dice otra: el calendario que lleva dentro. */
export function usaOrden(l: string[] | null) {
  const mia = useRef(l);
  useEffect(() => { mia.current = l; if (l) ponOrden(l); }, [l && l.join()]);
  useEffect(() => () => { if (orden === mia.current) ponOrden([]); }, []);
}
export const useOrden = () => useSyncExternalStore((f) => { oyenO.add(f); return () => oyenO.delete(f); }, () => orden);
