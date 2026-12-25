// Actuaciones › Presupuestos: en qué paso está cada uno y qué toca ahora. La fase se calcula: aquí no se mueve a mano.
import { orderBy, where } from 'firebase/firestore';
import { useEffect, useMemo } from 'react';
import { eur } from '../../../comun/dinero.ts';
import { documentosDe, PASO, pasoDe, type Importe } from '../../../comun/importes.ts';
import { puedo, trabajo, trae, useEstado, type Vista } from '../../nucleo.ts';
import { Busca, Chip, Eur, Fact, Fallida, Fase, HuecoPc, ListaLarga, llano, Nadie, NoCoincide, Pil, Total, useRecuerdo, Vacio, Vis } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { useLista } from '../../vivo.ts';
import { LISTA, usaOrden, type EnLista } from '../comun.tsx';
import { Flujo, type PasoF } from './Flujo.tsx';

const busca = (t: Vista | undefined) => (t ? [t.lugar, t.aviso, ...Object.values(t.tecnicos)].join(' ') : '');
type F = 'preparar' | 'aprobar' | 'interno' | 'aena' | 'rechazado';
const grupo = (i: Importe): F => { const p = pasoDe(i); return p === 'oferta' || p === 'propio' ? 'preparar' : (p as F); };
const PESO: Record<F, number> = { aprobar: 0, rechazado: 1, preparar: 2, interno: 3, aena: 4 };
const G: readonly (readonly [F, string, string])[] = [['preparar', 'Preparar', 'ambar'], ['aprobar', 'Por aprobar', 'viola'], ['interno', 'En AENA', 'azul'], ['aena', 'Aprobados', 'verde'], ['rechazado', 'Rechazados', 'rojo']];
const FLUJO: readonly PasoF[] = [
  ['Preparar', 'La oferta de la subcontrata, el coste, la venta y el presupuesto propio.', 'ambar'], ['Aprobación interna', 'La da quien tiene el permiso.', 'viola'], ['Enviado a AENA', 'Se anota el día en que se manda y lo que contestan.', 'azul'], ['Aprobado', 'Ya se puede ejecutar. Se anota cuando está hecho.', 'verde'], ['Certificación', 'Pasa al mes en que se termina.', 'verde'],
];
export function Presupuestos() {
  const s = useEstado(), { d, mal } = useLista<Importe>(`imp-${s.ap}`, `aeropuertos/${s.ap}/importes`, where('vivo', '==', true), orderBy('numero')), [e, ponE] = useRecuerdo<EnLista>('lista-presupuestos', LISTA), [vista, ponVista] = useRecuerdo<'lista' | 'kanban'>('vista-presupuestos', 'lista'), [pleg, ponPleg] = useRecuerdo<string[]>('pleg-presupuestos', []);
  const T = useMemo(() => (d ?? []).filter((i) => i.presupuesto), [d]), f = e.celdas[0] ?? '', q = llano(e.q.trim());
  const V = T.filter((i) => (!f || (f === 'sin' ? i.venta === null : grupo(i) === f)) && llano(`${i.numero} ${i.titulo} ${busca(trabajo(i.id, s))}`).includes(q)).sort((a, b) => PESO[grupo(a)] - PESO[grupo(b)] || b.numero.localeCompare(a.numero, 'es', { numeric: true }));
  usaOrden(V.map((i) => i.id));
  useEffect(() => { for (const i of T.slice(0, 60)) if (!trabajo(i.id)) trae(i.id); }, [T]);
  if (mal) return <Fallida />;
  if (!d) return <HuecoPc />;
  const sigue = (i: Importe) => { const g = grupo(i); return g === 'aprobar' ? (puedo('aprobar', s) ? 'Aprobar' : 'Ver') : i.venta === null ? 'Poner importe' : g === 'preparar' ? 'Preparar' : g === 'interno' ? 'Anotar respuesta' : g === 'aena' ? 'Anotar ejecución' : 'Revisar'; };
  const Carta = ({ i }: { i: Importe }) => { const p = PASO[pasoDe(i)!], t = trabajo(i.id, s), n = documentosDe(i.presupuesto).length, va = () => abre(i.id, 'economica'); return <Fact id={i.id} n={i.numero} abre={va} k={p.color} arriba={<Pil c={p.color}>{p.nombre}</Pil>} t={i.titulo} chips={<><Chip i="lugar">{t?.lugar || 'Sin lugar'}</Chip><Chip i="clip">{n === 1 ? '1 documento' : `${n} documentos`}</Chip></>} eur={<Eur v={i.venta === null ? null : eur(i.venta)} />} b={<button type="button" className="b2" aria-label={`${sigue(i)} ${i.numero}`} onClick={va}>{sigue(i)}</button>} />; };
  return (
    <><Total n={T.length} t="Abiertos" m={3} on={(k) => k === f} pon={(k) => ponE({ ...e, celdas: k === f ? [] : [k] })} limpia={() => ponE({ ...e, celdas: [] })} grupos={[{ t: 'Estados', l: [...G.map(([k, t, c]) => ({ k: k as string, t, c, n: T.filter((i) => grupo(i) === k).length })), { k: 'sin', t: 'Sin importe', c: 'ambar', n: T.filter((i) => i.venta === null).length }] }]} />
      <Flujo s="Presupuesto · hasta ejecutarlo" l={FLUJO} />
      <Busca v={e.q} pon={(x) => ponE({ ...e, q: x })} que="Buscar presupuesto…" />
      <Vis v={vista} pon={ponVista} ops={[['lista', 'Lista', 'lista'], ['kanban', 'Kanban', 'kanban']]} />
      {!V.length ? (T.length ? <NoCoincide uno="Ninguno" quita={() => ponE(LISTA)} /> : <Vacio i="euro" t="No hay presupuestos en marcha">Se abren desde la ficha de una incidencia, en «Económica».</Vacio>)
        : vista === 'lista' ? <ListaLarga l={V} clave={JSON.stringify(['pre', e, s.ap])} nombre="Presupuestos">{(i) => <Carta key={i.id} i={i} />}</ListaLarga>
          : G.map(([k, t, c], n) => { const l = V.filter((i) => grupo(i) === k), ab = !pleg.includes(k); return <section key={k} aria-label={t}><Fase i={n + 1} t={t} n={l.length} k={c} abierta={ab} toca={() => ponPleg(ab ? [...pleg, k] : pleg.filter((x) => x !== k))} />{ab && (l.length ? <ListaLarga l={l} paso={3} mas={60}>{(i) => <Carta key={i.id} i={i} />}</ListaLarga> : <Nadie>Ninguno en este estado</Nadie>)}</section>; })}</>
  );
}
