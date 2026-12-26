// Una zona o un tramo que ya está puesto otro día, o que quedó sin hacer: se dice, y se elige entre pasarlo o ponerlo también. Ponerlo dos veces suele ser un descuido.
import { useMemo } from 'react';
import { mesMas } from '../../../comun/certificacion.ts';
import { enCorto, enLargo, mesDe, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { enMarcha, pasoA, zonasEn } from '../../../comun/plan.ts';
import { esSuyo } from '../../../comun/operaciones.ts';
import type { Zona } from '../../../comun/vegetacion.ts';
import { conoce, di, lee, opera, puedo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Elegir } from '../../piezas.tsx';
import { usePrevistos } from '../../vivo.ts';
import { abre } from '../../ruta.ts';
import { diaT, type Hecho } from '../planificacion/Mando.tsx';
import { empieza, laborDe } from './labor.ts';

const fin = (t: Vista) => t.hasta || t.previsto;
const NADA: ReturnType<typeof zonasEn<Vista>> = { suyo: new Map(), otros: new Map() };
/** Lo que cada zona tiene ese día y en los demás, leyendo también lo que el aparato no lleva encima (dos semanas): el resto de ese mes y el siguiente. `ese`: lo leído de ese día. `espera`: aún no ha llegado. `solo`: no ha podido llegar y solo cuenta lo de aquí. */
export function useDeOtroDia(dia: Dia, on: boolean, ese?: Vista[] | null) {
  const s = useEstado(), lejos = sumaDias(s.hoy, 15), p = usePrevistos(['vegetacion'], on ? lejos : null, ultimoDia(mesMas(mesDe(dia > lejos ? dia : lejos), 1))), T = trabajos(s);
  return { ...useMemo(() => (on ? zonasEn([...new Map([...(ese ?? []), ...(p.d ?? []), ...T].map((t) => [t.id, t])).values()], dia) : NADA), [on, T, p.d, ese, dia]), espera: on && s.enLinea && !p.d && !p.mal, solo: on && !p.d && (p.mal || !s.enLinea) };
}
/** De un día de los de en medio no se quita, ni se pone otra encima: se dice hasta cuándo va y se puede abrir. */
export const diEnMarcha = (z: Zona, t: Vista) => di(`${z.codigo} está en marcha hasta el ${diaT(fin(t), lee().hoy).toLowerCase()}`, 'info', { nombre: 'Abrir', haz: () => abre(t.id) });
/** Ya está puesto más adelante: no urge. Lo que quedó sin hacer, sí. */
export const luego = (t: Vista | undefined, hoy: Dia) => !!t && fin(t) >= hoy;
/** «En marcha hasta el jueves 22». */
export const hastaT = (t: Vista, hoy: Dia) => `En marcha hasta el ${diaT(fin(t), hoy).toLowerCase()}`;
/** Lo que se dice de una zona que ese día ya está puesta y dura más. */
export const Dura = ({ t, dia, hoy }: { t: Vista; dia: Dia; hoy: Dia }) => (enMarcha(t, dia) ? <b className="t-azul">{hastaT(t, hoy)}</b> : t.abierto && fin(t) > dia ? <b className="t-azul">Hasta el {diaT(fin(t), hoy).toLowerCase()}</b> : null);
export function CuandoOtro({ t, va, hoy }: { t: Vista; va: boolean; hoy: Dia }) {
  return <b className={luego(t, hoy) ? 't-azul' : 't-rojo'}>{!luego(t, hoy) ? `Quedó sin hacer el ${enCorto(t.previsto).slice(0, 5)}` : t.previsto < hoy ? hastaT(t, hoy) : `Ya ${va ? 'puesto' : 'puesta'} el ${diaT(t.previsto, hoy).toLowerCase()}`}</b>;
}
/** Quien no planifica solo cambia de día lo suyo. */
const puedePasar = (t: Vista) => puedo('planificar') || (esSuyo(t, lee().yo!.uid) && !t.hasta);
/** Pone la zona ese día, con uno nuevo o pasando el que ya había. Quien ya lo llevara lo sigue llevando. Devuelve cómo deshacerlo. */
export async function ponEnDia(z: Zona, dia: Dia, tec: Record<string, string>, pasa: Vista | undefined, ap: string): Promise<Hecho | null> {
  if (!pasa) { const id = await empieza(z, laborDe(z), dia, true, tec, ap); return id ? { id, vuelve: () => opera('baja', id, { motivo: 'Deshacer' }) } : null; }
  const { ida, vuelta } = pasoA(pasa, dia, tec);
  conoce(pasa);
  const op = await opera('editar', pasa.id, ida, undefined, ap);
  return op ? { id: pasa.id, op, vuelve: () => opera('editar', pasa.id, vuelta) } : null;
}
/** «T-03 quedó sin hacer»: ¿se pasa a ese día o se pone también? */
export function YaPuesta({ z, t, dia, elige, cierra }: { z: Zona; t: Vista; dia: Dia; elige: (pasa: boolean) => void; cierra: () => void }) {
  const { hoy } = useEstado(), va = z.clase === 'vallado', lo = va ? 'lo' : 'la', d = luego(t, hoy), cuando = (x: Dia) => enLargo(x).toLowerCase();
  return <Elegir t={d ? `${z.codigo} ya está ${va ? 'puesto' : 'puesta'}` : `${z.codigo} quedó sin hacer`} texto={`${!d ? 'Era para el' : t.previsto < hoy ? 'En marcha desde el' : 'Está para el'} ${cuando(t.previsto)}.`} ops={[...(puedePasar(t) ? [[`Pasar${lo} al ${diaT(dia, hoy).toLowerCase()}`, () => elige(true)] as [string, () => void]] : []), [`Poner${lo} también ese día`, () => elige(false)]]} cierra={cierra} />;
}
