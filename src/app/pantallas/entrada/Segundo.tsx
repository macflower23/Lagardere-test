// Segundo paso: el código de 6 cifras de una app de claves, antes de lo delicado. La primera vez se enlaza.
import { useEffect, useRef, useState } from 'react';
import { Campo, Dialogo, Hueco } from '../../piezas.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { pide } from '../../api.ts';
import { Ic } from '../../iconos.tsx';
import { Qr } from './Qr.tsx';

/** Un solo campo que se ve como seis casillas: se puede pegar y el móvil propone el código. */
const Seis = ({ id, v, pon, mal }: { id: string; v: string; pon: (v: string) => void; mal: boolean }) => (
  <span className="seis"><input id={id} inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={v} aria-invalid={mal} onChange={(e) => pon(e.target.value.replace(/\D/g, ''))} />{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} aria-hidden="true" className={i === Math.min(v.length, 5) ? 'aqui' : ''}>{v[i]}</i>)}</span>
);
export function Segundo() {
  const s = useEstado().segundo!, ok = useRef(false), [k, ponK] = useState<{ secreto: string; enlace: string } | null>(null), [v, ponV] = useState(''), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), pon = (x: string) => { ponMal(''); ponV(x); };
  useEffect(() => { if (s.alta) pide<{ secreto: string; enlace: string }>('segundo/preparar').then(ponK, (e) => ponMal(e.message)); }, []);
  const envia = async (fuera: () => void) => {
    if (va || !/^\d{6}$/.test(v)) return;
    ponVa(true); ponMal('');
    try { await pide('segundo/confirmar', { codigo: v }); ok.current = true; fuera(); } catch (x) { ponMal((x as Error).message); ponV(''); document.querySelector<HTMLElement>('.seis input')?.focus(); } finally { ponVa(false); }
  };
  return (
    <Dialogo i="candado" c="verde" t={s.alta ? 'Activa la confirmación' : 'Confirma que eres tú'} cierra={() => s.fin(ok.current)} manda={envia}
      texto={s.alta ? 'Protege los permisos, las aprobaciones y las certificaciones. Lee el código con una app de claves, como Google Authenticator, y escribe las 6 cifras que dé.' : 'Escribe las 6 cifras de tu app de claves. Vale para 12 horas.'}>
      {(fuera) => ({
        cuerpo: <>{s.alta && (k ? <><Qr t={k.enlace} que="Código para la app de claves" /><button type="button" className="b2 secre" onClick={() => void navigator.clipboard.writeText(k.secreto).then(() => di('Clave copiada', 'copiar'), () => di('No se ha podido copiar', 'alerta'))}><span className="sr">Copiar la clave escrita: </span><span>{k.secreto.match(/.{4}/g)!.join(' ')}</span><Ic n="copiar" /></button></> : !mal && <Hueco altos={[232]} c="qr-h" />)}
          <Campo t="Código" mal={mal}>{(id) => <Seis id={id} v={v} pon={pon} mal={!!mal} />}</Campo></>,
        pie: <><button type="button" className="b2" onClick={fuera}>Cancelar</button><button className="b1" disabled={va || v.length < 6} aria-busy={va}>Confirmar</button></>,
      })}
    </Dialogo>
  );
}
