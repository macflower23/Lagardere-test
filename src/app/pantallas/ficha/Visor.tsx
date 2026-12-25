import { useEffect, useRef, useState, type ReactNode } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import type { Foto } from '../../../comun/tipos.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { opera, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Pantalla, Pregunta } from '../../piezas.tsx';

/** Una foto a pantalla completa y cómo pasar a las demás: con los botones, con las flechas o con el dedo. La usan las guardadas y las que aún no se han enviado. `url`: null, no se ha podido abrir; sin ella, abriendo. */
export function Grande({ i, n, pie, url, alt, falla, pon, quita, cierra, children }: { i: number; n: number; pie: string; url: string | null | undefined; alt: string; falla?: () => void; pon: (i: number) => void; quita?: ((fuera: () => void) => void) | undefined; cierra: () => void; children?: (fuera: () => void) => ReactNode }) {
  const x0 = useRef<number | null>(null), va = (d: number) => pon((i + d + n) % n);
  return (
    <Pantalla c="camara ver" t={`Foto ${i + 1} de ${n}`} cierra={cierra}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') va(-1); else if (e.key === 'ArrowRight') va(1); }}
      onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - (x0.current ?? e.clientX); x0.current = null; if (Math.abs(d) > 60 && n > 1) va(d < 0 ? 1 : -1); }}>{(fuera) => <>
      <p>{i + 1} de {n}{pie && ` · ${pie}`}</p>
      <div className="visor">{url ? <img src={url} alt={alt} draggable={false} onError={falla} /> : <span>{url === null ? 'Sin conexión para verla' : 'Abriendo'}</span>}</div>
      <div className={`pie-c${n > 1 ? '' : quita ? ' p2' : ' p1'}`}><button type="button" onClick={fuera}>Cerrar</button>{n > 1 && <span className="pasa"><button type="button" aria-label="Anterior" onClick={() => va(-1)}><Ic n="izq" /></button><button type="button" aria-label="Siguiente" onClick={() => va(1)}><Ic n="der" /></button></span>}{quita && <button type="button" onClick={() => quita(fuera)}>Quitar</button>}</div>
      {children?.(fuera)}</>}
    </Pantalla>
  );
}
export function Visor({ t, fotos, i, pon, cierra }: { t: Vista; fotos: [string, Foto][]; i: number; pon: (i: number) => void; cierra: () => void }) {
  const s = useEstado(), [id, f] = fotos[i]!, [url, ponUrl] = useState<string | null | undefined>(undefined), [quita, ponQuita] = useState(false);
  useEffect(() => { let v = true; ponUrl(undefined); void direccion(t.id, f.archivo).then((u) => v && ponUrl(u)); return () => { v = false; }; }, [f.archivo]);
  const puede = puedo('planificar', s) || (f.por === s.yo?.uid && t.abierto && puedo('trabajar', s));
  return <Grande i={i} n={fotos.length} pie={`${f.nombre}, ${momentoCorto(f.movil ?? f.en)}`} url={url} alt={`Foto ${i + 1} de ${t.titulo}`} falla={() => ponUrl(null)} pon={pon} quita={puede ? () => ponQuita(true) : undefined} cierra={cierra}>{(fuera) => quita && <Pregunta t="¿Quitar la foto?" texto="Dejará de verse. Queda anotado en el historial." b="Quitar" haz={() => { void opera('quitarFoto', t.id, { foto: id }); fuera(); }} cierra={() => ponQuita(false)} />}</Grande>;
}
