// Configuración › Series: lo que se repite solo.
import { useState } from 'react';
import { enCorto } from '../../../comun/fechas.ts';
import type { Serie } from '../../../comun/series.ts';
import { Ic } from '../../iconos.tsx';
import { Busca, Fallida, flechas, Hueco, llano, NoCoincide, Nota, Quien, Vacio } from '../../piezas.tsx';
import { usaCrear } from '../marco/Crear.tsx';
import { FormTrabajo } from '../ficha/FormTrabajo.tsx';
import { iconoDe, useMantenimientos } from './datos.ts';
import { HojaSerie, lineaSerie } from './Repetir.tsx';

export function Series() {
  const { S, T, de, nombre, listo, mal, mods } = useMantenimientos(), [se, ponSe] = useState<Serie | null>(null), [q, ponQ] = useState(''), [alta, ponAlta] = useState(false), quien = (x: Serie) => Object.values(x.tecnicos).join(', '), corto = (x: Serie) => { const l = Object.values(x.tecnicos); return l.length > 1 ? l.map((n) => n.split(' ')[0]).join(', ') : (l[0] ?? ''); }, donde = (x: Serie) => x.lugar || de(x.tipo)?.lugar || '', nueva = () => ponAlta(true);
  const V = S.filter((x) => llano(`${nombre(x)} ${quien(x) || 'sin tecnico'} ${donde(x)} ${lineaSerie(x)}`).includes(llano(q.trim()))).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es') || a.desde.localeCompare(b.desde)), hay = T.some((t) => t.activo);
  usaCrear(hay ? [{ i: 'repite', t: 'Nueva serie', s: 'Con una ficha y cada cuánto toca', haz: nueva }] : []);
  return (
    <><Nota i="info">Cada cuánto toca cada mantenimiento, quién lo hace y desde cuándo.</Nota>
      {mal ? <Fallida t="No se han podido cargar las series" /> : !listo ? <Hueco altos={[68, ...Array(7).fill(76)]} /> : <><Busca hay={V.length} v={q} pon={ponQ} que="Buscar serie…" />
        {V.length > 0 && <div className="lista" role="group" aria-label="Series" onKeyDown={flechas}>{V.map((x) => <button type="button" className="per mt-per mt-ser" key={x.id} data-k={x.id} onClick={() => ponSe(x)}><span className="gi"><Ic n={iconoDe(de(x.tipo)?.nombre ?? nombre(x))} /></span><span className="mt-t"><b className="una">{nombre(x)}</b><small className="una" title={lineaSerie(x)}>{lineaSerie(x)}</small></span><span className="mt-col">Desde el {enCorto(x.desde)}</span><span className="mods" title={quien(x)}><Quien>{corto(x)}</Quien></span><Ic n="der" /></button>)}</div>}
        {!V.length && (q ? <NoCoincide quita={() => ponQ('')} /> : <Vacio i="repite" t="No hay series en marcha" {...(hay && { b: 'Crear la primera', haz: nueva })}>{hay ? 'Una serie repite un mantenimiento cada día, cada semana o cada mes.' : 'Crea antes una ficha: la serie dice cada cuánto se repite.'}</Vacio>)}</>}
      {alta && <FormTrabajo serie mod={mods.includes('preventivos') ? 'preventivos' : mods[0]!} clase="tipo" cierra={() => ponAlta(false)} />}
      {se && de(se.tipo) && <HojaSerie serie={se} tipo={de(se.tipo)!} cierra={() => ponSe(null)} />}</>
  );
}
