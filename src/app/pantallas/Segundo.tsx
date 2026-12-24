import { useEffect, useRef, useState } from 'react';
import { Campo } from '../piezas.tsx';
import { useEstado } from '../nucleo.ts';
import { pide } from '../api.ts';
import { Qr } from './Qr.tsx';

/** Confirmación con el código de 6 cifras de una app de claves. La primera vez se enlaza. */
export function Segundo() {
  const s = useEstado().segundo!, d = useRef<HTMLDialogElement>(null), ok = useRef(false), [k, ponK] = useState<{ secreto: string; enlace: string } | null>(null), [v, pon] = useState(''), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  useEffect(() => { d.current?.showModal(); if (s.alta) pide<{ secreto: string; enlace: string }>('segundo/preparar').then(ponK, (e) => ponMal(e.message)); }, []);
  const envia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (va || !/^\d{6}$/.test(v)) return;
    ponVa(true); ponMal('');
    try { await pide('segundo/confirmar', { codigo: v }); ok.current = true; d.current?.close(); } catch (x) { ponMal((x as Error).message); pon(''); } finally { ponVa(false); }
  };
  return (
    <dialog ref={d} className="preg" onClose={() => s.fin(ok.current)} aria-labelledby="t-seg"><form onSubmit={envia}>
      <h2 id="t-seg">{s.alta ? 'Activa la confirmación' : 'Confirma que eres tú'}</h2>
      <p>{s.alta ? 'Protege los permisos, las aprobaciones y las certificaciones. Lee este código con una app de claves del móvil, como Google Authenticator, y escribe las 6 cifras que salgan.' : 'Escribe las 6 cifras de tu app de claves. Vale para 12 horas.'}</p>
      {s.alta && k && <><Qr t={k.enlace} que="Código para la app de claves" /><p className="clave">{k.secreto.match(/.{4}/g)!.join(' ')}</p></>}
      <Campo t="Código">{(id) => <input id={id} inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={v} onChange={(e) => pon(e.target.value.replace(/\D/g, ''))} />}</Campo>
      {mal && <p className="mal" role="alert">{mal}</p>}
      <div className="dos"><button type="button" className="b2" onClick={() => d.current?.close()}>Cancelar</button><button className="b1" disabled={va || v.length < 6}>Confirmar</button></div></form></dialog>
  );
}
