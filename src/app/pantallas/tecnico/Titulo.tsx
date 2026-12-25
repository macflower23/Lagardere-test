// Lo de arriba de cada pantalla del técnico: el título y, sin conexión, qué pasa con lo que se haga.
import type { ReactNode } from 'react';
import { Ic } from '../../iconos.tsx';
import { useEstado } from '../../nucleo.ts';
import { Atrasada } from '../../piezas.tsx';

/** Debajo del título, el aeropuerto o lo que se diga. `b`: un botón a la derecha. */
export function Titulo({ t, s, b }: { t: string; s?: string; b?: ReactNode }) {
  const e = useEstado();
  return <div className="hoyt"><div><h1>{t}</h1><p>{s ?? e.aeropuertos[e.ap]?.nombre ?? e.ap}</p></div>{b}</div>;
}
/** Sin conexión se sigue trabajando. Con ella y sin datos nuevos, se avisa y se puede actualizar. */
export function Red() {
  const s = useEstado(), n = s.envios.length;
  if (s.enLinea) return s.carga === 'error' && Object.keys(s.crudos).length > 0 && <Atrasada />;
  return <p className="sinred" role="status"><Ic n="sinred" /><span>{n ? `Sin conexión. ${n === 1 ? '1 cosa saldrá sola' : `${n} cosas saldrán solas`}` : 'Sin conexión. Se enviará solo'}</span></p>;
}
