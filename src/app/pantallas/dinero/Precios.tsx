// Facturas › Precios: cuánto vale cada material y desde cuándo.
import { useState } from 'react';
import { vigente, type Catalogo, type Precios as LosPrecios } from '../../../comun/certificacion.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { enCorto } from '../../../comun/fechas.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { nuevoId, puedo, useEstado } from '../../nucleo.ts';
import { Busca, Fallida, Formulario, HuecoPc, ListaLarga, llano, NoCoincide, Vacio, type CampoF } from '../../piezas.tsx';
import { manda, useDoc } from '../../vivo.ts';
import { usaCrear } from '../marco/Crear.tsx';

const MALIMP = 'Escribe el importe así: 1234,50';
export function Precios() {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, pr = useDoc<{ precios: LosPrecios }>(`${R}/reservado/precios`), cat = useDoc<Catalogo>(`${R}/config/materiales`);
  return pr.mal || cat.mal ? <Fallida /> : pr.d === undefined || cat.d === undefined ? <HuecoPc /> : <Lista catalogo={cat.d} precios={pr.d?.precios ?? {}} />;
}
function Lista({ catalogo, precios }: { catalogo: Catalogo | null; precios: LosPrecios }) {
  const s = useEstado(), plan = puedo('planificar', s), [q, ponQ] = useState(''), [ed, ponEd] = useState<string | null>(null), L = Object.entries(catalogo?.lista ?? {}).filter(([, x]) => !x.baja).sort(([, a], [, b]) => a.nombre.localeCompare(b.nombre, 'es')), V = L.filter(([, x]) => llano(x.nombre).includes(llano(q.trim())));
  const x = ed ? catalogo?.lista[ed] : undefined, h = ed ? precios[ed] : undefined;
  usaCrear(plan ? [{ i: 'caja', t: 'Nuevo material', s: 'En la lista de precios', haz: () => ponEd('') }] : []);
  return (
    <><Busca v={q} pon={ponQ} que="Buscar material…" />
      <ListaLarga l={V} clave={q}>{([k, m]) => { const p = vigente(precios[k], s.hoy), u = precios[k]?.filter((y) => y.desde <= s.hoy).at(-1); return <button type="button" key={k} className="precio" disabled={!plan} onClick={() => ponEd(k)}><Tile n="caja" c="p" /><span className="una"><b className="una">{m.nombre}</b><small>{u ? `Desde el ${enCorto(u.desde)}` : 'Sin fecha'}</small></span><strong>{p === null ? 'Sin precio' : eur(p)}</strong><Ic n="der" /></button>; }}</ListaLarga>
      {!V.length && (L.length ? <NoCoincide uno="Ninguno" quita={() => ponQ('')} /> : <Vacio i="caja" t="La lista está vacía" {...(plan && { b: 'Añadir el primero', haz: () => ponEd('') })}>Aquí se guarda cuánto vale cada material y desde cuándo.</Vacio>)}
      {ed !== null && <Formulario t={x ? 'Cambiar material' : 'Nuevo material'} texto={h?.length ? `Precio actual: ${h.map((y) => `${eur(y.importe)} desde ${enCorto(y.desde)}`).at(-1)}. Lo hecho antes no cambia.` : undefined} b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'nombre', t: 'Material', v: x?.nombre ?? '', max: 160 }, { k: 'p', t: x ? 'Precio nuevo' : 'Precio', tipo: 'importe', opcional: true }, { k: 'desde', t: 'Vale desde', tipo: 'fecha', v: x ? s.hoy : `${s.hoy.slice(0, 7)}-01` }] satisfies CampoF[]}
        haz={async (v) => { const p = v.p ? leeImporte(v.p) : null; return v.p && (p === null || p < 0) ? MALIMP : manda('material/guardar', { id: ed || nuevoId(), nombre: v.nombre, precio: p === null ? null : { desde: v.desde, importe: p } }, 'Material guardado'); }} {...(x && { otro: { b: 'Retirar de la lista', haz: () => manda('material/guardar', { id: ed, nombre: x.nombre, baja: true }, 'Material retirado') } })} />}</>
  );
}
