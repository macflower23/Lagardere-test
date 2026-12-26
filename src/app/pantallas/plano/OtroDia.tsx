// Una zona o un tramo que ya está puesto otro día, o que quedó sin hacer: se dice, y se elige entre pasarlo o ponerlo también. Ponerlo dos veces suele ser un descuido.
import { useMemo } from 'react';
import { mesMas } from '../../../comun/certificacion.ts';
import { enCorto, enLargo, mesDe, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { cambiosDeDia, deNadie } from '../../../comun/plan.ts';
import { esSuyo } from '../../../comun/operaciones.ts';
import type { Zona } from '../../../comun/vegetacion.ts';
import { conoce, lee, opera, puedo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Elegir } from '../../piezas.tsx';
import { usePrevistos } from '../../vivo.ts';
import { diaT, type Hecho } from '../planificacion/Mando.tsx';
import { empieza, laborDe } from './labor.ts';

const fin = (t: Vista) => t.hasta || t.previsto;
/** Lo abierto de cada zona que no cae en ese día. De varios, el más antiguo. */
export const deOtroDia = (T: Vista[], dia: Dia) => new Map(T.filter((t) => t.zonaId && (t.labor === 'desbroce' || t.labor === 'corte') && t.abierto && !t.baja && !t.sinFecha && !(t.previsto <= dia && fin(t) >= dia)).sort((a, b) => b.previsto.localeCompare(a.previsto)).map((t) => [t.zonaId!, t]));
/** Lo mismo, leyendo también lo que el aparato no lleva encima (dos semanas): el resto de ese mes y el siguiente. `espera`: aún no ha llegado. `solo`: no ha podido llegar y solo cuenta lo de aquí. */
export function useDeOtroDia(dia: Dia, on: boolean) {
  const s = useEstado(), lejos = sumaDias(s.hoy, 15), p = usePrevistos(['vegetacion'], on ? lejos : null, ultimoDia(mesMas(mesDe(dia > lejos ? dia : lejos), 1))), T = trabajos(s);
  return { otros: useMemo(() => (on ? deOtroDia([...new Map([...(p.d ?? []), ...T].map((t) => [t.id, t])).values()], dia) : new Map<string, Vista>()), [on, T, p.d, dia]), espera: on && s.enLinea && !p.d && !p.mal, solo: on && !p.d && (p.mal || !s.enLinea) };
}
/** Ya está puesto más adelante: no urge. Lo que quedó sin hacer, sí. */
export const luego = (t: Vista | undefined, hoy: Dia) => !!t && fin(t) >= hoy;
export function CuandoOtro({ t, va, hoy }: { t: Vista; va: boolean; hoy: Dia }) {
  return <b className={luego(t, hoy) ? 't-azul' : 't-rojo'}>{!luego(t, hoy) ? `Quedó sin hacer el ${enCorto(t.previsto).slice(0, 5)}` : t.previsto < hoy ? `En marcha hasta el ${diaT(fin(t), hoy).toLowerCase()}` : `Ya ${va ? 'puesto' : 'puesta'} el ${diaT(t.previsto, hoy).toLowerCase()}`}</b>;
}
/** Quien no planifica solo cambia de día lo suyo. */
const puedePasar = (t: Vista) => puedo('planificar') || (esSuyo(t, lee().yo!.uid) && !t.hasta);
/** Pone la zona ese día, con uno nuevo o pasando el que ya había. Quien ya lo llevara lo sigue llevando. Devuelve cómo deshacerlo. */
export async function ponEnDia(z: Zona, dia: Dia, tec: Record<string, string>, pasa: Vista | undefined, ap: string): Promise<Hecho | null> {
  if (!pasa) { const id = await empieza(z, laborDe(z), dia, true, tec, ap); return id ? { id, vuelve: () => opera('baja', id, { motivo: 'Deshacer' }) } : null; }
  const de = cambiosDeDia(pasa, dia), da = deNadie(pasa) && Object.keys(tec).length > 0, cambios = { ...de, ...(da && { tecnicos: tec }) }, antes = { previsto: pasa.previsto, ...(de.hasta && { hasta: pasa.hasta! }), ...(da && { tecnicos: pasa.tecnicos }) };
  conoce(pasa);
  const op = await opera('editar', pasa.id, { cambios, antes }, undefined, ap);
  return op ? { id: pasa.id, op, vuelve: () => opera('editar', pasa.id, { cambios: antes, antes: cambios }) } : null;
}
/** «T-03 quedó sin hacer»: ¿se pasa a ese día o se pone también? */
export function YaPuesta({ z, t, dia, elige, cierra }: { z: Zona; t: Vista; dia: Dia; elige: (pasa: boolean) => void; cierra: () => void }) {
  const { hoy } = useEstado(), va = z.clase === 'vallado', lo = va ? 'lo' : 'la', d = luego(t, hoy), cuando = (x: Dia) => enLargo(x).toLowerCase();
  return <Elegir t={d ? `${z.codigo} ya está ${va ? 'puesto' : 'puesta'}` : `${z.codigo} quedó sin hacer`} texto={`${!d ? 'Era para el' : t.previsto < hoy ? 'En marcha desde el' : 'Está para el'} ${cuando(t.previsto)}.`} ops={[...(puedePasar(t) ? [[`Pasar${lo} al ${diaT(dia, hoy).toLowerCase()}`, () => elige(true)] as [string, () => void]] : []), [`Poner${lo} también ese día`, () => elige(false)]]} cierra={cierra} />;
}
