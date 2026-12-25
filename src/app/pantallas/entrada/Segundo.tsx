import { useEffect, useRef, useState } from 'react';
import { Campo, Dialogo } from '../../piezas.tsx';
import { useEstado } from '../../nucleo.ts';
import { pide } from '../../api.ts';
import { Qr } from './Qr.tsx';

/** Confirmación con el código de 6 cifras de una app de claves. La primera vez se enlaza. */
export function Segundo() {
  const s = useEstado().segundo!, ok = useRef(false), [k, ponK] = useState<{ secreto: string; enlace: string } | null>(null), [v, pon] = useState(''), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  useEffect(() => { if (s.alta) pide<{ secreto: string; enlace: string }>('segundo/preparar').then(ponK, (e) => ponMal(e.message)); }, []);
  const envia = async (fuera: () => void) => {
    if (va || !/^\d{6}$/.test(v)) return;
    ponVa(true); ponMal('');
    try { await pide('segundo/confirmar', { codigo: v }); ok.current = true; fuera(); } catch (x) { ponMal((x as Error).message); pon(''); } finally { ponVa(false); }
  };
  return (
    <Dialogo i="candado" c="verde" t={s.alta ? 'Activa la confirmación' : 'Confirma que eres tú'} cierra={() => s.fin(ok.current)} manda={envia}
      texto={s.alta ? 'Protege los permisos, las aprobaciones y las certificaciones. Lee este código con una app de claves del móvil, como Google Authenticator, y escribe las 6 cifras que salgan.' : 'Escribe las 6 cifras de tu app de claves. Vale para 12 horas.'}>
      {(fuera) => ({
        cuerpo: <>{s.alta && k && <><Qr t={k.enlace} que="Código para la app de claves" /><p className="clave">{k.secreto.match(/.{4}/g)!.join(' ')}</p></>}
          <Campo t="Código" mal={mal}>{(id) => <input id={id} inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={v} onChange={(e) => pon(e.target.value.replace(/\D/g, ''))} />}</Campo></>,
        pie: <><button type="button" className="b2" onClick={fuera}>Cancelar</button><button className="b1" disabled={va || v.length < 6}>Confirmar</button></>,
      })}
    </Dialogo>
  );
}
