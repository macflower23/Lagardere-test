// Cambiar el estado de un trabajo desde cualquier sitio: menú de la tarjeta, flechas del Kanban y ficha. Una sola regla para todos.
import { useState, type ReactNode } from 'react';
import { esSuyo, falta, type EstadoAMano } from '../../comun/operaciones.ts';
import type { Dia } from '../../comun/fechas.ts';
import { corto, llevaTabla, TIPO_PARTE } from '../../comun/plan.ts';
import type { Estado as EstadoT, Trabajo } from '../../comun/tipos.ts';
import { conRed, deshaz, di, lee, opera, puedo, trabajo, useEstado, type Vista } from '../nucleo.ts';
import type { Icono } from '../iconos.tsx';
import { Menu, Pregunta, type OpcionM } from '../piezas.tsx';
import { abre } from '../ruta.ts';
import { leeBorrador, ponBorrador } from './ficha/borrador.ts';

export const ESTADOS: readonly (readonly [EstadoT, string, string])[] = [['previsto', 'Pendiente', 'ambar'], ['curso', 'En curso', 'azul'], ['material', 'Sin material', 'gris'], ['completado', 'Completado', 'verde'], ['noaplica', 'No aplica', 'gris']];
export const NOMBRE_E = Object.fromEntries(ESTADOS.map(([k, n]) => [k, n])) as Record<EstadoT, string>;
/** Lo que se acaba de guardar. Sin conexión se dice que saldrá solo, con la nube: un visto diría que ya ha llegado. */
export const diHecho = (texto: string, icono: Icono = 'ok', accion?: Parameters<typeof di>[2]) => (conRed() ? di(texto, icono, accion) : di(`${texto}. Se enviará solo`, 'nube', accion));
/** «0242 completada» o «P-108 completado». En Ibiza el número no sale en las filas: «Papeleras: hecho». */
export const hechoDe = (t: Vista) => t.modulo === 'vegetacion' || t.modulo === 'limpieza' ? `${corto(t)}: hecho` : `${t.numero ?? t.titulo} ${t.modulo === 'incidencias' ? 'completada' : 'completado'}`;
/** Lo que falta para completarlo, con las palabras del botón del pie: «la foto», «marcar lo hecho», «4 respuestas» o «1 puesto». Una tabla se cuenta por filas, como arriba: 41 puestos, no 80 casillas. */
export function queFalta(t: Trabajo): { n: number; t: string } | null {
  const f = falta(t);
  if (f?.que !== 'responder') return f && { n: 1, t: f.que === 'pintar' ? 'marcar lo hecho' : f.bloque?.texto ? `la foto «${f.bloque.texto}»` : 'la foto' };
  const T = f.bloque.clase === 'tabla' ? llevaTabla(t) : null, n = T ? T.de - T.n : f.n, que = T?.que ?? 'respuestas';
  return { n, t: `${n} ${n === 1 ? que.slice(0, -1) : que}` };
}
/** El parte de trabajos de un día que ya pasó son las fotos de ese día: se apunta en él, no en hoy. */
export const diaParte = (t: Vista): Dia | undefined => (t.tipo === TIPO_PARTE && !t.sinFecha && t.previsto < lee().hoy ? t.previsto : undefined);
/** Completar con un toque. Si falta la foto o una respuesta, abre la ficha justo ahí y lo dice. */
export async function completa(t: Vista, dia: Dia | undefined = leeBorrador<Dia | null>(`dia|${t.id}`, null) ?? diaParte(t), /** Detrás de «hecho» */ mas = ''): Promise<boolean> {
  const f = queFalta(t);
  if (f) { abre(t.id, 'ejecucion'); di(`Para ${t.modulo === 'incidencias' ? 'completarla' : 'completarlo'} ${f.n === 1 ? 'falta' : 'faltan'} ${f.t}`, 'info'); return false; }
  const op = await opera('completar', t.id, dia ? { dia } : {});
  if (!op) return false;
  ponBorrador<Dia | null>(`dia|${t.id}`, null, null);
  navigator.vibrate?.(25);
  diHecho(hechoDe(t) + mas, 'ok', { nombre: 'Deshacer', id: t.id, haz: () => void deshaz(op, t.id, t) });
  return true;
}
/** Quién ve «Reabrir»: la oficina y, en Ibiza, quien lo hizo por su cuenta. Quien lo completa en el campo solo tiene Deshacer, en el aviso. */
export const puedeReabrir = (t: Vista) => { const s = lee(); return !t.certificado && (puedo('planificar', s) || (puedo('trabajar', s) && esSuyo(t, s.yo?.uid ?? ''))); };
export const puedeMover = (t: Vista) => (t.estado === 'completado' ? puedeReabrir(t) : puedo('trabajar'));

