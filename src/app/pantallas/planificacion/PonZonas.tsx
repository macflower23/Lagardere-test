// Elegir qué zonas o qué tramos se hacen un día.
import { useState } from 'react';
import { enLargo, type Dia } from '../../../comun/fechas.ts';
import { cifraZ, CLASE_Z, NIVEL, situa, type Zona } from '../../../comun/vegetacion.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { conoce, di, opera, useEstado, zonas, type Vista } from '../../nucleo.ts';
import { Busca, cierraHoja, Hoja, llano, Marcada, Nadie } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { empieza, laborDe } from '../plano/Zonas.tsx';

/** Elegir qué zonas se hacen un día. Primero las que más falta hacen. */
export function PonZonas({ clase, dia, l, cierra }: { clase: 'area' | 'vallado'; dia: Dia; l: Vista[]; cierra: () => void }) {
  const s = useEstado(), [q, ponQ] = useState(''), [va, ponVa] = useState(''), Z = (zonas(s) ?? []).filter((z) => z.clase === clase), labor = clase === 'area' ? 'desbroce' : 'corte';
  const puestos = new Map(l.filter((t) => t.zonaId && t.labor === labor && t.previsto === dia && t.estado !== 'noaplica' && !t.baja).map((t) => [t.zonaId!, t]));
  // El orden se queda como estaba al abrir: si no, las filas saltarían al tocarlas.
  const [orden] = useState(() => new Map([...Z].sort((a, b) => situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })).map((z, i) => [z.id, i])));
  const V = Z.filter((z) => !q.trim() || llano(`${z.codigo} ${z.nombre}`).includes(llano(q.trim()))).sort((a, b) => (orden.get(a.id) ?? 999) - (orden.get(b.id) ?? 999)), suma = Z.filter((z) => puestos.has(z.id)).reduce((a, z) => a + z.medida, 0);
  const toca = async (z: Zona) => {
    if (va) return;
    ponVa(z.id);
    const t = puestos.get(z.id);
    if (!t) await empieza(z, laborDe(z), dia, true);
    else if (!t.abierto || Object.keys(t.fotos).length || t.pasada) di(`${z.codigo} ya tiene trabajo hecho ese día`, 'alerta');
    else { conoce(t); await opera('baja', t.id, { motivo: 'Quitado de la planificación' }); }
    ponVa('');
  };
  return (
    <Hoja t={clase === 'area' ? 'Zonas para desbrozar' : 'Tramos de vallado'} sub={enLargo(dia)} cierra={cierra} pie={<><button className="b2" onClick={() => { sessionStorage.setItem('plano-dia', dia); ve('mapa'); }}><Ic n="mapa" />En el plano</button><button className="b1" onClick={() => cierraHoja()}><Ic n="ok" />{puestos.size ? `Listo, ${puestos.size}` : 'Listo'}</button></>}>
      <p className="nota" aria-live="polite">{puestos.size ? `${puestos.size} ${clase === 'area' ? (puestos.size === 1 ? 'zona' : 'zonas') : puestos.size === 1 ? 'tramo' : 'tramos'}, ${cifraZ({ clase }, suma)}` : 'Toca para poner o quitar. Arriba, lo que más falta hace.'}</p>
      <Busca v={q} pon={ponQ} que={`Buscar ${CLASE_Z[clase].nombre.toLowerCase()}…`} />
      <div className="filas">{V.map((z) => { const x = situa(z, s.hoy, s.cfgVeg), si = puestos.has(z.id); return <button type="button" key={z.id} className="opt" role="checkbox" aria-checked={si} onClick={() => void toca(z)}><Tile n="verde" c="p" /><span className="una"><b className="una">{z.codigo} {z.nombre}</b><small className={`una t-${NIVEL[x.nivel].c}`}>{x.motivos[0] ?? NIVEL[x.nivel].nombre}</small></span><Marcada on={si} /></button>; })}{!V.length && <Nadie>Ninguna coincide</Nadie>}</div>
    </Hoja>
  );
}
