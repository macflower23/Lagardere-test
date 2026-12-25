// Las fotos de una actuación y el botón de añadir.
import { useEffect, useState } from 'react';
import { enCorto, horaDe } from '../../../comun/fechas.ts';
import { fotosDe } from '../../../comun/operaciones.ts';
import type { Foto as FotoT } from '../../../comun/tipos.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import type { Vista } from '../../nucleo.ts';
import { Apt } from '../../piezas.tsx';

/** `t`: el trabajo. Sin conexión lo dice en su hueco. */
export function Foto({ t, f, abre, n }: { t: string; f: FotoT; abre?: () => void; n: number }) {
  const [url, pon] = useState<string | null | undefined>(undefined);
  useEffect(() => { let vive = true; void direccion(t, f.archivo).then((u) => vive && pon(u)); return () => { vive = false; }; }, [t, f.archivo]);
  const en = f.movil ?? f.en;
  return <button type="button" className="foto" onClick={abre} aria-label={`Ver la foto ${n}`}>{url ? <><img src={url} alt="" onError={() => pon(null)} />{en && <time dateTime={en} title={enCorto(en.slice(0, 10))}>{horaDe(en)}</time>}</> : <span>{url === null ? 'Sin conexión para verla' : ''}</span>}</button>;
}
/** Botón discontinuo de añadir: mismo tamaño que una foto. */
export const Mete = ({ haz, t = 'Añadir', i = 'foto', aria, pto }: { haz: () => void; t?: string; i?: 'foto' | 'x' | 'mas'; aria?: string; pto?: string }) => <button type="button" className={`mete${i === 'x' ? ' sin' : ''}`} aria-label={aria} data-pto={pto} onClick={haz}><Ic n={i} />{t}</button>;
/** Las que no son de una pregunta. `sin`: abre el motivo de no hacer ninguna. */
export function Fotos({ t, fijo, trab, camara, ver, sin }: { t: Vista; fijo: boolean; trab: boolean; camara: () => void; ver: (i: number) => void; sin: () => void }) {
  const l = fotosDe(t), sueltas = l.filter(([, x]) => !x.bloque).length, puede = !sueltas && !t.sinFoto && !fijo && !(t.labor && t.fotoOpcional);
  return (
    <Apt i="foto" t={t.bloques.some((b) => b.clase === 'foto' && !b.oculto) ? 'Más fotos' : 'Fotos'} n={sueltas || ''}>
      {(sueltas > 0 || trab) && <div className="fotos">{trab && <Mete haz={camara} />}{puede && <Mete haz={sin} t="Sin foto" i="x" />}{l.map(([k, x], i) => !x.bloque && <Foto key={k} t={t.id} f={x} n={i + 1} abre={() => ver(i)} />)}</div>}
      {!sueltas && (t.sinFoto ? <p>Sin foto: {t.sinFoto}</p> : !trab && <p className="t-mut">Sin foto.</p>)}
    </Apt>
  );
}
