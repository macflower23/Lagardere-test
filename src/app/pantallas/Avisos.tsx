import { useState } from 'react';
import { AVISO, AVISOS, type TipoAviso } from '../../comun/avisos.ts';
import { momentoCorto } from '../../comun/fechas.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { ficha, lee, pon, ponAp, useEstado } from '../nucleo.ts';
import { Hoja, Vacio } from '../piezas.tsx';
import { abre } from '../ruta.ts';
import { mandaYa } from '../vivo.ts';
import { pide } from '../api.ts';

const ICONO: Record<TipoAviso, Icono> = { mencion: 'nota', asignado: 'persona', nueva: 'lista', limite: 'alerta', presupuesto: 'euro' };
const QUE: Record<TipoAviso, string> = { mencion: 'te ha nombrado', asignado: 'te ha asignado', nueva: 'avisa de algo', limite: 'anotó una medida fuera de límite', presupuesto: 'ha cambiado un presupuesto' };
/** Al momento en la pantalla y, por detrás, en el servidor. Si falla, vuelven a salir. */
function limpia(ids: string[]) {
  if (!ids.length) return;
  pon({ avisos: lee().avisos.filter((a) => !ids.includes(a.id)) });
  void pide('avisos/limpiar', { ids }).catch(() => {});
}
/** Abrir el trabajo es haberse enterado. */
export const limpiaDe = (trabajo: string) => limpia(lee().avisos.filter((a) => a.trabajo === trabajo).map((a) => a.id));

export function Campana() {
  const s = useEstado(), [ver, ponVer] = useState(false), n = s.avisos.length;
  return (
    <><button className="campana" onClick={() => ponVer(true)} aria-label={n ? `${n} avisos sin ver` : 'Avisos'}><Ic n="campana" />{n > 0 && <i>{n > 9 ? '9+' : n}</i>}</button>
      {ver && <Hoja t="Avisos" sub={n ? `${n} sin ver` : undefined} cierra={() => ponVer(false)} pie={n > 0 ? <button className="b2" onClick={() => limpia(s.avisos.map((a) => a.id))}><Ic n="ok" />Marcar todo como visto</button> : undefined}>
        {!n ? <Vacio i="campana" t="Estás al día">Aquí sale cuando te nombran, te asignan algo o pasa algo que te toca.</Vacio>
          : <ul className="docs avs">{s.avisos.map((a) => <li key={a.id}><button onClick={() => { ponVer(false); if (a.ap !== s.ap) ponAp(a.ap); abre(a.trabajo); }}><Tile n={ICONO[a.tipo]} c="p" /><strong>{a.titulo}</strong><span>{a.por} {QUE[a.tipo]}{a.texto && `: ${a.texto}`}</span><time>{momentoCorto(a.en)}{(s.yo?.aeropuertos.length ?? 0) > 1 && ` · ${a.ap}`}</time></button></li>)}</ul>}
      </Hoja>}</>
  );
}
export function PreferenciasAvisos() {
  const s = useEstado(), m = ficha(s), no = m?.sinAviso ?? [], [va, ponVa] = useState(false), l = AVISOS.filter((k) => (k === 'presupuesto' ? m?.permisos.includes('importes') : k === 'nueva' || k === 'limite' ? m?.permisos.includes('planificar') : true));
  return <ul className="casillas">{l.map((k) => <li key={k}><label><input type="checkbox" disabled={va} checked={!no.includes(k)} onChange={async (e) => { const sinAviso = e.target.checked ? no.filter((x) => x !== k) : [...no, k]; ponVa(true); await mandaYa('avisos/preferencias', { sinAviso }); ponVa(false); }} /><span>{AVISO[k]}</span></label></li>)}</ul>;
}
