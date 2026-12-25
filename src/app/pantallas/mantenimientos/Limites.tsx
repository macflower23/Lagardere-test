// Configuración › Límites: el mínimo y el máximo de cada medida, todos juntos.
import { useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import type { Bloque, Tipo } from '../../../comun/fichas.ts';
import { Ic } from '../../iconos.tsx';
import { di, ficha, useEstado } from '../../nucleo.ts';
import { Fallida, HuecoPc, Vacio } from '../../piezas.tsx';
import { pideD } from '../../vivo.ts';
import { sin, useMantenimientos } from './datos.ts';
import { Reglas } from '../plano/Reglas.tsx';

function Tabla({ T }: { T: Tipo[] }) {
  const L = T.filter((t) => t.activo).flatMap((t) => t.bloques.filter((b) => b.clase === 'numero').map((b) => ({ t, b }))), [e, ponE] = useState<Record<string, { min?: number | undefined; max?: number | undefined }>>({}), [va, ponVa] = useState(false), n = Object.keys(e).length;
  const de = (t: Tipo, b: Bloque) => e[`${t.id}|${b.id}`] ?? { min: b.min, max: b.max };
  const pon = (t: Tipo, b: Bloque, k: 'min' | 'max', v: number | undefined) => { const x = { ...de(t, b), [k]: v }, c = `${t.id}|${b.id}`; if (x.min === b.min && x.max === b.max) ponE(sin(e, c)); else ponE({ ...e, [c]: x }); };
  const guarda = async () => {
    ponVa(true);
    let hechos = 0; const quedan = { ...e };
    for (const t of T) {
      const suyos = Object.keys(e).filter((k) => k.startsWith(`${t.id}|`));
      if (!suyos.length) continue;
      const bloques = t.bloques.map((b) => { const x = e[`${t.id}|${b.id}`]; if (!x) return b; const { min: _, max: _m, ...r } = b; return { ...r, ...(x.min !== undefined && { min: x.min }), ...(x.max !== undefined && { max: x.max }) }; });
      const r = await pideD('tipo/guardar', { id: t.id, version: t.version, tipo: { ...t, bloques } });
      if (!r.d) { ponE(quedan); ponVa(false); return di(`${t.nombre}: ${r.mal}`, 'alerta'); }
      for (const k of suyos) delete quedan[k];
      hechos++;
    }
    ponE({}); ponVa(false); di(`Límites guardados en ${hechos} ${hechos === 1 ? 'ficha' : 'fichas'}`);
  };
  if (!L.length) return <Vacio i="calor" t="Ninguna medida">Cuando una ficha pida un número, aquí se le ponen los límites.</Vacio>;
  return (
    <><div className="caja tab limites"><div className="desl"><table><thead><tr><th>Medida</th><th>Tipo</th><th>Mínimo</th><th>Máximo</th><th>Unidad</th></tr></thead>
      <tbody>{L.map(({ t, b }) => { const x = de(t, b); return <tr key={t.id + b.id + t.version} className={e[`${t.id}|${b.id}`] ? 'tocada' : ''}><td><b>{b.texto}</b></td><td>{t.nombre}</td>{(['min', 'max'] as const).map((k) => <td key={k} data-l={k === 'min' ? 'Mínimo' : 'Máximo'}><Num nombre={`${k === 'min' ? 'Mínimo' : 'Máximo'} de ${b.texto}`} v={x[k]} pon={(v) => pon(t, b, k, v)} /></td>)}<td>{b.unidad}</td></tr>; })}</tbody></table></div></div>
      <div className="pie-l"><p className="nada">Se aplican a los trabajos que nadie ha empezado. Lo ya medido conserva el límite que tenía.</p><button className="b1" disabled={!n || va} onClick={() => void guarda()}><Ic n="ok" />{n ? `Guardar ${n} ${n === 1 ? 'cambio' : 'cambios'}` : 'Sin cambios'}</button></div></>
  );
}
function Num({ v, pon, nombre }: { v: number | undefined; pon: (v: number | undefined) => void; nombre: string }) {
  const [x, ponX] = useState(v === undefined ? '' : numero(v));
  return <input className="pr" inputMode="decimal" aria-label={nombre} placeholder={nombre.startsWith('Mín') ? 'Sin mínimo' : 'Sin máximo'} value={x} aria-invalid={!!x.trim() && leeNumero(x) === null} onChange={(e) => { ponX(e.target.value); const n = leeNumero(e.target.value); if (!e.target.value.trim()) pon(undefined); else if (n !== null) pon(n); }} />;
}
/** En Ibiza, además, las reglas de desbroce. */
export function Limites() {
  const s = useEstado(), { T, listo, mal } = useMantenimientos(), [reglas, pon] = useState(false);
  return <>{ficha(s)?.modulos.includes('vegetacion') && <button type="button" className="b2 mas-l" onClick={() => pon(true)}><Ic n="regla" />Reglas de desbroce</button>}{mal ? <Fallida /> : !listo ? <HuecoPc /> : <Tabla T={T} />}{reglas && <Reglas cierra={() => pon(false)} />}</>;
}
