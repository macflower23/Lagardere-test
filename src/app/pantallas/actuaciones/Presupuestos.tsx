// Actuaciones › Presupuestos: en qué fase está cada uno y qué toca ahora. La fase se calcula: aquí no se mueve a mano.
import { orderBy, where } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { eur } from '../../../comun/dinero.ts';
import { diaDe } from '../../../comun/fechas.ts';
import { documentosDe, pasoDe, type Importe } from '../../../comun/importes.ts';
import { puedo, trabajo, trae, useEstado, type Estado, type Vista } from '../../nucleo.ts';
import { Busca, Chip, cuantos, enPuestos, Eur, Fact, Hueco, ListaLarga, llano, NoCoincide, Pil, Puestos, Total, useRecuerdo, Vacio, VentanaFiltros, Vis, type FiltroF, type Filtros } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { useLista } from '../../vivo.ts';
import { LISTA, usaOrden, type EnLista } from '../comun.tsx';
import { crea } from '../marco/Crear.tsx';
import { Flujo, type PasoF } from './Flujo.tsx';
import { Caben, Cuando, Tablero, type GrupoT } from './Tablero.tsx';

type F = 'preparar' | 'aprobar' | 'interno' | 'aena' | 'rechazado';
const faseDe = (i: Importe): F => { const p = pasoDe(i); return p === 'oferta' || p === 'propio' ? 'preparar' : (p as F); };
const G: readonly GrupoT<F>[] = [['preparar', 'Preparar', 'ambar'], ['aprobar', 'Por aprobar', 'viola'], ['interno', 'En AENA', 'azul'], ['aena', 'Aprobados', 'verde'], ['rechazado', 'Rechazados', 'rojo']];
/** En la tarjeta, de uno en uno. */
const UNO: Record<F, string> = { preparar: 'Preparar', aprobar: 'Por aprobar', interno: 'En AENA', aena: 'Aprobado', rechazado: 'Rechazado' };
/** Lo que espera a alguien, antes. */
const PESO: Record<F, number> = { aprobar: 0, rechazado: 1, preparar: 2, interno: 3, aena: 4 };
const FLUJO: readonly PasoF[] = [
  ['Preparación', 'Oficina', 'La oferta de la subcontrata, el coste, la venta y el presupuesto propio.', 'Preparar', 'ambar'], ['Aprobación interna', 'Quien aprueba', 'Lo revisa y lo aprueba, o lo rechaza con un motivo.', 'Por aprobar', 'viola'], ['Envío a AENA', 'Oficina', 'Anota el día en que se manda. Quien aprueba anota lo que contestan.', 'En AENA', 'azul'],
  ['Ejecución', 'Oficina', 'Ya se puede hacer. Se anota cuando está hecho.', 'Aprobado', 'verde'], ['Certificación', 'Oficina', 'Pasa al mes en que se termina.', 'Certificado', 'gris'],
];
/** Lo que toca hacer ahora, en el botón. Quien no puede, solo lo ve. */
function sigue(i: Importe, s: Estado): string {
  const p = i.presupuesto!, f = faseDe(i), plan = puedo('planificar', s), aprueba = puedo('aprobar', s);
  if (f === 'aprobar') return aprueba ? 'Aprobar' : 'Ver';
  if (f === 'interno' && p.enviado) return aprueba ? 'Anotar respuesta' : 'Ver';
  if (!plan || (f === 'aena' && p.ejecutado)) return 'Ver';
  if (f === 'interno') return 'Anotar envío';
  if (f === 'aena') return 'Anotar ejecución';
  if (f === 'rechazado') return 'Corregir';
  return i.coste === null || i.venta === null ? 'Poner importe' : pasoDe(i) === 'oferta' ? 'Subir oferta' : 'Subir presupuesto';
}
function Carta({ i }: { i: Importe }) {
  const s = useEstado(), f = faseDe(i), c = G.find(([k]) => k === f)![2], t = trabajo(i.id, s), n = documentosDe(i.presupuesto).length, va = () => abre(i.id, 'economica'), b = sigue(i, s);
  return (
    <Fact id={i.id} n={i.numero} abre={va} k={c} t={i.titulo} arriba={<><Pil c={c}>{UNO[f]}</Pil><Cuando que="Último cambio" dia={diaDe(i.cambiado.en)} /></>}
      chips={<Caben><Chip i="lugar">{t ? t.lugar || 'Sin lugar' : 'Buscando el lugar'}</Chip><Chip i="clip">{n ? `${n} ${n === 1 ? 'documento' : 'documentos'}` : 'Sin documentos'}</Chip></Caben>}
      eur={<Eur v={i.venta === null ? null : eur(i.venta)} />} b={<button type="button" className="b2" aria-label={`${b} ${i.numero}`} onClick={va}>{b}</button>} />
  );
}
const ORDENES = [['', 'Lo urgente'], ['cambio', 'Último cambio'], ['eur', 'Importe'], ['numero', 'Número'], ['lugar', 'Lugar']] as const;
const porNumero = (a: Importe, b: Importe) => b.numero.localeCompare(a.numero, 'es', { numeric: true });

