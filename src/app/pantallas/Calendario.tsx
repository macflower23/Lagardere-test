import { useRef, useState } from 'react';
import { diaSemana, enCorto, enLargo, lunesDe, mesDe, primerDia, sumaDias, ultimoDia, type Dia } from '../../comun/fechas.ts';
import { estaAtrasado, estaFuera } from '../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../comun/permisos.ts';
import { DIAS } from '../../comun/series.ts';
import { Ic } from '../iconos.tsx';
import { conoce, di, ficha, opera, puedo, useEstado, type Vista } from '../nucleo.ts';
import { Campo, HuecoPc, Kpis, Meses, Seg, situacion, Vacio } from '../piezas.tsx';
import { abre } from '../ruta.ts';
import { usePrevistos } from '../vivo.ts';
import { FormTrabajo } from './FormTrabajo.tsx';
import { Barra } from './Oficina.tsx';
import { useFestivos } from './Series.tsx';
import { Marca } from './Tipos.tsx';

type F = 'todos' | 'tarde' | 'pend' | 'hechos' | 'fuera';
const orden = (a: Vista, b: Vista) => (a.hora || '99').localeCompare(b.hora || '99') || a.titulo.localeCompare(b.titulo, 'es') || a.id.localeCompare(b.id);
/** Lo hecho va en el día en que se hizo. Un preventivo no: se mira si se cumplió lo que tocaba cada día. */
const enDia = (t: Vista): Dia => (t.completado && t.modulo !== 'preventivos' ? t.completado.dia : t.previsto);
// Al abrir un trabajo y volver, el calendario sigue donde estaba.
let previo: { ap: string; modo: 's' | 'm'; dia: Dia; mod: Modulo | 'todo' | ''; tipo: string; tec: string } | null = null;

