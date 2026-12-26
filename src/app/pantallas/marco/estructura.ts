// Qué hay en cada aeropuerto y quién lo ve. El menú, las pestañas, Configuración y las direcciones salen de aquí.
import { AVISABLES } from '../../../comun/operaciones.ts';
import type { Miembro } from '../../../comun/permisos.ts';
import type { Icono } from '../../iconos.tsx';
import { di, ficha, lee, manda, ponAp, puedo, useEstado, type Estado } from '../../nucleo.ts';
import { abre, CAMPO, gastaPaso, ruta, sale, type PesFicha, ve } from '../../ruta.ts';

export interface Sub { /** La dirección: `#/<k>` */ k: string; t: string; i: Icono }
export interface Zona { k: string; t: string; i: Icono; /** Sus pestañas. Con una sola, no se enseñan */ subs: Sub[]; /** En el móvil va dentro de «Más» */ en?: 'mas' }
export interface GrupoC { t: string; l: Sub[] }

/** Ibiza y los que trabajan en el campo: allí manda la planificación del día. */
export const deCampo = (m: Miembro | null) => !!m?.modulos.some((x) => x === 'vegetacion' || x === 'limpieza');
/** Un técnico sin `planificar` no entra en la oficina: consulta desde «Más». */
export const soloConsulta = (s: Estado) => !puedo('planificar', s) && ficha(s)?.perfil === 'tecnico';

