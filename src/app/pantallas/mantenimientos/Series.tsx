// Configuración › Series: lo que se repite solo.
import { useState } from 'react';
import { enCorto } from '../../../comun/fechas.ts';
import type { Serie } from '../../../comun/series.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { Busca, Fallida, HuecoPc, llano, NoCoincide, Vacio } from '../../piezas.tsx';
import { crea, usaCrear } from '../marco/Crear.tsx';
import { useMantenimientos } from './datos.ts';
import { Marca } from './Marca.tsx';
import { HojaSerie, lineaSerie } from './Repetir.tsx';

export function Series() {
  const { S, de, nombre, listo, mal, mods } = useMantenimientos(), [se, ponSe] = useState<Serie | null>(null), [q, ponQ] = useState(''), quien = (x: Serie) => Object.values(x.tecnicos).join(', '), nueva = () => crea(mods.includes('preventivos') ? 'preventivo' : 'mantenimiento');
  const V = S.filter((x) => llano(`${nombre(x)} ${quien(x)} ${x.lugar}`).includes(llano(q.trim()))).sort((a, b) => nombre(a).localeCompare(nombre(b), 'es'));
  usaCrear([{ i: 'repite', t: 'Nueva serie', s: 'Con una ficha y cada cuánto toca', haz: nueva }]);
  return (
    <>{mal ? <Fallida /> : !listo ? <HuecoPc /> : <><Busca v={q} pon={ponQ} que="Buscar serie…" />
      <div className="lista">{V.map((x) => <button type="button" className="per" key={x.id} onClick={() => ponSe(x)}><Tile n="repite" c="p" /><span className="una"><b className="una">{nombre(x)}</b><small className="una">{lineaSerie(x)} · {quien(x) || 'Sin técnico'} · desde el {enCorto(x.desde)}</small></span><Marca c={de(x.tipo)?.color} /><span className="mods" /><Ic n="der" /></button>)}</div>
      {!V.length && (q ? <NoCoincide quita={() => ponQ('')} /> : <Vacio i="repite" t="No hay series en marcha" b="Crear la primera" haz={nueva}>Una serie repite un mantenimiento cada día, cada semana o cada mes.</Vacio>)}</>}
      {se && de(se.tipo) && <HojaSerie serie={se} tipo={de(se.tipo)!} cierra={() => ponSe(null)} />}</>
  );
}
