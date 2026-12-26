// Facturas › Precios: cuánto vale cada material y desde cuándo. El precio se escribe en la fila; tocar el nombre abre lo demás.
import { where } from 'firebase/firestore';
import { useState } from 'react';
import { vigente, type Catalogo, type Precios as LosPrecios } from '../../../comun/certificacion.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { enCorto, mesDe, primerDia } from '../../../comun/fechas.ts';
import { gastosDe } from '../../../comun/operaciones.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { di, nuevoId, puedo, useEstado } from '../../nucleo.ts';
import { Busca, cuantos, enPuestos, Fallida, Formulario, Hueco, ListaLarga, llano, NoCoincide, Nota, Puestos, useRecuerdo, Vacio, VentanaFiltros, type CampoF, type Filtros, type FiltroF } from '../../piezas.tsx';
import { manda, mandaYa, useDoc, useLista } from '../../vivo.ts';
import { LISTA, type EnLista } from '../comun.tsx';
import { enCaja } from '../ficha/Economica.tsx';
import { usaCrear } from '../marco/Crear.tsx';
import { CajaEuros } from './CajaEuros.tsx';

const MALIMP = 'Escribe el importe así: 1234,50';
const CAMPOS: FiltroF[] = [{ k: 'precio', t: 'Precio', ops: [['', 'Todos'], ['sin', 'Sin precio'], ['con', 'Con precio']] }, { k: 'mes', t: 'Solo los usados este mes' }];
export function Precios() {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, pr = useDoc<{ precios: LosPrecios }>(`${R}/reservado/precios`), cat = useDoc<Catalogo>(`${R}/config/materiales`);
  return pr.mal || cat.mal ? <Fallida>Comprueba la conexión. No significa que no haya ninguno.</Fallida> : pr.d === undefined || cat.d === undefined ? <Hueco altos={[48, 66, 20, 64, 64, 64, 64, 64]} /> : <Lista catalogo={cat.d} precios={pr.d?.precios ?? {}} />;
}
function Lista({ catalogo, precios }: { catalogo: Catalogo | null; precios: LosPrecios }) {
  const s = useEstado(), plan = puedo('planificar', s), ts = useLista<Trabajo>(`cobrar-${s.ap}`, `aeropuertos/${s.ap}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)).d, mes = mesDe(s.hoy);
  const [e, ponE] = useRecuerdo<EnLista>('lista-precios', LISTA), [ed, ponEd] = useState<string | null>(null), [filtra, ponFiltra] = useState(false);
  const usos: Record<string, number> = {};
  for (const t of ts ?? []) if (t.completado && mesDe(t.completado.dia) === mes) for (const m of new Set(gastosDe(t).flatMap(([, g]) => g.material ?? []))) usos[m] = (usos[m] ?? 0) + 1;
  const L = Object.entries(catalogo?.lista ?? {}).filter(([, x]) => !x.baja).map(([k, x]) => ({ k, nombre: x.nombre, p: vigente(precios[k], s.hoy), desde: precios[k]?.filter((y) => y.desde <= s.hoy).at(-1)?.desde, luego: precios[k]?.find((y) => y.desde > s.hoy) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  type M = (typeof L)[number];
  const q = llano(e.q.trim()), pasa = (m: M, f: Filtros) => (!f.precio || (m.p === null) === (f.precio === 'sin')) && (!f.mes || !!usos[m.k]) && llano(m.nombre).includes(q), V = L.filter((m) => pasa(m, e.f)), sin = V.filter((m) => m.p === null), con = V.filter((m) => m.p !== null);
  usaCrear(plan ? [{ i: 'caja', t: 'Nuevo material', s: 'En la lista de precios', haz: () => ponEd('') }] : []);
  const x = ed ? L.find((m) => m.k === ed) : undefined, nace = x && x.p !== null ? s.hoy : primerDia(mes);
  /** El primer precio vale desde primeros de mes, para lo que ya se ha gastado; uno nuevo, desde hoy, y lo de antes no cambia. */
  const guarda = (m: M) => async (p: number | null) => {
    if (p === null) return 'Escribe el precio nuevo. Si ya no se usa, retira el material';
    const desde = m.p === null ? primerDia(mes) : s.hoy, r = await manda('material/guardar', { id: m.k, nombre: m.nombre, precio: { desde, importe: p } });
    if (!r) di(`${eur(p)} desde ${desde === s.hoy ? 'hoy' : `el ${enCorto(desde)}`}`, 'ok', { nombre: 'Otra fecha', haz: () => ponEd(m.k) });
    return r;
  };
  const retira = async (m: M) => { const mal = await manda('material/guardar', { id: m.k, nombre: m.nombre, baja: true }); if (!mal) di('Material retirado', 'borrar', { nombre: 'Deshacer', haz: () => void mandaYa('material/guardar', { ap: s.ap, id: m.k, nombre: m.nombre }) }); return mal; };
  const cuando = (m: M) => (m.luego ? `${eur(m.luego.importe)} desde ${enCorto(m.luego.desde)}` : m.desde ? `Desde ${enCorto(m.desde)}` : usos[m.k] ? `En ${usos[m.k]} ${usos[m.k] === 1 ? 'trabajo' : 'trabajos'} este mes` : 'Sin usar este mes');
  const Fila = (m: M) => { const t = <><b>{m.nombre}</b><small className="una">{cuando(m)}</small></>; return <div className="precio" key={m.k} data-k={m.k}>{plan ? <button type="button" className="nom-p" aria-label={`Cambiar ${m.nombre}`} onClick={() => ponEd(m.k)}>{t}</button> : <span className="nom-p">{t}</span>}{plan ? <CajaEuros n={m.nombre} v={m.p} guarda={guarda(m)} /> : <strong className={m.p === null ? 't-ambar' : ''}>{m.p === null ? 'Sin precio' : eur(m.p)}</strong>}</div>; };
  const limpia = () => ponE(LISTA);
  return (
    <><Nota i="info">El precio de venta de cada material, sin IVA. Se propone solo al certificar.</Nota>
      <Busca hay={V.length} v={e.q} pon={(x) => ponE({ ...e, q: x })} que="Buscar material…" n={cuantos(CAMPOS, e.f)} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(CAMPOS, e.f, (f) => ponE({ ...e, f }))} todo={limpia} />
      {sin.length > 0 && <section aria-label="Sin precio"><h2 className="tit">Sin precio <em>{sin.length}</em></h2><div className="filas">{sin.map(Fila)}</div></section>}
      {con.length > 0 && <section aria-label="Con precio"><h2 className="tit">Con precio</h2><ListaLarga l={con} clave={JSON.stringify(['pre', e, s.ap])} c="filas">{Fila}</ListaLarga></section>}
      {!V.length && (L.length ? <NoCoincide uno="Ninguno" quita={limpia} /> : <Vacio i="caja" t="La lista está vacía" {...(plan && { b: 'Añadir el primero', haz: () => ponEd('') })}>Aquí se guarda cuánto vale cada material y desde cuándo.</Vacio>)}
      {filtra && <VentanaFiltros campos={CAMPOS} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => L.filter((m) => pasa(m, f)).length} cierra={() => ponFiltra(false)} />}
      {ed !== null && <Formulario key={ed} t={x ? 'Cambiar material' : 'Nuevo material'} i="caja" texto={x ? `${x.p === null ? 'Todavía no tiene precio.' : `Ahora, ${eur(x.p)} desde el ${enCorto(x.desde!)}.`} Los meses emitidos no cambian.` : 'Quien apunta material lo verá en la lista, sin el precio.'} b="Guardar" cierra={() => ponEd(null)} campos={[{ k: 'nombre', t: 'Material', v: x?.nombre ?? '', max: 160 }, { k: 'p', t: 'Precio', tipo: 'importe', opcional: true, v: enCaja(x?.p) }, { k: 'desde', t: 'Vale desde', tipo: 'fecha', v: nace }] satisfies CampoF[]}
        haz={async (v) => { const p = v.p ? leeImporte(v.p) : null; return v.p && (p === null || p < 0) ? ['p', MALIMP] : manda('material/guardar', { id: ed || nuevoId(), nombre: v.nombre, precio: p === null || (x && p === x.p && v.desde === nace) ? null : { desde: v.desde, importe: p } }, 'Material guardado'); }} {...(x && { otro: { b: 'Retirar de la lista', haz: () => retira(x) } })} />}</>
  );
}
