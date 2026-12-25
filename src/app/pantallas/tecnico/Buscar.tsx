// Técnico › Buscar: entre los abiertos y los cerrados esta semana. Un número se busca en todos.
import { ficha, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Busca, ListaLarga, useRecuerdo, Vacio } from '../../piezas.tsx';
import { Ic } from '../../iconos.tsx';
import { consulta } from '../../ruta.ts';
import { usePorNumero } from '../../vivo.ts';
import { coincide } from '../comun.tsx';
import { buscaEnHistorico } from '../informes/Historico.tsx';
import { Tarjeta } from './Tarjeta.tsx';
import { Red, Titulo } from './Titulo.tsx';

/** Primero lo que sigue abierto, por fecha. De lo cerrado, lo último. */
const orden = (a: Vista, b: Vista) => Number(b.abierto) - Number(a.abierto) || a.previsto.localeCompare(b.previsto) * (a.abierto ? 1 : -1) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es');
export function Buscar() {
  const s = useEstado(), [q, pon] = useRecuerdo('buscar', ''), mods = ficha(s)?.modulos ?? [], viejos = usePorNumero(q, mods), k = q.trim(), hay = k.length > 1;
  const L = hay ? [...new Map([...viejos.filter((t) => !t.baja), ...trabajos(s).filter((t) => coincide(t, k))].map((t) => [t.id, t])).values()].sort(orden) : [], n = L.length;
  const mas = hay && mods[0] && s.enLinea && <button type="button" className="b2 ancho-b" onClick={() => { buscaEnHistorico(s.ap, mods.length > 1 ? '' : mods[0]!, k, s.hoy); consulta('historico'); }}><Ic n="libro" />Buscar en el último año</button>;
  return (
    <><Titulo t="Buscar" {...(n && { s: n === 1 ? '1 trabajo' : `${n} trabajos` })} /><p className="sr" role="status">{hay ? (n ? `${n} ${n === 1 ? 'trabajo' : 'trabajos'}` : 'Ningún trabajo coincide') : ''}</p><Red />
      <Busca foco={!q} v={q} pon={pon} que="Número, trabajo o lugar" />
      {n ? <><ListaLarga l={L} clave={`busca|${k}`} paso={40}>{(t) => <Tarjeta key={t.id} t={t} entero />}</ListaLarga>{mas}</>
        : !hay ? <Vacio i="buscar" t="Busca un trabajo">Busca entre los abiertos y los cerrados esta semana. El número exacto se busca en todos.</Vacio>
          : <><Vacio i="buscar" t="Ningún trabajo coincide">{s.enLinea ? 'Prueba con otra palabra o busca más atrás.' : 'Sin conexión solo se busca en lo que lleva este móvil.'}</Vacio>{mas}</>}</>
  );
}