export function estructura(s: Estado): Zona[] {
  const m = ficha(s), M = m?.modulos ?? [], campo = deCampo(m), inc = M.includes('incidencias'), prev = M.includes('preventivos'), veg = M.includes('vegetacion'), plan = puedo('planificar', s), dinero = inc && puedo('importes', s);
  if (!m) return [];
  const si = (x: unknown, ...l: Sub[]) => (x ? l : []), z = (k: string, t: string, i: Icono, subs: Sub[], en?: 'mas'): Zona => ({ k, t, i, subs, ...(en && { en }) });
  const informes = z('informes', 'Informes', 'doc', [...si(campo, { k: 'partes', t: 'Partes', i: 'sello' }), { k: 'historico', t: 'Histórico', i: 'hora' }, { k: 'documentos', t: 'Documentos', i: 'clip' }], 'mas');
  const analisis = z('analisis', 'Análisis', 'barras', [{ k: 'estadisticas', t: 'Análisis', i: 'barras' }], 'mas');
  return [
    ...(campo ? [z('planificacion', 'Planificación', 'plan', [{ k: 'planificacion', t: 'Planificación', i: 'plan' }])] : []),
    z('resumen', 'Resumen', 'grafico', [{ k: 'inicio', t: 'Resumen', i: 'grafico' }], campo ? 'mas' : undefined),
    z('actuaciones', 'Actuaciones', 'alerta', [...si(inc, { k: 'incidencias', t: 'Incidencias', i: 'alerta' }), ...si(dinero, { k: 'presupuestos', t: 'Presupuestos', i: 'euro' }), ...si(prev, { k: 'preventivos', t: 'Preventivos', i: 'escudo' }), ...si(veg, { k: 'desbroce', t: 'Desbroce', i: 'verde' }, { k: 'revisiones', t: 'Revisiones', i: 'regla' }), ...si(veg, { k: 'avisos', t: 'Avisos', i: 'campana' })]),
    z('plano', 'Plano', 'mapa', si(veg, { k: 'mapa', t: 'Plano', i: 'mapa' })),
    z('mantenimientos', 'Mantenimientos', 'repite', si(plan && M.some((x) => x !== 'incidencias'), { k: 'mantenimientos', t: 'Mantenimientos', i: 'repite' }), 'mas'),
    z('facturas', 'Facturas', 'albaran', [...si(dinero, { k: 'certificacion', t: 'Certificación', i: 'sello' }), ...si(dinero || (inc && plan), { k: 'albaranes', t: 'Albaranes', i: 'albaran' }), ...si(dinero, { k: 'precios', t: 'Precios', i: 'euro' })]),
    analisis, informes,
  ].filter((x) => x.subs.length);
}
/** Las secciones de Configuración. «Vista de técnico» no es una sección: lleva a `hoy`. */
export function configuracion(s: Estado): GrupoC[] {
  const m = ficha(s), M = m?.modulos ?? [], plan = puedo('planificar', s), dinero = M.includes('incidencias') && puedo('importes', s);
  return [
    { t: 'Tu cuenta', l: [{ k: 'cuenta', t: 'Cuenta', i: 'persona' }, { k: 'envios', t: 'Envíos', i: 'env' }, { k: 'mis-avisos', t: 'Notificaciones', i: 'campana' }, { k: 'aspecto', t: 'Aspecto', i: 'sol' }, { k: 'hoy', t: 'Vista de técnico', i: 'movil' }] },
    ...(plan && M.some((x) => x !== 'incidencias') ? [{ t: 'Mantenimientos', l: [{ k: 'fichas', t: 'Fichas', i: 'doc' }, { k: 'series', t: 'Series', i: 'repite' }, { k: 'limites', t: 'Límites', i: 'calor' }, { k: 'festivos', t: 'Festivos', i: 'plan' }] satisfies Sub[] }] : []),
    ...(dinero ? [{ t: 'Contrato', l: [{ k: 'contrato', t: 'Contrato', i: 'albaran' }] satisfies Sub[] }] : []),
    ...(puedo('personas', s) ? [{ t: 'Administración', l: [{ k: 'personas', t: 'Personas', i: 'personas' }, ...(manda(s) ? [{ k: 'copias', t: 'Copias', i: 'nube' }] satisfies Sub[] : []), { k: 'uso', t: 'Uso gratuito', i: 'grafico' }] satisfies Sub[] }] : []),
  ];
}
/** De qué zona es cada dirección, aunque aquí no exista: al cambiar de aeropuerto se sigue en la misma. */
const DE: Record<string, string> = { inicio: 'resumen', resumen: 'resumen', planificacion: 'planificacion', calendario: 'planificacion', incidencias: 'actuaciones', presupuestos: 'actuaciones', preventivos: 'actuaciones', desbroce: 'actuaciones', revisiones: 'actuaciones', avisos: 'actuaciones', actuaciones: 'actuaciones', mapa: 'plano', mantenimientos: 'mantenimientos', tipos: 'mantenimientos', certificacion: 'facturas', albaranes: 'facturas', precios: 'facturas', facturas: 'facturas', estadisticas: 'analisis', analisis: 'analisis', historico: 'informes', documentos: 'informes', partes: 'informes', informes: 'informes' };
const OTRO: Record<string, string> = { ajustes: 'cuenta', configuracion: 'cuenta' };
/** `trabajos` es de antes: lleva a la lista principal de cada aeropuerto. */
const TRABAJOS = ['incidencias', 'avisos', 'planificacion'];
export interface Sitio { zona: Zona | null; /** Clave de la pestaña o de la sección de Configuración */ k: string; conf: boolean; /** Vigo: `planificacion` y `calendario` son la vista Calendario de Actuaciones */ calendario: boolean }
/** Qué se enseña para una dirección. Una desconocida, la primera pantalla de esa persona. */
export function sitioDe(s: Estado, r0: string): Sitio | null {
  const Z = estructura(s), k = r0 === 'trabajos' ? (TRABAJOS.find((x) => Z.some((z) => z.subs.some((y) => y.k === x))) ?? r0) : r0, zona = Z.find((z) => z.subs.some((x) => x.k === k));
  if (!Z.length) return null;
  if (zona) return { zona, k, conf: false, calendario: false };
  const c = OTRO[k] ?? k, act = Z.find((z) => z.k === 'actuaciones'), conC = act?.subs.find((x) => x.k === 'incidencias' || x.k === 'preventivos');
  if (c !== 'hoy' && configuracion(s).some((g) => g.l.some((x) => x.k === c))) return { zona: null, k: c, conf: true, calendario: false };
  if (DE[k] === 'planificacion' && conC && !Z.some((z) => z.k === 'planificacion')) return { zona: act!, k: conC.k, conf: false, calendario: true };
  const z = Z.find((x) => x.k === DE[k]) ?? Z[0]!;
  return { zona: z, k: z.subs[0]!.k, conf: false, calendario: false };
}
/** La primera pantalla de la oficina en este aeropuerto. */
export const primera = (s: Estado) => estructura(s)[0]?.subs[0]?.k ?? 'inicio';
/* ---------- Cambiar de aeropuerto ---------- */
/** Dónde se quedó cada uno, sin contar Configuración. `salto`: adónde se fue a parar por no existir allí la pantalla que se veía; si nadie se ha movido de ahí, al volver se deshace. */
const quedo = new Map<string, { zona: string; k: string }>();
let salto: { ap: string; k: string; de: string } | null = null;
/** Un aviso, un envío o un enlace pueden ser de un aeropuerto que ya no se tiene: se dice y se sigue donde se está. */
export function entraEn(ap: string): boolean {
  const s = lee();
  if (s.yo?.aeropuertos.includes(ap)) return true;
  di(`Ya no entras en ${s.aeropuertos[ap]?.nombre ?? ap}`, 'alerta');
  return false;
}
/** Va al otro aeropuerto: a la misma pantalla si allí existe; si no, a donde se quedó o a su primera pantalla. */
export function cambiaAp(ap: string) { if (ap !== lee().ap && entraEn(ap)) sale(() => gastaPaso(() => pasaA(ap))); }
function pasaA(ap: string) {
  const s = lee(), n = { ...s, ap }, r = ruta()[0] ?? '', x = CAMPO.includes(r) ? null : sitioDe(s, r), y = x && sitioDe(n, x.k);
  // Lo que se esté escribiendo en una ficha se guarda antes, en su aeropuerto.
  document.dispatchEvent(new Event('se-cambia'));
  if (x && y) {
    const zona = x.zona?.k ?? 'conf', antes = quedo.get(ap), vuelve = salto?.ap === s.ap && salto.k === x.k;
    const k = vuelve ? salto!.de : y.k === x.k && !y.calendario ? x.k : x.conf ? 'cuenta' : antes?.zona === zona ? antes.k : y.zona?.k === zona ? y.k : (antes?.k ?? primera(n));
    if (!x.conf) quedo.set(s.ap, { zona, k: x.k });
    salto = k === x.k ? null : { ap, k, de: x.k };
    ponAp(ap);
    return ve(k);
  }
  ponAp(ap);
}
/** La pantalla de un enlace que aquí no existe. Si lo que abre es de otro aeropuerto, allí se vuelve a ella. */
let enlace: { k: string; id: string } | null = null;
export const apuntaEnlace = (k: string, id: string) => { enlace = id ? { k, id } : null; };
/** Abre algo de un aeropuerto, esté o no elegido: un trabajo, `z:` una zona o `m:` un mantenimiento. */
export function abreEn(ap: string, id: string, en: PesFicha | null = null) { if (entraEn(ap)) { if (ap === lee().ap) abreAqui(ap, id, en); else sale(() => abreAqui(ap, id, en)); } }
function abreAqui(ap: string, id: string, en: PesFicha | null) {
  // El técnico sigue en su pantalla: si ya está abierto encima, basta con cambiar de aeropuerto. Otro paso haría falta cerrarlo dos veces.
  const x = enlace, ya = !en && CAMPO.includes(ruta()[0] ?? '') && ruta()[1] === id;
  cambiaAp(ap);
  if (ya) return;
  if (x?.id === id && sitioDe(lee(), x.k)?.k === x.k) ve(x.k);
  enlace = null;
  if (id.startsWith('m:')) ve('mantenimientos', id); else abre(id, en);
}
/** ¿Puede avisar de algo sin planificar? El técnico, sí. */
export const puedeAvisar = (s: Estado) => puedo('trabajar', s) && (puedo('planificar', s) || !!ficha(s)?.modulos.some((x) => AVISABLES.includes(x)));
export const useEstructura = () => estructura(useEstado());