export function Presupuestos() {
  const s = useEstado(), [vez, ponVez] = useState(0), { d, mal } = useLista<Importe>(`imp-${s.ap}-${vez}`, `aeropuertos/${s.ap}/importes`, where('vivo', '==', true), orderBy('numero')), [e, ponE] = useRecuerdo<EnLista>('lista-presupuestos', LISTA), [vista, ponVista] = useRecuerdo<'lista' | 'kanban'>('vista-presupuestos', 'lista'), [filtra, ponFiltra] = useState(false);
  const L = useMemo(() => (d ?? []).filter((i) => i.presupuesto), [d]), celda = e.celdas[0] ?? '', q = llano(e.q.trim()), T = new Map(L.map((i) => [i.id, trabajo(i.id, s)]));
  // El lugar, la categoría y el técnico están en el trabajo. Al buscar o filtrar hacen falta todos; si no, los que se ven.
  const todos = filtra || !!q || Object.values(e.f).some(Boolean);
  useEffect(() => { for (const i of todos ? L : L.slice(0, 60)) if (!trabajo(i.id)) trae(i.id); }, [L, todos, s.carga]);
  const cumple = (t: Vista | undefined, f: Filtros) => (!f.categoria || t?.categoria === f.categoria) && (!f.sitio || t?.lugar === f.sitio || t?.zona === f.sitio) && (!f.tecnico || (f.tecnico === '-' ? !!t && !Object.keys(t.tecnicos).length : !!t && Object.values(t.tecnicos).includes(f.tecnico)));
  const pasa = (i: Importe, f = e.f) => { const t = T.get(i.id); return (!celda || (celda === 'sin' ? i.venta === null : faseDe(i) === celda)) && cumple(t, f) && llano([i.numero, i.titulo, t?.lugar, t?.zona, t?.categoria, t?.aviso, ...Object.values(t?.tecnicos ?? {})].join(' ')).includes(q); };
  const compara: Record<string, (a: Importe, b: Importe) => number> = { cambio: (a, b) => b.cambiado.en.localeCompare(a.cambiado.en), eur: (a, b) => (b.venta ?? -1) - (a.venta ?? -1), numero: porNumero, lugar: (a, b) => (T.get(a.id)?.lugar ?? '').localeCompare(T.get(b.id)?.lugar ?? '', 'es') };
  const sentido = e.f.sentido ? -1 : 1, por = compara[e.f.orden ?? ''] ?? ((a, b) => PESO[faseDe(a)] - PESO[faseDe(b)]), V = L.filter((i) => pasa(i)).sort((a, b) => sentido * por(a, b) || porNumero(a, b));
  usaOrden((vista === 'kanban' ? G.flatMap(([k]) => V.filter((i) => faseDe(i) === k)) : V).map((i) => i.id));
  if (mal) return <Vacio mal i="alerta" t="No se han podido cargar" b="Reintentar" haz={() => ponVez(vez + 1)}>Comprueba la conexión. No significa que no haya ninguno.</Vacio>;
  if (!d) return <Hueco c="pre" altos={[100, 64, 68, 58, 118, 118, 118, 118]} />;
  const J = [...T.values()].filter((t) => !!t), ops = (l: string[], todas: string) => [['', todas], ...[...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((x) => [x, x] as const)] as const;
  const campos: FiltroF[] = [{ k: 'categoria', t: 'Categoría', ops: ops(J.map((t) => t.categoria), 'Todas') }, { k: 'sitio', t: 'Zona o lugar', ops: ops(J.flatMap((t) => [t.zona, t.lugar]), 'Todos') }, { k: 'tecnico', t: 'Técnico', ops: [['', 'Todos'], ['-', 'Sin técnico'], ...ops(J.flatMap((t) => Object.values(t.tecnicos)), '').slice(1)] }, { k: 'orden', t: 'Ordenar por', ops: ORDENES, par: true, orden: true }, { k: 'sentido', t: 'Sentido', ops: [['', 'Normal'], ['1', 'Al revés']], par: true, orden: true }];
  const orden = { orden: e.f.orden ?? '', sentido: e.f.sentido ?? '' }, clavos = JSON.stringify(['pre', e, s.ap]);
  return (
    <><Total n={L.length} t="Abiertos" m={2} on={(k) => k === celda} pon={(k) => ponE({ ...e, celdas: k === celda ? [] : [k] })} limpia={() => ponE({ ...e, celdas: [] })} grupos={[{ t: 'Estados', l: [...G.map(([k, t, c]) => ({ k: k as string, t, c, n: L.filter((i) => faseDe(i) === k).length })), { k: 'sin', t: 'Sin importe', c: 'ambar', n: L.filter((i) => i.venta === null).length }] }]} />
      <Flujo s="Presupuesto · hasta ejecutarlo" l={FLUJO} />
      <Busca v={e.q} pon={(x) => ponE({ ...e, q: x })} que="Buscar presupuesto…" n={cuantos(campos, e.f)} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(campos, e.f, (f) => ponE({ ...e, f }))} todo={() => ponE({ ...e, f: orden })} />
      <Vis v={vista} pon={ponVista} ops={[['lista', 'Lista', 'lista'], ['kanban', 'Kanban', 'kanban']]} />
      {vista === 'lista' && V.length > 0 && <h2 className="sr">Lista de presupuestos</h2>}<p className="sr" role="status">{V.length} {V.length === 1 ? 'presupuesto' : 'presupuestos'}</p>
      {!V.length ? (L.length ? <NoCoincide uno="Ninguno" quita={() => ponE({ ...LISTA, f: orden })} /> : <Vacio i="euro" t="No hay presupuestos en marcha" {...(puedo('planificar', s) && { b: 'Crear uno', haz: () => crea('presupuesto') })}>Se abren desde una incidencia o con el botón +.</Vacio>)
        : vista === 'lista' ? <ListaLarga l={V} clave={clavos} nombre="Presupuestos">{(i) => <Carta key={i.id} i={i} />}</ListaLarga>
          : <Tablero clave="presupuestos" G={G} l={V} de={faseDe} vuelve={clavos} ninguna="Ninguno">{(i) => <Carta key={i.id} i={i} />}</Tablero>}
      {filtra && <VentanaFiltros campos={campos} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => L.filter((i) => pasa(i, f)).length} cierra={() => ponFiltra(false)} />}</>
  );
}
