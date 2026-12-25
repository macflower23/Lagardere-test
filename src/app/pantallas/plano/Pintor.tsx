// Marcar lo desbrozado: a pantalla completa, y lo que la ficha del trabajo dice de su zona.
import { useMemo, useState } from 'react';
import { numero } from '../../../comun/dinero.ts';
import type { Dia } from '../../../comun/fechas.ts';
import { junta, mezcla, separa } from '../../../comun/geo.ts';
import { cifraZ, midePasada, todosLosCuadros, type Zona } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { Mapa, type Pinta } from '../../Mapa.tsx';
import { useEstado, zona, zonas, type Vista } from '../../nucleo.ts';
import { Apt, Campo, Elegir, Nadie, Pantalla, Seg } from '../../piezas.tsx';
import { abreZona, haceDias, pintaCeldas, recientes } from './labor.ts';

const parte = (m2: number, total: number) => (total ? Math.round((m2 / total) * 100) : 0);
/** Si parte de la zona se hizo hace poco: ¿se cuenta otra vez o solo lo que faltaba? */
function YaHecha({ z, r, haz, cierra }: { z: Zona; r: ReturnType<typeof recientes>; haz: (toda: boolean) => void; cierra: () => void }) {
  const falta = r.S.size < todosLosCuadros(z).length;
  return <Elegir t={falta ? 'Parte ya estaba hecha' : 'Ya estaba hecha'} texto={`${numero(midePasada(z.puntos, z.fuera, junta(r.S)).m2)} m² se hicieron ${haceDias(r.dias)}.`} ops={[...(falta ? [['Solo lo que faltaba', () => haz(false)] as [string, () => void]] : []), ['Toda otra vez', () => haz(true)]]} cierra={cierra} />;
}

