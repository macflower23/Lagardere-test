// Qué trabajos hay que crear, cambiar o quitar para que una serie diga lo mismo que su regla.
// No lee ni escribe nada: así se puede probar sola.
import { lunesDe, mesDe, sumaDias, ultimoDia, type Dia } from '../comun/fechas.ts';
import type { Tipo } from '../comun/fichas.ts';
import { comentariosDe, fotosDe, gastosDe } from '../comun/operaciones.ts';
import { ubicacion, veces, type Festivos, type Serie, type Vez } from '../comun/series.ts';
import type { Autoria, Trabajo } from '../comun/tipos.ts';

export const idDe = (serie: string, base: Dia) => `${serie}_${base}`;
/** Nadie ha hecho nada en él todavía: se puede volver a planificar. */
export const intacto = (t: Trabajo) => t.abierto && t.estado === 'previsto' && !t.sinFoto && !Object.keys(t.respuestas).length && !fotosDe(t).length && !comentariosDe(t).length && !gastosDe(t).length;

/** Lo que un tipo, solo o dentro de una serie, pone en el trabajo de un día. */
export function relleno(tipo: Tipo, base: Dia, s?: Pick<Serie, 'titulo' | 'lugar' | 'hora' | 'tecnicos'>): Partial<Trabajo> {
  // Sin duración no se escribe nada: los trabajos de antes no llevan este campo.
  const hasta = tipo.dura === 'mes' ? ultimoDia(mesDe(base)) : tipo.dura === 'semana' ? sumaDias(lunesDe(base), 6) : undefined;
  return {
    ...(hasta && { hasta }),
    ...(s && { titulo: s.titulo || tipo.nombre, hora: s.hora, tecnicos: s.tecnicos }),
    descripcion: tipo.descripcion, importante: tipo.importante, herramienta: tipo.herramienta, categoria: tipo.nombre, bloques: tipo.bloques, color: tipo.color, fotoOpcional: tipo.fotoOpcional, tipoVersion: tipo.version,
    lugar: tipo.ciclo ? ubicacion(tipo.ciclo, base) : s?.lugar || tipo.lugar,
  };
}
export const igual = (a: unknown, b: unknown): boolean => {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a === b;
  const k = Object.keys(a).sort();
  return k.join() === Object.keys(b).sort().join() && k.every((x) => igual((a as never)[x], (b as never)[x]));
};
/** Pone al día un trabajo intacto. Lo que alguien cambió a mano en ese día se respeta. */
export function repasa(t: Trabajo, viejo: Partial<Trabajo>, nuevo: Partial<Trabajo>, f: Autoria): Trabajo | null {
  const c: Partial<Trabajo> = {};
  for (const k of new Set([...Object.keys(nuevo), ...('hasta' in viejo && !('hasta' in nuevo) ? ['hasta'] : [])]) as Set<keyof Trabajo>) {
    if (igual(t[k], nuevo[k])) continue;
    if (k === 'bloques' || k === 'tipoVersion' || igual(t[k] ?? '', viejo[k] ?? '') || igual(t[k], viejo[k])) Object.assign(c, { [k]: k === 'hasta' ? (nuevo.hasta ?? '') : nuevo[k] });
  }
  // Solo la versión del tipo no es un cambio que nadie note.
  if (!Object.keys(c).length) return null;
  return { ...t, ...c, cambiado: f, version: t.version + 1 };
}

export interface Plan { crear: Trabajo[]; cambiar: Trabajo[]; quitar: Trabajo[]; borrar: string[] }
export interface Entrada {
  serie: Serie; tipo: Tipo; festivos: Festivos; hoy: Dia; desde: Dia; hasta: Dia; f: Autoria;
  /** Trabajos de ese tipo desde ese día, de esta serie o no */
  hay: Trabajo[];
  antes?: { serie: Serie; tipo: Tipo };
}
export function planifica({ serie, tipo, festivos, hoy, desde, hasta, f, hay, antes }: Entrada): Plan {
  const p: Plan = { crear: [], cambiar: [], quitar: [], borrar: [] }, por = new Map(hay.map((t) => [t.id, t]));
  // Las fechas salen siempre desde el principio de la serie, para no perder el paso en las quincenas y los trimestres.
  const V: Vez[] = serie.activa ? veces(serie.regla, serie.desde, hasta, festivos).filter((v) => v.base >= desde) : [], quiere = new Map(V.map((v) => [idDe(serie.id, v.base), v]));
  const ajenos = new Set(hay.filter((t) => t.serie !== serie.id && !t.baja).map((t) => t.previsto)), viejos = antes ?? { serie, tipo };
  for (const [id, v] of quiere) {
    const t = por.get(id), nuevo = relleno(tipo, v.base, serie);
    if (!t) {
      // Ya hay uno igual ese día, puesto a mano o por otra serie.
      if (ajenos.has(v.dia)) continue;
      p.crear.push({
        zona: '', aviso: '', maximo: false, menor: false, pedido: '', estado: 'previsto', motivo: '', abierto: true, respuestas: {}, fotos: {}, sinFoto: '', comentarios: {}, horaInicio: '', horaFin: '', informe: '', materiales: {}, porCobrar: false,
        ...nuevo, id, modulo: tipo.modulo, tipo: tipo.id, serie: serie.id, base: v.base, plan: v.dia, previsto: v.dia, creado: f, cambiado: f, version: 1,
      } as Trabajo);
      continue;
    }
    // Si la quitó una persona, sigue quitada.
    if (t.baja && !t.baja.serie) continue;
    if (!t.baja && !intacto(t)) continue;
    const { baja, ...vivo } = t, movido = t.previsto !== t.plan;
    const r = repasa({ ...vivo, abierto: true }, relleno(viejos.tipo, v.base, viejos.serie), nuevo, f), cambiaDia = !movido && t.previsto !== v.dia;
    if (r || cambiaDia || baja) p.cambiar.push({ ...(r ?? { ...vivo, abierto: true, cambiado: f, version: t.version + 1 }), ...(cambiaDia && { previsto: v.dia }), plan: v.dia });
  }
  for (const t of hay) {
    if (t.serie !== serie.id || t.baja || (t.base ?? t.previsto) < desde || quiere.has(t.id) || !intacto(t)) continue;
    // Lo lejano no lo ha visto nadie y se borra. Lo cercano puede estar en un móvil sin cobertura: se da de baja y se puede recuperar.
    if (t.previsto > sumaDias(hoy, 7)) p.borrar.push(t.id);
    else p.quitar.push({ ...t, abierto: false, baja: { ...f, motivo: serie.activa ? 'Cambio de la serie' : 'Serie quitada', serie: true }, cambiado: f, version: t.version + 1 });
  }
  return p;
}
