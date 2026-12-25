// Buscador general: Ctrl K. Busca en lo que ya está cargado y, si se escribe un número exacto, en todo.
import { useState } from 'react';
import { enCorto } from '../../../comun/fechas.ts';
import { MODULO, MODULOS } from '../../../comun/permisos.ts';
import { NIVEL, situa } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, trabajos, useEstado, zonas, type Vista } from '../../nucleo.ts';
import { cierraHoja, Hoja, llano, Nadie, oficio, Opt, situacion, Subt } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { usePorNumero } from '../../vivo.ts';
import { coincide, lleva } from '../comun.tsx';

const MAX = 6;
export function Buscador({ cierra }: { cierra: () => void }) {
  const s = useEstado(), [q, pon] = useState(''), mods = ficha(s)?.modulos ?? [], viejas = usePorNumero(q, mods), k = q.trim(), hay = k.length > 1, T = !hay ? [] : [...new Map([...viejas.filter((t) => !t.baja), ...trabajos(s).filter((t) => coincide(t, k))].map((t) => [t.id, t])).values()].sort((a, b) => Number(b.abierto) - Number(a.abierto) || b.previsto.localeCompare(a.previsto));
  const Z = hay ? (zonas(s) ?? []).filter((z) => llano(`${z.codigo} ${z.nombre}`).includes(llano(k))) : [], L = new Map<string, Vista[]>();
  if (hay) for (const t of trabajos(s)) if (t.lugar && llano(t.lugar).includes(llano(k))) L.set(t.lugar, [...(L.get(t.lugar) ?? []), t]);
  const va = (f: () => void) => { cierraHoja(); f(); }, n = T.length + Z.length + L.size;
  return (
    <Hoja t="Buscar" c="ancha auto" cierra={cierra}><div className="buscador" onKeyDown={(e) => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const l = [...e.currentTarget.querySelectorAll<HTMLElement>('input,.opt')], x = l[l.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)]; if (x) { e.preventDefault(); x.focus(); } }}>
      <label className="campo con"><Ic n="buscar" /><input type="search" autoFocus placeholder="Número, trabajo o lugar" aria-label="Buscar" autoComplete="off" value={q} onChange={(e) => pon(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && T[0]) va(() => abre(T[0]!.id)); }} /></label>
      <p className="sr" role="status">{hay ? `${n} ${n === 1 ? 'resultado' : 'resultados'}` : ''}</p>
      {!hay ? <Nadie>Escribe dos letras o un número</Nadie> : !n ? <Nadie>Nada coincide con «{k}»</Nadie> : <>
        {MODULOS.map((m) => { const l = T.filter((t) => t.modulo === m); return l.length > 0 && <div key={m}><Subt t={MODULO[m].nombre} n={l.length} /><div className="filas">{l.slice(0, MAX).map((t) => { const e = situacion(t, s.hoy, true); return <Opt key={t.id} i={oficio(t)} t={t.titulo} s={[t.numero, t.lugar, e[2], t.abierto && !t.sinFecha && enCorto(t.previsto)].filter(Boolean).join(' · ')} k={e[1] === 'rojo' ? 'rojo' : undefined} haz={() => va(() => abre(t.id))} />; })}</div></div>; })}
        {Z.length > 0 && <><Subt t="Zonas" n={Z.length} /><div className="filas">{Z.slice(0, MAX).map((z) => <Opt key={z.id} i="mapa" t={`${z.codigo} ${z.nombre}`} s={NIVEL[situa(z, s.hoy, s.cfgVeg).nivel].nombre} haz={() => va(() => abre(`z:${z.id}`))} />)}</div></>}
        {L.size > 0 && <><Subt t="Lugares" n={L.size} /><div className="filas">{[...L].slice(0, MAX).map(([x, l]) => <Opt key={x} i="lugar" t={x} s={`${l.length} ${l.length === 1 ? 'trabajo' : 'trabajos'}`} haz={() => { const m = l.some((t) => t.modulo === 'incidencias') ? 'incidencias' : l.some((t) => t.modulo === 'preventivos') ? 'preventivos' : ''; if (m) va(() => lleva(m, { q: x })); else pon(x); }} />)}</div></>}</>}</div>
    </Hoja>
  );
}
