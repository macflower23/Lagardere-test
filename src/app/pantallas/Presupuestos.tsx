import { orderBy, where } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { eur } from '../../comun/dinero.ts';
import { diaDe, enCorto } from '../../comun/fechas.ts';
import { documentosDe, PASO, pasoDe, type Importe } from '../../comun/importes.ts';
import { Ic, Tile } from '../iconos.tsx';
import { trabajo, trae, useEstado, type Vista } from '../nucleo.ts';
import { Hoja, HuecoPc, Kpis, llano, oficio, Pil, Vacio } from '../piezas.tsx';
import { abre } from '../ruta.ts';
import { useLista } from '../vivo.ts';
import { Economia } from './Economia.tsx';
import { Barra, Buscador, Chip, Cuenta, useEncuadre, usaTeclas } from './Oficina.tsx';

const busca = (t: Vista | undefined) => (t ? [t.lugar, t.aviso, ...Object.values(t.tecnicos)].join(' ') : '');
type F = 'todos' | 'preparar' | 'aprobar' | 'interno' | 'aena' | 'rechazado';
const grupo = (i: Importe): F => { const p = pasoDe(i); return p === 'oferta' || p === 'propio' ? 'preparar' : (p as F); };
const PESO: Record<F, number> = { aprobar: 0, rechazado: 1, preparar: 2, interno: 3, aena: 4, todos: 9 };

export function Presupuestos() {
  const s = useEstado(), { d, mal } = useLista<Importe>(`imp-${s.ap}`, `aeropuertos/${s.ap}/importes`, where('vivo', '==', true), orderBy('numero')), [f, ponF] = useState<F>('todos'), [q, ponQ] = useState(''), [sel, ponSel] = useState(''), [hoja, ponHoja] = useState(false), [lista, ponLista] = useEncuadre(), det = useRef<HTMLDivElement>(null);
  const T = useMemo(() => (d ?? []).filter((i) => i.presupuesto), [d]), n = (k: F) => T.filter((i) => grupo(i) === k).length;
  const V = T.filter((i) => (f === 'todos' || grupo(i) === f) && llano(`${i.numero} ${i.titulo} ${busca(trabajo(i.id, s))}`).includes(llano(q.trim()))).sort((a, b) => PESO[grupo(a)] - PESO[grupo(b)] || b.numero.localeCompare(a.numero, 'es', { numeric: true }));
  const x = V.find((i) => i.id === sel) ?? V[0], t = x && trabajo(x.id, s);
  useEffect(() => { for (const i of V.slice(0, 60)) if (!trabajo(i.id)) trae(i.id); }, [d]);
  useEffect(() => { det.current?.scrollTo(0, 0); }, [x?.id]);
  const elige = (id: string) => { ponSel(id); if (innerWidth < 1181) ponHoja(true); };
  return (
    <main><Barra t="Presupuestos"><Buscador v={q} pon={ponQ} que="Buscar por número, trabajo o lugar" /></Barra>
      <div className="lienzo">{mal ? <Vacio i="sinred" t="No se han podido cargar">Comprueba la conexión. No significa que no haya ninguno.</Vacio> : !d ? <HuecoPc /> : <>
        <section className="tar panel"><Kpis v={f} pon={ponF} l={[{ k: 'todos', n: T.length, t: 'Presupuestos', c: 'sum' }, { k: 'preparar', n: n('preparar'), t: 'Preparar', c: 'k-ambar' }, { k: 'aprobar', n: n('aprobar'), t: 'Por aprobar', c: 'k-viola' }, { k: 'interno', n: n('interno'), t: 'En AENA', c: 'k-azul' }, { k: 'aena', n: n('aena'), t: 'Aprobados', c: 'k-verde' }, { k: 'rechazado', n: n('rechazado'), t: 'Rechazados', c: 'k-rojo' }]} /></section>
        <div className="mesa"><section className="lista" ref={ponLista} aria-label="Presupuestos" onKeyDown={usaTeclas(V.map((i) => i.id), x?.id, ponSel, lista)}>{V.map((i) => { const p = PASO[pasoDe(i)!], tr = trabajo(i.id, s); return (
          <button key={i.id} className={`tar it b-${p.color}`} aria-current={i.id === x?.id} data-k={i.id} onClick={() => elige(i.id)}><Tile n={tr ? oficio(tr) : 'euro'} c="p" />
            <span className="l1"><b className="num">{i.numero}</b><strong>{i.titulo}</strong></span><Pil c={p.color}>{p.nombre}</Pil>
            <span className="l2"><Chip i="euro" c={i.venta === null ? 'no' : 'si'}>{i.venta === null ? 'Sin importe' : eur(i.venta)}</Chip><Chip i="lugar">{tr?.lugar || 'Sin lugar'}</Chip></span>
            <span className="l3"><Cuenta i="clip" n={documentosDe(i.presupuesto).length} t="documentos" /><span /><time>{enCorto(diaDe(i.cambiado.en))}</time></span></button>); })}
          {!V.length && (T.length ? <p className="tar nada">Ningún presupuesto coincide.</p> : <Vacio i="euro" t="No hay presupuestos en marcha">Se abren desde la ficha de una incidencia, en «Presupuesto e importes».</Vacio>)}</section>
          <aside className="tar det">{x && <><header><b className="num">{x.numero}</b><Pil c={PASO[pasoDe(x)!].color}>{PASO[pasoDe(x)!].nombre}</Pil></header>
            <div className="cuerpo" ref={det}><h2 className="tt">{x.titulo}</h2>{t ? <Economia key={x.id} t={t} /> : <p className="nadie">Cargando</p>}</div>
            <footer><button className="b2" onClick={() => abre(x.id)}>Abrir trabajo</button></footer></>}</aside></div></>}</div>
      {hoja && x && t && <Hoja t={x.titulo} sub={`${x.numero} · Presupuesto`} cierra={() => ponHoja(false)} pie={<button className="b2" onClick={() => abre(x.id)}><Ic n="lista" />Abrir trabajo</button>}><Economia key={x.id} t={t} /></Hoja>}</main>
  );
}
