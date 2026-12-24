import { useEffect, useRef, useState } from 'react';
import type { Bloque } from '../../comun/fichas.ts';
import { direccionTipo } from '../fotos.ts';
import { Ic } from '../iconos.tsx';

const MAX = 6;
/** El plano a pantalla completa: pellizcar, rueda, arrastrar, doble toque, botones y teclado. */
function VerPlano({ url, t, cierra }: { url: string; t: string; cierra: () => void }) {
  const [v, pon] = useState({ k: 1, x: 0, y: 0 }), caja = useRef<HTMLDivElement>(null), marco = useRef<HTMLDivElement>(null), dedos = useRef(new Map<number, { x: number; y: number }>()), toque = useRef(0);
  useEffect(() => { caja.current?.focus(); }, []);
  const ajusta = (n: typeof v) => { const m = marco.current!, k = Math.min(MAX, Math.max(1, n.k)), lx = (m.clientWidth * (k - 1)) / 2, ly = (m.clientHeight * (k - 1)) / 2; return { k, x: Math.min(lx, Math.max(-lx, n.x)), y: Math.min(ly, Math.max(-ly, n.y)) }; };
  /** Acercar dejando quieto el punto que se señala. */
  const zoom = (f: number, cx?: number, cy?: number) => pon((a) => { const r = marco.current!.getBoundingClientRect(), px = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, py = (cy ?? r.top + r.height / 2) - r.top - r.height / 2, k = Math.min(MAX, Math.max(1, a.k * f)), q = k / a.k; return ajusta({ k, x: px - (px - a.x) * q, y: py - (py - a.y) * q }); });
  const mueve = (dx: number, dy: number) => pon((a) => ajusta({ ...a, x: a.x + dx, y: a.y + dy }));
  useEffect(() => { const m = marco.current!, r = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }; m.addEventListener('wheel', r, { passive: false }); return () => m.removeEventListener('wheel', r); }, []);
  // En la ventana, no en el recuadro: un botón que se apaga pierde el foco y se llevaría las teclas.
  useEffect(() => { const h = (e: KeyboardEvent) => {
      const f: Record<string, () => void> = { Escape: cierra, '+': () => zoom(1.4), '-': () => zoom(1 / 1.4), 0: () => pon({ k: 1, x: 0, y: 0 }), ArrowLeft: () => mueve(60, 0), ArrowRight: () => mueve(-60, 0), ArrowUp: () => mueve(0, 60), ArrowDown: () => mueve(0, -60) };
      if (f[e.key]) { e.stopPropagation(); e.preventDefault(); f[e.key]!(); }
  }; addEventListener('keydown', h, true); return () => removeEventListener('keydown', h, true); }, [cierra]);
  const alMover = (e: React.PointerEvent) => {
    const D = dedos.current, a = D.get(e.pointerId);
    if (!a) return;
    const b = { x: e.clientX, y: e.clientY }, otro = [...D].find(([k]) => k !== e.pointerId)?.[1];
    if (otro) { const d = (p: typeof a) => Math.hypot(p.x - otro.x, p.y - otro.y); zoom(d(b) / Math.max(1, d(a)), (b.x + otro.x) / 2, (b.y + otro.y) / 2); mueve((b.x - a.x) / 2, (b.y - a.y) / 2); } else mueve(b.x - a.x, b.y - a.y);
    D.set(e.pointerId, b);
  };
  const suelta = (e: React.PointerEvent) => { dedos.current.delete(e.pointerId); };
  return (
    <div className="cam ver" role="dialog" aria-modal="true" aria-label={t} ref={caja} tabIndex={-1}><p>{t}</p>
      <div className="visor plano-v" ref={marco} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (dedos.current.size === 1) { if (e.timeStamp - toque.current < 300) zoom(v.k > 1.5 ? 1 / MAX : 2.5, e.clientX, e.clientY); toque.current = e.timeStamp; } }} onPointerMove={alMover} onPointerUp={suelta} onPointerCancel={suelta}>
        <img src={url} alt={t} draggable={false} style={{ transform: `translate(${v.x}px,${v.y}px) scale(${v.k})` }} /></div>
      <div className="mandos"><button onClick={cierra}>Cerrar</button><span className="pasos"><button aria-label="Alejar" disabled={v.k <= 1} onClick={() => zoom(1 / 1.6)}><Ic n="menos" /></button><button aria-label="Acercar" disabled={v.k >= MAX} onClick={() => zoom(1.6)}><Ic n="mas" /></button></span><button disabled={v.k === 1} onClick={() => pon({ k: 1, x: 0, y: 0 })}>Entero</button></div>
    </div>
  );
}
export function Plano({ tipo, b }: { tipo: string; b: Bloque }) {
  const [url, ponUrl] = useState<string | null | undefined>(undefined), [ve, ponVe] = useState(false), [tabla, ponTabla] = useState(false), n = b.texto || 'Imagen', vez = useRef(0);
  const pide = () => { const yo = ++vez.current; ponUrl(undefined); if (b.archivo) void direccionTipo(tipo, b.archivo).then((u) => vez.current === yo && ponUrl(u)); else ponUrl(null); };
  useEffect(() => { pide(); return () => { vez.current++; }; }, [b.archivo, tipo]);
  return (
    <div className="punto">{b.texto && <span className="rot">{b.texto}</span>}
      {b.archivo && <button type="button" className="foto plano" onClick={() => (url ? ponVe(true) : pide())} aria-label={url ? `Ver a pantalla completa: ${n}` : `Volver a cargar: ${n}`}>{url ? <><img src={url} alt="" onError={() => ponUrl(null)} /><i><Ic n="lupa" />Ampliar</i></> : <span>{url === null ? 'No se ha podido cargar. Toca para repetir' : 'Cargando'}</span>}</button>}
      {!!b.tabla?.length && <><button type="button" className="b2" aria-expanded={tabla} onClick={() => ponTabla(!tabla)}><Ic n="lista" />{tabla ? 'Ocultar las zonas' : `Ver las ${b.tabla.length} zonas`}</button>{tabla && <dl className="dl zonas">{b.tabla.map((f, i) => <div key={i}><dt><b>{f.a}</b></dt><dd>{f.b}</dd></div>)}</dl>}</>}
      {ve && url && <VerPlano url={url} t={n} cierra={() => ponVe(false)} />}</div>
  );
}
