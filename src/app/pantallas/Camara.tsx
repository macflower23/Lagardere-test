import { useEffect, useRef, useState } from 'react';
import { Ic } from '../iconos.tsx';
import { di } from '../nucleo.ts';
import { reduce } from '../fotos.ts';
import { mueve } from '../piezas.tsx';

export type FotoHecha = Awaited<ReturnType<typeof reduce>>;
/** Cámara dentro de la app. Si el móvil no la deja usar, abre la suya o la galería. */
export function Camara({ t, hecha, cierra }: { t: string; hecha: (f: FotoHecha) => unknown; cierra: () => void }) {
  const v = useRef<HTMLVideoElement>(null), caja = useRef<HTMLDivElement>(null), pista = useRef<MediaStreamTrack>(undefined), ya = useRef(false), disp = useRef<HTMLButtonElement>(null);
  const [lista, ponLista] = useState<'abre' | 'si' | 'no'>('abre'), [luz, ponLuz] = useState<boolean | null>(null);
  useEffect(() => {
    let vive = true;
    mueve(caja.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (!vive) return s.getTracks().forEach((x) => x.stop());
        pista.current = s.getVideoTracks()[0];
        if ((pista.current?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) ponLuz(false);
        v.current!.srcObject = s;
        await v.current!.play();
        ponLista('si');
        disp.current?.focus();
      } catch { if (vive) ponLista('no'); }
    })();
    return () => { vive = false; pista.current?.stop(); };
  }, []);
  const usa = async (o: Blob | HTMLVideoElement) => {
    if (ya.current) return;
    ya.current = true;
    try {
      const f = await reduce(o);
      navigator.vibrate?.(12);
      await hecha(f);
    } catch { ya.current = false; di('Esa imagen no se puede leer. Prueba con otra', 'alerta'); }
  };
  /** Una detrás de otra: si alguna no se puede leer, las demás se guardan igual. */
  const elige = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const l = [...(e.target.files ?? [])]; e.target.value = '';
    if (l.length > 10) di('Se guardan las diez primeras', 'alerta');
    for (const f of l.slice(0, 10)) { ya.current = false; await usa(f); }
  };
  const flash = () => { const n = !luz; void pista.current?.applyConstraints({ advanced: [{ torch: n } as MediaTrackConstraintSet] }).then(() => ponLuz(n), () => {}); };
  return (
    <div className="cam" ref={caja} role="dialog" aria-modal="true" aria-label="Cámara" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cierra(); } }}>
      <p>{t}</p>
      <div className="visor">
        <video ref={v} playsInline muted hidden={lista !== 'si'} />
        {lista === 'abre' && <span>Abriendo la cámara</span>}
        {lista === 'no' && <label className="b1"><Ic n="foto" />Abrir la cámara del móvil<input type="file" accept="image/*" capture="environment" onChange={(e) => void elige(e)} /></label>}
        {luz !== null && <button className="linterna" aria-pressed={luz} aria-label="Linterna" onClick={flash}><Ic n="rayo" /></button>}
      </div>
      <div className="mandos"><button onClick={cierra}>Cancelar</button>
        <button className="disp" ref={disp} disabled={lista !== 'si'} aria-label="Hacer la foto" onClick={() => { mueve(v.current, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 200 }); void usa(v.current!); }} />
        <label>Galería<input type="file" accept="image/*" multiple onChange={(e) => void elige(e)} /></label></div>
    </div>
  );
}