type Pide = { id: string; que: 'material' | 'noaplica' | 'reabrir'; luego?: EstadoT };
/** Cambia el estado y ofrece Deshacer. */
const pasa = async (v: Vista, a: EstadoAMano, motivo?: string) => {
  const op = await opera('estado', v.id, { estado: a, antes: v.estado, ...(motivo && { motivo }) });
  if (op) diHecho(`${v.numero ?? v.titulo}: ${NOMBRE_E[a].toLowerCase()}`, 'ok', { nombre: 'Deshacer', id: v.id, haz: () => void opera('estado', v.id, { estado: v.estado as EstadoAMano, antes: a, ...(v.motivo && { motivo: v.motivo }) }) });
  return op;
};
/** `const { cambia, menu, capa } = useCambio()`: `cambia(t, estado)` hace el cambio, `menu(t, boton)` abre el menú y `capa` se pinta al final. */
export function useCambio(): { cambia: (t: Vista, a: EstadoT) => void; menu: (t: Vista, junto: HTMLElement) => void; capa: ReactNode } {
  const s = useEstado(), [p, ponP] = useState<Pide | null>(null), [m, ponM] = useState<{ id: string; junto: HTMLElement } | null>(null), t = p && trabajo(p.id, s), x = m && trabajo(m.id, s);
  const cambia = (v: Vista, a: EstadoT) => {
    if (a === v.estado) return;
    if (v.estado === 'completado') return ponP({ id: v.id, que: 'reabrir', luego: a });
    if (a === 'completado') return void completa(v);
    if (v.estado !== 'noaplica' && (a === 'material' || a === 'noaplica')) return ponP({ id: v.id, que: a });
    void pasa(v, a);
  };
  const l: OpcionM[] = !x ? [] : x.estado === 'noaplica' ? [{ t: 'Volver a abrir', i: 'volver', haz: () => cambia(x, 'previsto') }] : ESTADOS.map(([k, n, c]) => ({ t: n, k: c, on: k === x.estado, haz: () => cambia(x, k) }));
  return {
    cambia, menu: (v, junto) => ponM({ id: v.id, junto }),
    capa: <>{x && <Menu t="Cambiar estado" l={l} junto={m.junto} cierra={() => ponM(null)} />}
      {t && p?.que === 'material' && <Pregunta t="¿Qué material falta?" texto={`${t.numero ?? ''} se queda sin material hasta que llegue.`.trim()} motivo="Material" b="Guardar" haz={(motivo) => pasa(t, 'material', motivo)} cierra={() => ponP(null)} />}
      {t && p?.que === 'noaplica' && <Pregunta t="¿Dejarla sin hacer?" texto="Se marca como «No aplica» y sale de la lista. Quedará en el histórico." motivo="Motivo" largo b="No aplica" haz={(motivo) => pasa(t, 'noaplica', motivo)} cierra={() => ponP(null)} />}
      {t && p?.que === 'reabrir' && <Pregunta t="¿Volver a abrirlo?" texto="Deja de contar como hecho. Queda anotado en el historial." motivo="Motivo" b="Reabrir" cierra={() => ponP((y) => (y?.que === 'reabrir' ? null : y))} haz={async (motivo) => {
        if (!(await opera('reabrir', t.id, { motivo }))) return;
        if (p.luego === 'curso') await opera('estado', t.id, { estado: 'curso', antes: 'previsto' });
        else if (p.luego === 'material' || p.luego === 'noaplica') setTimeout(() => ponP({ id: t.id, que: p.luego as 'material' }), 60);
      }} />}</>,
  };
}
