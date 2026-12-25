// Material gastado. Se apunta antes de completar; después solo lo corrige la oficina.
import { useState } from 'react';
import type { Catalogo } from '../../../comun/certificacion.ts';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { gastosDe } from '../../../comun/operaciones.ts';
import type { Gasto } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { nuevoId, opera, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, Campo, Datos, llano, Pregunta, Sugiere } from '../../piezas.tsx';
import { useDoc } from '../../vivo.ts';
import { conLista, useBorrador } from './borrador.ts';

export function Material({ t, fijo }: { t: Vista; fijo: boolean }) {
  const s = useEstado(), cat = useDoc<Catalogo>(`aeropuertos/${s.ap}/config/materiales`).d, [n, ponN] = useBorrador(`${t.id}|material`, ''), [c, ponC] = useBorrador(`${t.id}|cantidad`, '1'), [mal, ponMal] = useState<['n' | 'c', string] | null>(null), [abre, ponAbre] = useState(!!n || c !== '1'), [quita, ponQuita] = useState<[string, Gasto] | null>(null), l = gastosDe(t);
  const M = Object.entries(cat?.lista ?? {}).filter(([, x]) => !x.baja), hay = (v: string) => M.find(([, x]) => llano(x.nombre) === llano(v.trim()));
  const mete = async () => {
    const x = leeNumero(c);
    if (!n.trim()) return ponMal(['n', 'Escribe qué material has usado']);
    if (x === null || x <= 0) return ponMal(['c', 'La cantidad no es válida']);
    const m = hay(n);
    if (await opera('gastar', t.id, { gasto: nuevoId(), nombre: m?.[1].nombre ?? n, cantidad: x, ...(m && { material: m[0] }) })) { ponN(''); ponC('1'); ponMal(null); ponAbre(false); }
  };
  if (!l.length && fijo) return null;
  return (
    <Apt i="caja" t="Material usado" c="suelto"><div className="filas">
      {l.length > 0 && <Datos c="p" l={l.map(([k, g]) => [g.nombre, <>{numero(g.cantidad)} ud{!fijo && <button type="button" className="quita-d" aria-label={`Quitar ${g.nombre}`} onClick={() => ponQuita([k, g])}><Ic n="x" /></button>}</>])} />}
      {!fijo && (abre ? <div className="panel" {...conLista}><Sugiere t="Material" v={n} mal={mal?.[0] === 'n' ? mal[1] : ''} pon={(v) => { ponN(v); ponMal(null); }} busca={(v) => M.map(([, x]) => x.nombre).filter((x) => llano(x).includes(llano(v)) && x !== v)} elige={ponN} texto={(x) => x} />
        <Campo t="Cantidad" mal={mal?.[0] === 'c' ? mal[1] : ''}>{(id) => <input id={id} inputMode="decimal" autoComplete="off" value={c} onChange={(e) => { ponC(e.target.value); ponMal(null); }} onKeyDown={(e) => { if (e.key === 'Enter') void mete(); }} />}</Campo>
        <div className="dos"><button type="button" className="b2" onClick={() => { ponAbre(false); ponMal(null); ponN(''); ponC('1'); }}>Cancelar</button><button type="button" className="b1" onClick={() => void mete()}>Apuntar</button></div></div>
        : <button type="button" className="b2 ancho-t" onClick={() => ponAbre(true)}><Ic n="mas" />Añadir material</button>)}</div>
      {quita && <Pregunta t="¿Quitar el material?" texto={`${numero(quita[1].cantidad)} × ${quita[1].nombre}`} b="Quitar" haz={() => opera('gastar', t.id, { gasto: quita[0], nombre: quita[1].nombre, cantidad: null })} cierra={() => ponQuita(null)} />}
    </Apt>
  );
}
