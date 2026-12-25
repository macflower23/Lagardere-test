// Notificaciones: te han nombrado y lo demás. Tocar una abre su ficha y la da por vista.
import type { Aviso, TipoAviso } from '../../../comun/avisos.ts';
import { momentoCorto } from '../../../comun/fechas.ts';
import { pide } from '../../api.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { lee, pon, ponAp, useEstado } from '../../nucleo.ts';
import { Cajon, cierraHoja, Opt, Subt, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';

const ICONO: Record<TipoAviso, Icono> = { mencion: 'nota', asignado: 'persona', nueva: 'alerta', limite: 'calor', presupuesto: 'euro' };
const QUE: Record<TipoAviso, string> = { mencion: 'te ha nombrado', asignado: 'te ha asignado', nueva: 'avisa de algo', limite: 'anotó una medida fuera de límite', presupuesto: 'ha cambiado un presupuesto' };
/** Al momento en la pantalla y, por detrás, en el servidor. Si falla, vuelven a salir. */
function limpia(ids: string[]) {
  if (!ids.length) return;
  pon({ avisos: lee().avisos.filter((a) => !ids.includes(a.id)) });
  void pide('avisos/limpiar', { ids }).catch(() => {});
}
/** Abrir el trabajo es haberse enterado. */
export const limpiaDe = (trabajo: string) => limpia(lee().avisos.filter((a) => a.trabajo === trabajo).map((a) => a.id));

export function Notificaciones({ cierra }: { cierra: () => void }) {
  const s = useEstado(), l = s.avisos, varios = (s.yo?.aeropuertos.length ?? 0) > 1;
  const Uno = ({ a }: { a: Aviso & { id: string } }) => <Opt i={ICONO[a.tipo]} t={a.titulo} s={`${a.por} ${QUE[a.tipo]}${a.texto ? `: ${a.texto}` : ''} · ${momentoCorto(a.en)}${varios ? ` · ${s.aeropuertos[a.ap]?.nombre ?? a.ap}` : ''}`} crece nuevo haz={() => { cierraHoja(); if (a.ap !== s.ap) ponAp(a.ap); abre(a.trabajo, a.tipo === 'presupuesto' ? 'economica' : 'ejecucion'); }} />;
  const grupo = (t: string, x: typeof l) => x.length > 0 && <><Subt t={t} n={x.length} /><div className="filas">{x.map((a) => <Uno key={a.id} a={a} />)}</div></>;
  return (
    <Cajon t="Notificaciones" cierra={cierra} {...(l.length && { pie: <button type="button" className="b2 ancho-t" onClick={() => limpia(l.map((a) => a.id))}><Ic n="ok" />Marcar todo como visto</button> })}>
      {!l.length ? <Vacio i="campana" t="Estás al día">Aquí sale cuando te nombran, te asignan algo o pasa algo que te toca.</Vacio> : <>{grupo('Te han nombrado', l.filter((a) => a.tipo === 'mencion'))}{grupo('Lo demás', l.filter((a) => a.tipo !== 'mencion'))}</>}
    </Cajon>
  );
}
