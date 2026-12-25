import { useEffect, useRef, useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import type { Foto } from '../../../comun/tipos.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { opera, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Pantalla, Pregunta } from '../../piezas.tsx';

export function Visor({ t, fotos, i, pon, cierra }: { t: Vista; fotos: [string, Foto][]; i: number; pon: (i: number) => void; cierra: () => void }) {
  const s = useEstado(), [id, f] = fotos[i]!, [url, ponUrl] = useState<string | null | undefined>(undefined), x0 = useRef<number | null>(null), [quita, ponQuita] = useState(false);
  useEffect(() => { let v = true; ponUrl(undefined); void direccion(t.id, f.archivo).then((u) => v && ponUrl(u)); return () => { v = false; }; }, [f.archivo]);
  const va = (d: number) => pon((i + d + fotos.length) % fotos.length), puede = puedo('planificar', s) || (f.por === s.yo?.uid && t.abierto && puedo('trabajar', s));
  return (
    <Pantalla c="camara ver" t={`Foto ${i + 1} de ${fotos.length}`} cierra={cierra}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') va(-1); else if (e.key === 'ArrowRight') va(1); }}
      onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - (x0.current ?? e.clientX); x0.current = null; if (Math.abs(d) > 60 && fotos.length > 1) va(d < 0 ? 1 : -1); }}>{(fuera) => <>
      <p>{i + 1} de {fotos.length} · {f.nombre}, {momentoCorto(f.movil ?? f.en)}</p>
      <div className="visor">{url ? <img src={url} alt={`Foto ${i + 1} de ${t.titulo}`} draggable={false} onError={() => ponUrl(null)} /> : <span>{url === null ? 'Sin conexión para verla' : 'Abriendo'}</span>}</div>
      <div className="pie-c"><button onClick={fuera}>Cerrar</button><span className="pasa">{fotos.length > 1 && <><button aria-label="Anterior" onClick={() => va(-1)}><Ic n="izq" /></button><button aria-label="Siguiente" onClick={() => va(1)}><Ic n="der" /></button></>}</span>{puede ? <button onClick={() => ponQuita(true)}>Quitar</button> : <span />}</div>
      {quita && <Pregunta t="¿Quitar la foto?" texto="Dejará de verse. Queda anotado en el historial." b="Quitar" haz={() => { void opera('quitarFoto', t.id, { foto: id }); fuera(); }} cierra={() => ponQuita(false)} />}</>}
    </Pantalla>
  );
}