/** Semana anterior y siguiente. Tocar el nombre vuelve a la actual. */
export function Semanas({ lunes, hoy, pon }: { lunes: Dia; hoy: Dia; pon: (l: Dia) => void }) {
  const act = lunesDe(hoy), t = lunes === act ? 'Esta semana' : `${enCorto(lunes).slice(0, 5)} a ${enCorto(sumaDias(lunes, 6)).slice(0, 5)}`;
  return <div className="meses" role="group" aria-label="Semana"><button aria-label="Semana anterior" onClick={() => pon(sumaDias(lunes, -7))}><Ic n="izq" /></button><button className="cen" aria-live="polite" title="Volver a esta semana" onClick={() => pon(act)}><b>{t}</b></button><button aria-label="Semana siguiente" onClick={() => pon(sumaDias(lunes, 7))}><Ic n="der" /></button></div>;
}
export function Calendario() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], [x, ponX] = useState(() => (previo?.ap === s.ap ? previo : { ap: s.ap, modo: 's' as const, dia: s.hoy, mod: '' as Modulo | 'todo' | '', tipo: '', tec: '' })), [f, ponF] = useState<F>('todos'), [crea, ponCrea] = useState<Dia | null>(null), lleva = useRef<Vista | null>(null), [sobre, ponSobre] = useState('');
  previo = x;
  const pon = (c: Partial<typeof x>) => ponX({ ...x, ...c }), mod: Modulo | 'todo' = x.mod === 'todo' || (x.mod && mods.includes(x.mod)) ? x.mod : mods.includes('preventivos') ? 'preventivos' : 'todo', mes = mesDe(x.dia), lunes = lunesDe(x.dia), plan = puedo('planificar', s), fest = useFestivos()?.dias ?? {};
  const [de, a] = x.modo === 's' ? [lunes, sumaDias(lunes, 6)] : [primerDia(mes), ultimoDia(mes)], v = usePrevistos(mod === 'todo' ? mods : [mod], de, a, true), todos = (v.d ?? []).filter((t) => enDia(t) >= de && enDia(t) <= a);
  const nombre = (t: Vista) => t.categoria || t.titulo, tipos = [...new Set(todos.map(nombre))].sort((p, q) => p.localeCompare(q, 'es')), gente = [...new Set(todos.flatMap((t) => Object.values(t.tecnicos)))].sort((p, q) => p.localeCompare(q, 'es'));
  const T = todos.filter((t) => (!x.tipo || nombre(t) === x.tipo) && (!x.tec || (x.tec === '-' ? !Object.keys(t.tecnicos).length : Object.values(t.tecnicos).includes(x.tec))));
  const P: Record<F, (t: Vista) => boolean> = { todos: () => true, tarde: (t) => estaAtrasado(t, s.hoy), pend: (t) => t.abierto && !estaAtrasado(t, s.hoy), hechos: (t) => t.estado === 'completado', fuera: estaFuera }, n = (k: F) => T.filter(P[k]).length, V = T.filter(P[f]).sort(orden);
  const dias: Dia[] = []; for (let d = lunesDe(de); d <= a || dias.length % 7; d = sumaDias(d, 1)) dias.push(d);
  const mueve = async (t: Vista, dia: Dia) => {
    if (t.previsto === dia) return;
    conoce(t);
    const vuelve = t.previsto;
    if (await opera('editar', t.id, { cambios: { previsto: dia }, antes: { previsto: vuelve } })) di(`${t.titulo}: ${enLargo(dia).toLowerCase()}`, 'ok', { nombre: 'Deshacer', haz: () => void opera('editar', t.id, { cambios: { previsto: vuelve }, antes: { previsto: dia } }) });
  };
  const Carta = ({ t }: { t: Vista }) => { const e = situacion(t, s.hoy, true), va = plan && t.abierto, quien = t.completado ? [t.completado.nombre] : Object.values(t.tecnicos), tec = quien.join(', '), n1 = quien.map((y) => y.split(' ')[0]).join(', '); return (
    <button className={`carta b-${e[1]}`} data-k={t.id} draggable={va} title={t.titulo} aria-label={`${t.titulo}, ${e[2]}, ${tec || 'sin asignar'}`} onClick={() => abre(t.id)} onDragStart={(q) => { lleva.current = t; q.dataTransfer.effectAllowed = 'move'; q.dataTransfer.setData('text/plain', t.id); }} onDragEnd={() => { lleva.current = null; ponSobre(''); }}>
      <strong><Marca c={t.color} />{t.titulo}</strong><span className={tec || !t.abierto ? '' : 'mal'}>{[t.maximo && 'MÁXIMO', t.labor === 'extra' && 'Extraordinaria', t.menor && 'Obra menor', t.hora, (t.hora ? n1 : tec) || (t.abierto ? 'Sin asignar' : 'Sin técnico')].filter(Boolean).join(' · ')}</span><i className={e[1]} title={e[2]}><Ic n={e[0]} /></i></button>); };
  const suelta = (d: Dia) => (plan ? { onDragOver: (e: React.DragEvent) => { if (lleva.current) { e.preventDefault(); if (sobre !== d) ponSobre(d); } }, onDrop: (e: React.DragEvent) => { e.preventDefault(); const t = lleva.current; ponSobre(''); if (t) void mueve(t, d); } } : {});
  const pct = T.length ? Math.round((n('hechos') / T.length) * 100) : 0;
  return (
    <main><Barra t="Calendario"><Seg nombre="Vista" c="vista" v={x.modo} pon={(modo) => pon({ modo })} ops={[['s', 'Semana'], ['m', 'Mes']]} />{x.modo === 's' ? <Semanas lunes={lunes} hoy={s.hoy} pon={(l) => pon({ dia: l === lunesDe(s.hoy) ? s.hoy : l })} /> : <Meses mes={mes} pon={(m) => pon({ dia: m === mesDe(s.hoy) ? s.hoy : primerDia(m) })} />}{plan && <button className="b1" onClick={() => ponCrea(x.modo === 's' && lunes > s.hoy ? lunes : s.hoy)}><Ic n="mas" />Nuevo trabajo</button>}</Barra>
      <div className="lienzo cal">{mods.length > 1 && <Seg nombre="Módulo" v={mod} pon={(m) => pon({ mod: m, tipo: '' })} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}
        <section className="tar panel filtra"><Campo t="Tipo">{(id) => <select id={id} value={x.tipo} onChange={(e) => pon({ tipo: e.target.value })}><option value="">Todos</option>{[...new Set([...tipos, ...(x.tipo ? [x.tipo] : [])])].map((t) => <option key={t}>{t}</option>)}</select>}</Campo><Campo t="Técnico">{(id) => <select id={id} value={x.tec} onChange={(e) => pon({ tec: e.target.value })}><option value="">Todos</option><option value="-">Sin asignar</option>{[...new Set([...gente, ...(x.tec && x.tec !== '-' ? [x.tec] : [])])].map((t) => <option key={t}>{t}</option>)}</select>}</Campo>
          <Kpis v={f} pon={ponF} l={[{ k: 'todos', n: T.length, t: 'Trabajos', c: 'sum' }, { k: 'hechos', n: n('hechos'), t: `Hechos ${pct} %`, c: 'k-verde' }, { k: 'pend', n: n('pend'), t: 'Por hacer', c: 'k-ambar' }, { k: 'tarde', n: n('tarde'), t: 'Atrasados', c: 'k-rojo' }, { k: 'fuera', n: n('fuera'), t: 'Fuera límite', c: 'k-rojo' }]} /></section>
        {v.mal ? <Vacio i="sinred" t="No se ha podido cargar" b="Volver a intentar" haz={() => location.reload()}>El calendario necesita conexión.</Vacio> : !v.d ? <HuecoPc /> : x.modo === 's'
          ? <div className="semana">{dias.map((d) => { const l = V.filter((t) => enDia(t) === d), td = T.filter((t) => enDia(t) === d), h = td.filter((t) => t.estado === 'completado').length; return (
            <section key={d} className={`tar dia ${d === s.hoy ? 'hoy' : ''} ${sobre === d ? 'sobre' : ''} ${fest[d] || diaSemana(d) > 5 ? 'libre' : ''}`} aria-label={enLargo(d)} {...suelta(d)}><header><span>{DIAS[diaSemana(d) - 1]!.slice(0, 3)}</span><b>{Number(d.slice(8))}</b><small>{fest[d] || (td.length ? `${h} de ${td.length}` : '')}</small></header><div>{l.map((t) => <Carta key={t.id} t={t} />)}{!l.length && <p className="nadie">{td.length ? 'Nada en este filtro' : 'Libre'}</p>}</div></section>); })}</div>
          : <div className="mes tar"><div className="mes-c">{DIAS.map((d) => <span key={d}>{d.slice(0, 3)}</span>)}</div><div className="mes-d">{dias.map((d) => { const l = V.filter((t) => enDia(t) === d), h = l.filter((t) => t.estado === 'completado').length, tarde = l.some((t) => estaAtrasado(t, s.hoy) || estaFuera(t)), den = mesDe(d) === mes; return den ? (
            <button key={d} className={`${d === s.hoy ? 'hoy' : ''} ${sobre === d ? 'sobre' : ''} ${fest[d] || diaSemana(d) > 5 ? 'libre' : ''}`} aria-label={`${enLargo(d)}${fest[d] ? `, ${fest[d]}` : ''}: ${h} hechos de ${l.length}`} onClick={() => pon({ modo: 's', dia: d })}><b>{Number(d.slice(8))}</b><small>{fest[d] ?? ''}</small>{l.length > 0 && <><span className={tarde ? 'mal' : ''}>{tarde && <Ic n="alerta" />}{h} de {l.length}</span><i><i style={{ width: `${(h / l.length) * 100}%` }} /></i></>}</button>) : <span key={d} className="no" />; })}</div></div>}</div>
      {crea && <FormTrabajo dia={crea} cierra={() => ponCrea(null)} />}</main>
  );
}
