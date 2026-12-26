// Notificaciones: te han nombrado y lo demás. Tocar una abre su ficha y la da por vista; si es de un aeropuerto que ya no se tiene, solo lo segundo.
import type { Aviso, TipoAviso } from '../../../comun/avisos.ts';
import { momentoCorto } from '../../../comun/fechas.ts';
import { pide } from '../../api.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { lee, pon, trabajo, useEstado, type Estado } from '../../nucleo.ts';
import { Cajon, cierraHoja, ListaLarga, Opt, Subt, Trozos, Vacio } from '../../piezas.tsx';
import { abreEn, entraEn } from '../marco/estructura.ts';

type Con = Aviso & { id: string };
const ICONO: Record<TipoAviso, Icono> = { mencion: 'nota', asignado: 'persona', nueva: 'alerta', limite: 'calor', presupuesto: 'euro' };
const QUE: Record<TipoAviso, (a: Aviso, n?: string | false) => string> = {
  mencion: (a, n) => `${a.por} te nombra${n ? ` en ${n}` : ''}`, asignado: (_, n) => `Te asignan ${n || 'un trabajo'}`, nueva: (a) => (a.modulo === 'incidencias' ? 'Incidencia nueva' : 'Aviso nuevo'), limite: () => 'Medida fuera de límite',
  presupuesto: (a) => `Presupuesto${/^Falta/.test(a.texto) ? ':' : ''} ${a.texto.toLowerCase()}`,
};
/** Las que se enseñan y se cuentan. «Te asignan» algo que ya se ha quitado a quien lo mira (se repartió y se deshizo) no sale; de lo que no está cargado responde `sigueMio`, y mientras no se sepa, sale. */
export const avisosDe = (s: Estado, l: Con[] = s.avisos) => l.filter((a) => { if (a.tipo !== 'asignado') return true; return a.ap === s.ap && s.crudos[a.trabajo] ? !!trabajo(a.trabajo, s)?.tecnicos[s.yo?.uid ?? ''] : s.sigueMio[a.trabajo] !== false; });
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
  const s = useEstado(), l = avisosDe(s), men = l.filter((a) => a.tipo === 'mencion'), varios = (s.yo?.aeropuertos.length ?? 0) > 1, ya = avisosDe(s, vistas).filter((a) => !l.some((x) => x.id === a.id));
  // Qué pasa; lo que importa del aviso (la medida, lo que te dicen) y dónde; y, debajo, cuándo y quién, que no se corta nunca.
  const una = (a: Con, nuevo: boolean) => {
    const n = a.ap === s.ap && trabajo(a.trabajo, s)?.numero, que = QUE[a.tipo](a, n), men = a.tipo === 'mencion', suelto = men || a.tipo === 'limite', texto = a.tipo === 'presupuesto' || a.texto === que ? '' : a.texto, donde = [!men && a.tipo !== 'asignado' && n, a.titulo];
    return <Opt key={a.id} i={ICONO[a.tipo]} t={que} s={<>{suelto && texto && <span className="dosl" title={texto}>{texto}</span>}<Trozos l={suelto ? donde : [...donde, texto]} /><Trozos l={[momentoCorto(a.en), (varios || a.ap !== s.ap) && (s.aeropuertos[a.ap]?.nombre ?? a.ap), !men && a.por]} /></>} crece nuevo={nuevo} haz={() => { if (!entraEn(a.ap)) return limpia([a.id]); cierraHoja(); abreEn(a.ap, a.trabajo, a.tipo === 'presupuesto' ? 'economica' : 'ejecucion'); }} />;
  };
  const grupo = (t: string, x: Con[], nuevo = true) => x.length > 0 && <><Subt t={t} {...(nuevo && { n: x.length })} /><ListaLarga l={x} c="filas avs" nombre={t}>{(a) => una(a, nuevo)}</ListaLarga></>;
  return (
    <Cajon t="Notificaciones" c="avisos" i="campana" sub={l.length ? `${l.length} sin ver` : 'Todo visto'} cierra={cierra} {...(l.length && { pie: <button type="button" className="b2 ancho-t" onClick={(e) => { e.currentTarget.closest<HTMLElement>('.cajon')?.focus(); limpia(s.avisos.map((a) => a.id)); }}><Ic n="ok" />Marcar todo como visto</button> })}>
      {!l.length && <Vacio i="campana" t="Estás al día">Aquí sale cuando te nombran, te asignan algo o pasa algo que te toca.</Vacio>}
      {grupo('Te han nombrado', men)}{grupo(men.length ? 'Lo demás' : 'Sin ver', l.filter((a) => a.tipo !== 'mencion'))}{grupo('Vistas', ya, false)}
    </Cajon>
  );
}
