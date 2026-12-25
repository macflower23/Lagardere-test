// Notificaciones: te han nombrado y lo demás. Tocar una abre su ficha y la da por vista.
import type { Aviso, TipoAviso } from '../../../comun/avisos.ts';
import { momentoCorto } from '../../../comun/fechas.ts';
import { pide } from '../../api.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { lee, pon, trabajo, useEstado } from '../../nucleo.ts';
import { Cajon, cierraHoja, ListaLarga, Opt, Subt, Vacio } from '../../piezas.tsx';
import { abreEn } from '../marco/estructura.ts';

type Con = Aviso & { id: string };
const ICONO: Record<TipoAviso, Icono> = { mencion: 'nota', asignado: 'persona', nueva: 'alerta', limite: 'calor', presupuesto: 'euro' };
const QUE: Record<TipoAviso, (a: Aviso, n?: string | false) => string> = {
  mencion: (a, n) => `${a.por} te nombra${n ? ` en ${n}` : ''}`, asignado: (_, n) => `Te asignan ${n || 'un trabajo'}`, nueva: (a) => (a.modulo === 'incidencias' ? 'Incidencia nueva' : 'Aviso nuevo'), limite: () => 'Medida fuera de límite',
  presupuesto: (a) => `Presupuesto${/^Falta/.test(a.texto) ? ':' : ''} ${a.texto.toLowerCase()}`,
};
/** Las vistas desde que se abrió la app. El servidor no las guarda: lo que pasó sigue en el historial de cada trabajo. */
let vistas: Con[] = [];
/** Al momento en la pantalla y, por detrás, en el servidor. Si falla, vuelven a salir. */
function limpia(ids: string[]) {
  if (!ids.length) return;
  vistas = [...lee().avisos.filter((a) => ids.includes(a.id)), ...vistas.filter((a) => !ids.includes(a.id))].slice(0, 20);
  pon({ avisos: lee().avisos.filter((a) => !ids.includes(a.id)) });
  void pide('avisos/limpiar', { ids }).catch(() => {});
}
/** Abrir el trabajo es haberse enterado. */
export const limpiaDe = (id: string) => limpia(lee().avisos.filter((a) => a.trabajo === id).map((a) => a.id));

export function Notificaciones({ cierra }: { cierra: () => void }) {
  const s = useEstado(), l = s.avisos, varios = (s.yo?.aeropuertos.length ?? 0) > 1, ya = vistas.filter((a) => !l.some((x) => x.id === a.id));
  // Lo que pasa; dónde; y, debajo, cuándo y quién, que no se corta nunca.
  const una = (a: Con, nuevo: boolean) => {
    const n = a.ap === s.ap && trabajo(a.trabajo, s)?.numero, que = QUE[a.tipo](a, n), titulo = [a.tipo !== 'mencion' && a.tipo !== 'asignado' && n, a.titulo].filter(Boolean).join(' · '), otra = a.tipo === 'presupuesto' || a.texto === que ? '' : a.texto, dice = (a.tipo === 'mencion' ? [otra, titulo] : [titulo, otra]).filter(Boolean).join(' · ');
    return <Opt key={a.id} i={ICONO[a.tipo]} t={que} s={<><span className="dosl" title={dice}>{dice}</span><span className="una">{[momentoCorto(a.en), varios && (s.aeropuertos[a.ap]?.nombre ?? a.ap), a.tipo !== 'mencion' && a.por].filter(Boolean).join(' · ')}</span></>} crece nuevo={nuevo} haz={() => { cierraHoja(); abreEn(a.ap, a.trabajo, a.tipo === 'presupuesto' ? 'economica' : 'ejecucion'); }} />;
  };
  const grupo = (t: string, x: Con[], nuevo = true) => x.length > 0 && <><Subt t={t} {...(nuevo && { n: x.length })} /><ListaLarga l={x} c="filas avs" nombre={t}>{(a) => una(a, nuevo)}</ListaLarga></>;
  return (
    <Cajon t="Notificaciones" c="avisos" i="campana" sub={l.length ? `${l.length} sin ver` : 'Todo visto'} cierra={cierra} {...(l.length && { pie: <button type="button" className="b2 ancho-t" onClick={(e) => { e.currentTarget.closest<HTMLElement>('.cajon')?.focus(); limpia(l.map((a) => a.id)); }}><Ic n="ok" />Marcar todo como visto</button> })}>
      {!l.length && <Vacio i="campana" t="Estás al día">Aquí sale cuando te nombran, te asignan algo o pasa algo que te toca.</Vacio>}
      {grupo('Te han nombrado', l.filter((a) => a.tipo === 'mencion'))}{grupo('Lo demás', l.filter((a) => a.tipo !== 'mencion'))}{grupo('Vistas', ya, false)}
    </Cajon>
  );
}
