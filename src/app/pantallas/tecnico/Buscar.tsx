// Técnico › Buscar: entre los abiertos y los cerrados esta semana. Un número se busca en todos.
import { useState } from 'react';
import { ficha, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Busca, Nadie } from '../../piezas.tsx';
import { Ic } from '../../iconos.tsx';
import { ve } from '../../ruta.ts';
import { usePorNumero } from '../../vivo.ts';
import { coincide } from '../comun.tsx';
import { buscaEnHistorico } from '../informes/Historico.tsx';
import { Tarjeta } from './Tarjeta.tsx';

const orden = (a: Vista, b: Vista) => a.previsto.localeCompare(b.previsto) || (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es');
export function Buscar() {
  const s = useEstado(), [q, pon] = useState(''), mods = ficha(s)?.modulos ?? [], viejos = usePorNumero(q, mods), corto = q.trim().length < 2, L = corto ? [] : [...new Map([...viejos.filter((t) => !t.baja), ...trabajos(s).filter((t) => coincide(t, q))].map((t) => [t.id, t])).values()].sort(orden).slice(0, 40);
  return (
    <><div className="hoyt"><div><h1>Buscar</h1><p>{s.aeropuertos[s.ap]?.nombre}</p></div></div>
      <Busca foco v={q} pon={pon} que="Número, trabajo o lugar" />
      {L.length ? <div className="lista">{L.map((t) => <Tarjeta key={t.id} t={t} entero />)}</div> : <Nadie>{corto ? 'Busca entre los abiertos y los cerrados esta semana' : 'Ningún trabajo coincide'}</Nadie>}
      {!corto && mods[0] && s.enLinea && <button type="button" className="b2 mas-l" onClick={() => { buscaEnHistorico(s.ap, mods[0]!, q.trim(), s.hoy); ve('historico'); }}><Ic n="libro" />Buscar en el último año</button>}</>
  );
}
