// Un importe que se escribe en la propia fila o tarjeta. Se guarda al salir del campo o con Intro; Escape lo deja como estaba.
// Si no vale, se dice debajo y ahí sigue hasta corregirlo. Con teclado, Intro no mueve el cursor; en el móvil cierra el teclado.
import { useEffect, useId, useRef, useState } from 'react';
import { leeImporte } from '../../../comun/dinero.ts';
import { Ic } from '../../iconos.tsx';
import { enCaja } from '../ficha/Economica.tsx';

export function CajaEuros({ n, v, guarda, foco, fuera }: { /** «Fluxor temporizado» */ n: string; v: number | null; /** Devuelve el motivo si no se ha podido */ guarda: (p: number | null) => Promise<string>; /** Nace con el cursor dentro */ foco?: boolean; /** Ya está guardado, o no se ha cambiado nada */ fuera?: () => void }) {
  const [x, pon] = useState<string | null>(null), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), id = useId(), yo = useRef<HTMLInputElement>(null), deja = useRef(false);
  // Lo escrito manda hasta que llega guardado: así no asoma un momento el importe de antes.
  useEffect(() => pon(null), [v]);
  useEffect(() => { if (foco) { yo.current?.scrollIntoView({ block: 'center' }); yo.current?.focus({ preventScroll: true }); } }, []);
  const fin = async () => {
    if (va) return;
    const p = x?.trim() ? leeImporte(x) : null;
    if (deja.current || x === null || (!x.trim() && v === null)) { deja.current = false; ponMal(''); pon(null); return fuera?.(); }
    if (x.trim() && (p === null || p < 0)) return ponMal('Escribe el precio así: 12,50');
    if (p === v) { ponMal(''); pon(null); return fuera?.(); }
    ponVa(true);
    const m = await guarda(p);
    ponVa(false); ponMal(m);
    if (!m) fuera?.();
  };
  return (
    <><label className={`campo euros${v === null && !x ? ' no' : ''}${mal ? ' mal' : ''}`} aria-busy={va}>
      <input ref={yo} inputMode="decimal" autoComplete="off" placeholder={foco ? '0,00' : 'Sin precio'} aria-label={`Precio de ${n}`} aria-invalid={!!mal} aria-describedby={mal ? id : undefined} readOnly={va} value={x ?? enCaja(v)}
        onChange={(e) => { ponMal(''); pon(e.target.value); }} onFocus={(e) => e.target.select()} onBlur={() => void fin()}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (matchMedia('(pointer:coarse)').matches) e.currentTarget.blur(); else void fin(); } else if (e.key === 'Escape') { if (fuera) { deja.current = true; e.currentTarget.blur(); } else { ponMal(''); pon(null); } } }} />{(foco || v !== null || x) && <b>€</b>}</label>{mal && <p className="falla" id={id} role="alert"><Ic n="alerta" />{mal}</p>}</>
  );
}
