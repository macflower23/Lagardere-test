// La ventana «Flujo de actuaciones»: qué pasos hay y quién da cada uno. Es de consulta.
import { useState } from 'react';
import { Acceso, cierraHoja, Hoja } from '../../piezas.tsx';

/** Cada paso: nombre, qué se hace y color. */
export type PasoF = readonly [t: string, s: string, k: string];
export function Flujo({ s, l }: { /** «Incidencia · del aviso al cierre» */ s: string; l: readonly PasoF[] }) {
  const [ve, pon] = useState(false);
  return (
    <><Acceso i="lista" t="Flujo de actuaciones" s={s} haz={() => pon(true)} />
      {ve && <Hoja c="auto" t="Flujo de actuaciones" sub={s} cierra={() => pon(false)} pie={<button type="button" className="b1" onClick={cierraHoja}>Entendido</button>}><ol className="panel pasos flu">{l.map(([t, x, k], i) => <li key={t} className={`k-${k}`}><i className="np">{i + 1}</i><span><b>{t}</b><small>{x}</small></span></li>)}</ol></Hoja>}</>
  );
}
