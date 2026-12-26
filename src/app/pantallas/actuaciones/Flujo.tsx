// La ventana «Flujo de actuaciones»: qué pasos hay, quién da cada uno y cómo queda la actuación. Es de consulta.
import { useState } from 'react';
import { Ic } from '../../iconos.tsx';
import { Acceso, capaCierra, Hoja, Pil } from '../../piezas.tsx';

/** Cada paso: nombre, quién lo da, qué se hace, cómo queda y el color de ese estado. */
export type PasoF = readonly [t: string, quien: string, s: string, estado: string, k: string];
export function Flujo({ s, l }: { /** «Incidencia · del aviso al cierre» */ s: string; l: readonly PasoF[] }) {
  const [ve, pon] = useState(false);
  return (
    <><Acceso i="lista" t="Flujo de actuaciones" s={s} haz={() => pon(true)} />
      {ve && <Hoja c="auto" t="Flujo de actuaciones" sub={s} cierra={() => pon(false)} pie={<button type="button" className="b1" onClick={() => capaCierra()}>Entendido</button>}><ol className="flu">{l.map(([t, q, x, e, k], i) => <li key={t} className={`k-${k} p-${k}`}><i className="np">{i + 1}</i><div><b>{t}</b><Pil c={k}>{e}</Pil><em><Ic n="persona" />{q}</em><p>{x}</p></div></li>)}</ol></Hoja>}</>
  );
}
