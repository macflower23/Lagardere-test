// Buscador general: Ctrl K. Busca en lo que ya está cargado de este aeropuerto y, si se escribe un número exacto, también en lo antiguo.
import { useRef, useState, type ReactNode } from 'react';
import { diasEntre, enCorto } from '../../../comun/fechas.ts';
import { MODULO, MODULOS } from '../../../comun/permisos.ts';
import { NIVEL, situa } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, sinLeer, trabajos, useEstado, zonas, type Vista } from '../../nucleo.ts';
import { cierraHoja, Hoja, Hueco, ListaLarga, llano, Nadie, oficio, Opt, situacion, Subt } from '../../piezas.tsx';
import { abre, ve } from '../../ruta.ts';
import { usePorNumero } from '../../vivo.ts';
import { coincide, lleva, NoLeido } from '../comun.tsx';
import { estructura } from '../marco/estructura.ts';
import { usePendiente } from './MisTareas.tsx';

const junta = (l: Vista[], k: (t: Vista) => string | undefined) => { const m = new Map<string, Vista[]>(); for (const t of l) { const x = k(t); if (x) m.set(x, [...(m.get(x) ?? []), t]); } return [...m]; };
/** Un apartado de resultados: seis y «Ver N más». */
const Grupo = <T,>({ t, l, q, children }: { t: string; l: readonly T[]; q: string; children: (x: T) => ReactNode }) => l.length > 0 && <section aria-label={t}><Subt t={t} n={l.length} /><ListaLarga key={q} l={l} c="filas" paso={6} mas={60}>{(x, i) => <div className="fi" key={i}>{children(x)}</div>}</ListaLarga></section>;
export function Buscador({ cierra }: { cierra: () => void }) {
  const s = useEstado(), { lejos } = usePendiente(), [q, pon] = useState(''), caja = useRef<HTMLDivElement>(null), campo = useRef<HTMLInputElement>(null), viejas = usePorNumero(q, ficha(s)?.modulos ?? []), k = q.trim(), hay = k.length > 1, todos = trabajos(s), va = (f: () => void) => { cierraHoja(); f(); };
  // Primero el número exacto; luego lo abierto y, de cada cosa, lo más cercano a hoy.
  const num = k.toUpperCase(), dista = (t: Vista) => Math.abs(diasEntre(s.hoy, t.previsto));
  const T = !hay ? [] : [...new Map([...viejas.filter((t) => !t.baja), ...todos.filter((t) => coincide(t, k))].map((t) => [t.id, t])).values()].sort((a, b) => Number(b.numero === num) - Number(a.numero === num) || Number(b.abierto) - Number(a.abierto) || dista(a) - dista(b)), con = (t: string) => llano(t).includes(llano(k));
  const subs = estructura(s).flatMap((z) => z.subs.map((x) => x.k)), Z = hay ? (zonas(s) ?? []).filter((z) => con(`${z.codigo} ${z.nombre}`)) : [], L = hay ? junta(todos, (t) => t.lugar).filter(([x]) => con(x)) : [];
  // Un mantenimiento se conoce por sus trabajos ya cargados: el buscador no pide nada más. Abre su ficha, que es de quien planifica.
  const M = hay && subs.includes('mantenimientos') ? junta(todos.filter((t) => t.modulo !== 'incidencias'), (t) => t.tipo).filter(([, l]) => con(l[0]!.categoria || l[0]!.titulo)) : [];
  const cuando = (l: Vista[]) => { const a = l.filter((t) => t.abierto && t.previsto >= s.hoy).map((t) => t.previsto).sort()[0], mal = l.filter((t) => t.abierto && t.previsto < s.hoy).length; return [mal > 0 && `${mal} sin hacer`, a && `Próximo, ${enCorto(a)}`].filter(Boolean); };
  const lugar = (x: string, l: Vista[]) => { const a = ['incidencias', 'preventivos', 'avisos'].find((p) => subs.includes(p) && l.some((t) => (p === 'avisos' ? t.modulo === 'vegetacion' : t.modulo === p))); return a ? va(() => lleva(a, { q: x })) : pon(x); };
  const n = T.length + Z.length + M.length + L.length, teclas = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    const l = [...caja.current!.querySelectorAll<HTMLElement>('input,.opt')], x = l[l.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)];
    if (x) { e.preventDefault(); x.focus(); }
  };
  return (
    <Hoja t="Buscar" c="ancha auto" cierra={cierra}><div className="busco" ref={caja} onKeyDown={teclas}>
      <label className={`campo${q ? ' con' : ''}`}><Ic n="buscar" /><input ref={campo} type="search" autoFocus placeholder="Número, trabajo o lugar" aria-label="Buscar" autoComplete="off" value={q} onChange={(e) => pon(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') caja.current!.querySelector<HTMLElement>('.opt')?.click(); }} />{q && <button type="button" className="limpia" aria-label="Borrar lo escrito" onClick={(e) => { e.preventDefault(); pon(''); campo.current?.focus(); }}><Ic n="x" /></button>}</label>
      <p className="sr" role="status">{sinLeer(s) ? 'No se ha podido buscar' : hay && lejos && s.carga !== 'cargando' ? `${n} ${n === 1 ? 'resultado' : 'resultados'}` : ''}</p>
      {s.carga === 'cargando' ? <Hueco altos={[64, 64, 64]} /> : sinLeer(s) ? <NoLeido t="No se ha podido buscar" fila={(t) => <Opt key={t.id} i={oficio(t)} t={t.titulo} s={['Por enviar', t.lugar]} haz={() => va(() => abre(t.id))} />} /> : !hay ? <Nadie>Escribe dos letras o un número</Nadie> : !n && !lejos ? <Hueco altos={[64, 64, 64]} /> : !n ? <Nadie>Nada coincide con «{k}» en {lejos === 'mal' ? 'lo guardado en este aparato' : (s.aeropuertos[s.ap]?.nombre ?? s.ap)}</Nadie> : <>
        {MODULOS.map((m) => <Grupo key={m} t={MODULO[m].nombre} q={k} l={T.filter((t) => t.modulo === m)}>{(t) => { const e = situacion(t, s.hoy, true); return <Opt i={oficio(t)} t={<span title={t.titulo}>{t.titulo}</span>} s={[t.numero, e[2], t.abierto && !t.sinFecha && enCorto(t.previsto), t.lugar]} k={e[1] === 'rojo' ? 'rojo' : undefined} haz={() => va(() => abre(t.id))} />; }}</Grupo>)}
        <Grupo t="Zonas" q={k} l={Z}>{(z) => { const x = NIVEL[situa(z, s.hoy, s.cfgVeg).nivel]; return <Opt i="mapa" t={`${z.codigo} ${z.nombre}`} s={z.clase === 'senal' ? 'Señal' : x.nombre} k={x.c === 'rojo' ? 'rojo' : undefined} haz={() => va(() => abre(`z:${z.id}`))} />; }}</Grupo>
        <Grupo t="Mantenimientos" q={k} l={M}>{([id, l]) => <Opt i={oficio(l[0]!)} t={l[0]!.categoria || l[0]!.titulo} s={cuando(l).length ? cuando(l) : 'Al día'} haz={() => va(() => ve('mantenimientos', `m:${id}`))} />}</Grupo>
        <Grupo t="Lugares" q={k} l={L}>{([x, l]) => <Opt i="lugar" t={x} s={`${l.length} ${l.length === 1 ? 'trabajo' : 'trabajos'}`} haz={() => lugar(x, l)} />}</Grupo></>}</div>
    </Hoja>
  );
}
