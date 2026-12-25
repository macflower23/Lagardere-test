import { useEffect, useState } from 'react';
import { leeSitio, ponSitio } from '../../../comun/geo.ts';
import { Ic } from '../../iconos.tsx';
import { Mapa, useSitio } from '../../Mapa.tsx';
import { di, useEstado, zonas } from '../../nucleo.ts';
import { Pantalla } from '../../piezas.tsx';

/** Tocar el plano para decir dónde está algo. */
export function PonPunto({ v, pon, cierra }: { v: string; pon: (v: string) => void; cierra: () => void }) {
  const s = useEstado(), [p, ponP] = useState(v ? leeSitio(v) : null), [mira, ponMira] = useState(false), yo = useSitio(mira);
  useEffect(() => { if (yo.mal) { di(yo.mal, 'alerta'); ponMira(false); } }, [yo.mal]);
  const m = p && 0.0012;
  return (
    <Pantalla c="plena" t="Marcar el sitio en el plano" cierra={cierra}>{(fuera) => <>
      <header><div><h1>Marcar el sitio</h1><p aria-live="polite">{p ? 'Marcado. Toca otra vez para corregirlo' : 'Toca dónde está'}<span className="solo-o" aria-hidden="true">. Con teclado, flechas e Intro</span></p></div><button className="cierra" aria-label="Cerrar" onClick={fuera}><Ic n="x" /></button></header>
      <Mapa zonas={zonas(s) ?? []} aqui="marca el sitio" toca={(_, q) => ponP(q)} yo={yo.v} encuadra={yo.v ? { k: 'yo', puntos: [yo.v.sitio.lat - 0.0015, yo.v.sitio.lng - 0.0015, yo.v.sitio.lat + 0.0015, yo.v.sitio.lng + 0.0015] } : m && v ? { k: 'punto', puntos: [p.lat - m, p.lng - m, p.lat + m, p.lng + m] } : null} pines={p ? [{ id: 'p', sitio: p, i: 'lugar', c: '#fff', t: 'Sitio marcado' }] : []} />
      <footer><div className="dos"><button className="b2" aria-pressed={mira} onClick={() => ponMira(!mira)}><Ic n="mira" />Dónde estoy</button><button className="b1" disabled={!p} onClick={() => { pon(ponSitio(p!)); fuera(); }}><Ic n="ok" />Poner aquí</button></div></footer></>}
    </Pantalla>
  );
}
