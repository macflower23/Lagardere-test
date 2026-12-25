import { useEffect, useRef, useState } from 'react';
import { Ic } from '../../iconos.tsx';
import { di } from '../../nucleo.ts';
import { reduce } from '../../fotos.ts';
import { mueve, Pantalla } from '../../piezas.tsx';

export type FotoHecha = Awaited<ReturnType<typeof reduce>>;
export const fotosT = (n: number) => (n === 1 ? 'Foto añadida' : `${n} fotos añadidas`);
type De = Blob | HTMLVideoElement;
/** Cámara dentro de la app. Si el móvil no la deja usar, abre la suya o la galería. `hecha` guarda cada foto y dice si ha podido; `fin`, al acabar con todas, si la cámara sigue abierta.
 *  Si se cierra a medias, las demás se siguen guardando y se dice abajo. Con `para`, no: se quedan en lo que hubiera (un formulario que aún no existe). */
export function Camara({ t, hecha, fin, cierra, para = false }: { t: string; hecha: (f: FotoHecha) => boolean | Promise<boolean>; fin: (n: number) => void; cierra: () => void; para?: boolean }) {
  const v = useRef<HTMLVideoElement>(null), pista = useRef<MediaStreamTrack>(undefined), cola = useRef<De[]>([]), ya = useRef(''), ido = useRef(false), disp = useRef<HTMLButtonElement>(null);
  const [lista, ponLista] = useState<'abre' | 'si' | 'no'>('abre'), [luz, ponLuz] = useState<boolean | null>(null), [va, ponVa] = useState('');
  useEffect(() => {
    let vive = true;
    ido.current = false;
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (!vive) return s.getTracks().forEach((x) => x.stop());
        pista.current = s.getVideoTracks()[0];
        if ((pista.current?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) ponLuz(false);
        v.current!.srcObject = s;
        await v.current!.play();
        ponLista('si');
      } catch { if (vive) ponLista('no'); }
    })();
    return () => { vive = false; ido.current = true; pista.current?.stop(); if (ya.current && !para) di(ya.current, 'foto', undefined, true); };
  }, []);
  // El disparador no admite el foco hasta que la cámara está lista.
  useEffect(() => { if (lista === 'si') disp.current?.focus(); }, [lista]);
  /** Una detrás de otra: si alguna no se puede leer, las demás se guardan igual. Lo que se elija mientras tanto se pone a la cola. */
  const usa = async (l: De[]) => {
    cola.current.push(...l);
    if (ya.current || !l.length) return;
    let n = 0, i = 0, mal = 0, N = 0;
    for (let o = cola.current.shift(); o; o = cola.current.shift()) {
      N = ++i + cola.current.length;
      ya.current = N > 1 ? `Guardando ${i} de ${N}` : 'Guardando la foto';
      if (ido.current) di(ya.current, 'foto', undefined, true); else ponVa(ya.current);
      let f: FotoHecha;
      try { f = await reduce(o); } catch { mal++; continue; }
      if (para && ido.current) { cola.current = []; break; }
      navigator.vibrate?.(12);
      if (await hecha(f)) n++;
    }
    ya.current = '';
    const faltan = !n ? (mal && (mal === 1 ? 'Esa imagen no se puede leer. Prueba con otra' : 'Esas imágenes no se pueden leer. Prueba con otras')) : n < N && `Se han añadido ${n} de ${N} fotos. ${mal ? 'Las demás no se pueden leer' : 'Vuelve a elegir las demás'}`;
    if (faltan) di(faltan, 'alerta');
    if (!ido.current) { ponVa(''); if (n) fin(n); } else if (n && !faltan) di(fotosT(n), 'foto');
  };
  const elige = (e: React.ChangeEvent<HTMLInputElement>) => {
    const l = [...(e.target.files ?? [])]; e.target.value = '';
    if (l.length > 10) di('Se guardan las diez primeras', 'alerta');
    void usa(l.slice(0, 10));
  };
  const flash = () => { const n = !luz; void pista.current?.applyConstraints({ advanced: [{ torch: n } as MediaTrackConstraintSet] }).then(() => ponLuz(n), () => {}); };
  return (
    <Pantalla c="camara" t="Cámara" cierra={cierra}>{(fuera) => <>
      <p role="status">{va || t}</p>
      <div className="visor">
        <video ref={v} playsInline muted hidden={lista !== 'si'} />
        {lista === 'abre' && <span>Abriendo la cámara</span>}
        {lista === 'no' && <label className="b1"><Ic n="foto" />Abrir la cámara del móvil<input type="file" accept="image/*" capture="environment" onChange={elige} /></label>}
        {luz !== null && <button className="linterna" aria-pressed={luz} aria-label="Linterna" onClick={flash}><Ic n="rayo" /></button>}
      </div>
      <div className="pie-c"><button onClick={fuera}>{va && !para ? 'Cerrar' : 'Cancelar'}</button>
        <button className="disp" ref={disp} disabled={lista !== 'si'} aria-disabled={!!va || undefined} aria-label="Hacer la foto" onClick={() => { if (ya.current) return; mueve(v.current, [{ opacity: 0.25 }, { opacity: 1 }], { duration: 200 }); void usa([v.current!]); }} />
        <label>Galería<input type="file" accept="image/*" multiple onChange={elige} /></label></div></>}
    </Pantalla>
  );
}
