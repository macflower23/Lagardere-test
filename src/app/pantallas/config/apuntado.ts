// Lo que alguien apuntó y no ha llegado a la ficha: cómo se lee y cómo se pasa a un mensaje, para que no se pierda.
import { diaDe, enCorto, horaDe } from '../../../comun/fechas.ts';
import { numero } from '../../../comun/dinero.ts';
import { casillas, type Columna, type Respuesta } from '../../../comun/fichas.ts';
import { aplica, EDITABLES, enRespuesta, enTexto, ESTADO, NOMBRE_CAMPO, NOMBRE_PARTE, type Operacion, type Quien } from '../../../comun/operaciones.ts';
import type { Trabajo } from '../../../comun/tipos.ts';

/** Lo que se ha escrito en una casilla de una tabla, con el nombre de la opción y su unidad. */
export const enCasilla = (c: Columna | undefined, v: unknown) => { const x = c?.nombres?.[c.opciones?.indexOf(String(v)) ?? -1] ?? enTexto('', v); return x && c?.unidad && typeof v === 'number' ? `${x} ${c.unidad}` : x; };
export const enMetros = (p: { m2: number; total: number } | undefined) => (p?.m2 ? `${numero(p.m2)} m², el ${p.total ? Math.round((p.m2 / p.total) * 100) : 0} %` : 'Nada');
const PARTE: Record<keyof typeof NOMBRE_PARTE, string> = { ...NOMBRE_PARTE, informe: 'Nota' };

/** Qué dice un envío, cosa por cosa: [«Nota», «Falta cambiar el cuadro»]. Una foto no tiene texto: se enseña aparte. */
export function apuntado(t: Trabajo | null, op: Operacion): [que: string, valor: string][] {
  switch (op.tipo) {
    case 'crear': return EDITABLES.flatMap((k): [string, string][] => { const v = op.datos[k], x = v === false || (k === 'tecnicos' && !Object.keys(v ?? {}).length) ? '' : enTexto(k, v); return x ? [[NOMBRE_CAMPO[k], x]] : []; });
    case 'editar': return EDITABLES.filter((k) => k in op.datos.cambios).map((k) => [NOMBRE_CAMPO[k], enTexto(k, op.datos.cambios[k]) || 'Vacío']);
    case 'parte': return (Object.keys(PARTE) as (keyof typeof PARTE)[]).filter((k) => k in op.datos.cambios).map((k) => [PARTE[k], op.datos.cambios[k] || 'Vacío']);
    case 'estado': return [['Estado', ESTADO[op.datos.estado] + (op.datos.motivo ? `: ${op.datos.motivo}` : '')]];
    case 'completar': return [['Completado', enCorto(op.datos.dia ?? diaDe(op.momento))]];
    case 'reabrir': return [['Reabrirlo', op.datos.motivo]];
    case 'resuelto': return [['Fecha de resolución', enCorto(op.datos.dia)]];
    case 'comentar': return [['Mensaje', op.datos.texto]];
    case 'borrarComentario': return [['Borrar un mensaje', t?.comentarios[op.datos.comentario]?.texto ?? 'Uno de la conversación']];
    case 'foto': return [['Foto', '']];
    case 'quitarFoto': return [['Quitar una foto', 'La que se quitó en este aparato']];
    case 'sinFoto': return [['Sin foto', op.datos.motivo]];
    case 'responder': {
      const { bloque, antes: _, valor, ...d } = op.datos, b = t?.bloques.find((x) => x.id === bloque), r = { ...d, valor: valor ?? '' } as Respuesta;
      return [[b?.texto || 'Respuesta', (b ? enRespuesta(b, r) : r.na ? 'N/A' : [enTexto('', valor), d.donde, d.motivo && `Motivo: ${d.motivo}`].filter(Boolean).join('. ')) || 'Sin contestar']];
    }
    case 'tabla': {
      const b = t?.bloques.find((x) => x.id === op.datos.bloque), K = new Map((b ? casillas(b) : []).map((x) => [x.k, x]));
      return Object.entries(op.datos.cambios).map(([k, c]) => { const x = K.get(k); return [x ? `${x.f.a}, ${x.c.texto.toLowerCase()}` : 'Casilla', enCasilla(x?.c, c.valor) || 'Vacía']; });
    }
    case 'gastar': { const { cantidad, nombre, lugar } = op.datos; return [cantidad === null ? ['Quitar material', nombre] : ['Material', `${numero(cantidad)} × ${nombre}${lugar ? `, ${lugar}` : ''}`]]; }
    case 'pintar': return [['Lo desbrozado', enMetros(op.datos)]];
    case 'baja': return [['Dar de baja', op.datos.motivo]];
    case 'recuperar': return [['Recuperarlo', 'Quitarle la baja']];
  }
}
const MAX = 2000;
/** Lo mismo en texto, para la conversación o para copiarlo. Un mensaje admite 2000 letras: si no cabe, son varios. */
export function enMensajes(t: Trabajo | null, ops: Operacion[]): string[] {
  const l = ops.flatMap((op) => apuntado(t, op)).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), en = ops[0]?.momento;
  if (!l.length || !en) return [];
  const r = [`Lo que apunté el ${enCorto(diaDe(en))} a las ${horaDe(en)}:`];
  for (let x of l) {
    if (r.at(-1)!.length + 1 + x.length <= MAX) { r[r.length - 1] += `\n${x}`; continue; }
    for (; x; x = x.slice(MAX)) r.push(x.slice(0, MAX));
  }
  return r;
}
/** Cuántos de estos envíos, uno detrás de otro, admitiría ahora el trabajo. `t`, como está en el servidor: con lo rechazado aplicado encima, lo que ya entra parecería hecho. Es la misma comprobación que hace él. */
export function caben(t: Trabajo, ops: Operacion[], q: Quien): number {
  let n = 0;
  ops.reduce((a, op) => { try { const r = aplica(a, op, q, op.momento).trabajo; n++; return r; } catch { return a; } }, t);
  return n;
}
/** Contestaciones que no cambian por insistir: hace falta que alguien reabra, recupere o dé permiso. */
export const seguira = (m = '') => /^(Este trabajo |Ya lo completó |Está en la certificación |No tienes permiso)/.test(m);