/** Marcar en el plano lo desbrozado: con el dedo, borrando o la zona entera. Si se pasa por lo hecho hace poco se dice sobre el plano, sin tapar ninguna herramienta ni parar el trazo. */
export function Pintor({ t, z, dia, cierra: fin }: { t: Vista; z: Zona; dia: Dia; cierra: () => void }) {
  const s = useEstado(), bloq = useMemo(() => recientes(z, dia, s.cfgVeg.freno, t.id), [z, dia]), [S] = useState(() => new Set(t.pasada?.forma === z.forma ? separa(t.pasada.celdas) : [])), [n, ponN] = useState(0), [con, ponCon] = useState<Pinta['con']>('pinta'), [igual, ponIgual] = useState(false), [pregunta, ponPregunta] = useState(false), [va, ponVa] = useState(false), [freno, ponFreno] = useState(false);
  const nada = useMemo(() => new Set<string>(), []), B = igual ? nada : bloq.S, m = midePasada(z.puntos, z.fuera, junta(S)), todas = todosLosCuadros(z), [inicio] = useState(() => junta(S));
  const cambia = (ks: string[], pon: boolean) => {
    for (const k of ks) {
      if (pon && B.has(k)) { ponFreno(true); continue; }
      if (pon) S.add(k); else S.delete(k);
    }
    ponN((x) => x + 1);
  };
  const toda = (todo: boolean) => { if (todo) ponIgual(true); S.clear(); for (const k of todas) if (todo || !bloq.S.has(k)) S.add(k); ponN(n + 1); };
  const guarda = async () => { ponVa(true); const ya = t.pasada?.forma === z.forma ? t.pasada.celdas : ''; if (await pintaCeldas(t, z, separa(mezcla(inicio, junta(S), ya)))) fin(); else ponVa(false); };
  return (
    <Pantalla c="plena" t={`Marcar lo desbrozado en ${z.nombre}`} cierra={fin} sucia={junta(S) !== inicio && !va} aviso="Lo que has marcado se pierde.">{(fuera) => <>
      <header><div><h1>{z.codigo} {z.nombre}</h1><p>{con === 'pinta' ? 'Pasa el dedo por lo desbrozado' : con === 'borra' ? 'Pasa el dedo por lo que sobra' : 'Arrastra para mover el plano'}{con !== 'mueve' && <span className="solo-o" aria-hidden="true">. Con teclado, flechas e Intro</span>}</p></div><button type="button" className="cierra" aria-label="Cerrar" onClick={fuera}><Ic n="x" /></button></header>
      <Mapa zonas={zonas(s) ?? []} sel={z.id} encuadra={{ k: z.id, puntos: z.puntos }} nombre={z.nombre} pinta={{ zona: z, S, bloq: B, con, cambia }}><p className="clave-m"><span><i className="si" />Marcado</span>{B.size > 0 && <span><i className="ya" />Hecho hace poco</span>}</p>{freno && B.size > 0 && <p className="freno" role="status"><Ic n="info" /><span>Eso se hizo {haceDias(bloq.dias)}</span><button type="button" onClick={() => { ponIgual(true); (document.querySelector('.plena .mapa') as HTMLElement | null)?.focus(); }}>Pintarlo igual</button></p>}</Mapa>
      <footer><div className="pinc"><Seg nombre="Herramienta" v={con} pon={ponCon} ops={[['pinta', <><Ic n="pincel" />Pintar</>], ['borra', <><Ic n="goma" />Borrar</>], ['mueve', <><Ic n="mano" />Mover</>]]} /><button type="button" className="b2" onClick={() => (bloq.S.size ? ponPregunta(true) : toda(true))}>Toda la zona</button></div>
        <div className="cuanto"><p role="status"><b>{parte(m.m2, m.total)} %</b> · {numero(m.m2)} m²</p><button type="button" className="b1" disabled={(!S.size && !t.pasada) || va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button></div></footer>
      {pregunta && <YaHecha z={z} r={bloq} haz={toda} cierra={() => ponPregunta(false)} />}</>}
    </Pantalla>
  );
}

/** Lo que dice la ficha de un trabajo sobre su zona: el plano, cuánto se ha hecho y el día. */
export function EnZona({ t, fijo, dia, ponDia }: { t: Vista; fijo: boolean; dia: Dia; ponDia: (d: Dia) => void }) {
  const s = useEstado(), z = zona(t.zonaId!, s), [pinta, ponPinta] = useState(false), [pregunta, ponPregunta] = useState(false), P = useMemo(() => new Set(t.pasada && z && t.pasada.forma === z.forma ? separa(t.pasada.celdas) : []), [t.pasada, z?.forma]);
  if (!z) return <Apt i="mapa" t="Zona"><Nadie>{s.zonas ? 'Esta zona ya no está en el plano' : 'Cargando el plano'}</Nadie></Apt>;
  const r = recientes(z, dia, s.cfgVeg.freno, t.id), des = t.labor === 'desbroce', p = t.pasada, pinto = des && !fijo, pon = (toda: boolean) => void pintaCeldas(t, z, todosLosCuadros(z).filter((k) => toda || !r.S.has(k)));
  return (
    <Apt i="mapa" t={`${z.codigo} ${z.nombre}`} n={des && p ? `${parte(p.m2, p.total)} %` : undefined}>
      <button type="button" className="mini" onClick={() => (pinto ? ponPinta(true) : abreZona(z.id))} aria-label={pinto ? 'Marcar lo desbrozado en el plano' : `Ver ${z.nombre}`}><Mapa quieto zonas={(zonas(s) ?? []).filter((x) => x.clase !== 'senal')} sel={z.id} nombres={false} encuadra={{ k: z.id, puntos: z.puntos }} {...(des && { pinta: { zona: z, S: P, bloq: r.S, con: 'mueve' as const, cambia: () => {} } })} /></button>
      {(des || z.clase === 'vallado') && <p className="hecho-z">{des ? (p ? <><b>{numero(p.m2)} m²</b> de {numero(p.total)} desbrozados</> : `Sin marcar · ${cifraZ(z, z.medida)}`) : `${cifraZ(z, z.medida)} de vallado`}</p>}
      {pinto && <div className="dos junto"><button type="button" className="b2" onClick={() => (r.S.size ? ponPregunta(true) : pon(true))}><Ic n="ok" />Toda la zona</button><button type="button" className="b2" onClick={() => ponPinta(true)}><Ic n="pincel" />Marcar parte</button></div>}
      {t.abierto && !fijo && <Campo t="Día en que se hizo">{(id) => <input id={id} type="date" max={s.hoy} value={dia} onChange={(e) => e.target.value && e.target.value <= s.hoy && ponDia(e.target.value)} />}</Campo>}
      {pinta && <Pintor t={t} z={z} dia={dia} cierra={() => ponPinta(false)} />}
      {pregunta && <YaHecha z={z} r={r} haz={pon} cierra={() => ponPregunta(false)} />}
    </Apt>
  );
}
