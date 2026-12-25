// La planificación: la hoja de un día, la semana y el mes. En Vigo es la vista Calendario de Actuaciones.
import { useEffect, useMemo, useRef, useState } from 'react';
import { diaSemana, lunesDe, mesDe, nombreMes, primerDia, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { estaFuera } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { cuentaEn, hojaDe, llevaTabla, repartoDe, SECCIONES, seccionDe, type Hoja } from '../../../comun/plan.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, puedo, trabajoDeBaja, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Busca, cuantos as cuantosF, Elegidos, enPuestos, Fallida, Fecha, Franja, Hueco, NoCoincide, Puestos, recuerda, Seg, Total, vaTarde, VentanaFiltros, type Filtros, type FiltroF } from '../../piezas.tsx';
import { abre, capas, ve } from '../../ruta.ts';
import { usePrevistos } from '../../vivo.ts';
import { coincide, lleva, usaOrden } from '../comun.tsx';
import { useCambio } from '../estados.tsx';
import { useFestivos } from '../mantenimientos/Repetir.tsx';
import { crea, usaCrear, usaDia } from '../marco/Crear.tsx';
import { HojaDia, Tira } from './Dia.tsx';
import { cuantos, useMando } from './Mando.tsx';
import { Mes } from './Mes.tsx';
import { ordenS, Semana } from './Semana.tsx';

type Modo = 'd' | 's' | 'm';
/** Al abrir un trabajo y volver, la planificación sigue donde estaba. `de`: la pestaña de la que se vino; `*`, se pidió un día suelto. */
interface Previo { ap: string; modo: Modo; dia: Dia; mod: Modulo | 'todo'; f: Filtros; q: string; de?: string }
let previo: Previo | null = null;
const LIBRE = { mod: 'todo' as const, f: {}, q: '' };
/** Abre la planificación en un día. */
export const alDia = (ap: string, dia: Dia) => { previo = { ap, modo: 'd', dia, ...LIBRE, de: '*' }; ve('planificacion'); };

const nombreT = (t: Vista) => t.categoria || t.titulo;
const esDe = (t: Vista, k: string) => repartoDe([t]).some((r) => (r.uid || '-') === k);
const alfa = (a: readonly string[], b: readonly string[]) => a[1]!.localeCompare(b[1]!, 'es');
const orden = (l: Vista[]) => { const m = new Map<Dia, Vista[]>(); for (const t of l) { const d = cuentaEn(t); if (d) m.set(d, [...(m.get(d) ?? []), t]); } return m; };

/** `de`: el filtro de la pestaña de la que se viene. */
export function Planificacion({ de: desde }: { de?: Modulo } = {}) {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], plan = puedo('planificar', s), vigo = mods.includes('incidencias'), separa = vigo && mods.length > 1, veg = mods.includes('vegetacion');
  const [x, ponX] = useState<Previo>(() => (previo?.ap === s.ap ? { ...previo, ...(desde && previo.de !== '*' && previo.de !== desde && { ...LIBRE, mod: desde }), de: desde ?? '' } : { ap: s.ap, de: desde ?? '', modo: desde && innerWidth > 700 ? 's' : 'd', dia: s.hoy, ...LIBRE, mod: desde ?? 'todo' }));
  previo = x;
  const pon = (c: Partial<Previo>) => ponX((a) => ({ ...a, ...c })), mod: Modulo | 'todo' = x.mod !== 'todo' && mods.includes(x.mod) ? x.mod : 'todo', suyos = useMemo(() => (mod === 'todo' ? mods : [mod]), [mod, mods]), fest = useFestivos()?.dias ?? {}, mes = mesDe(x.dia), lunes = lunesDe(x.dia), enDia = x.modo === 'd', hoy = x.dia === s.hoy;

  /* ---------- Qué hay esos días ---------- */
  const [de, a] = x.modo === 'm' ? [primerDia(mes), ultimoDia(mes)] : [lunes, sumaDias(lunes, 6)], v = usePrevistos(mods, de, a, true), rgs = usePrevistos(veg ? ['vegetacion'] : [], primerDia(mes), primerDia(mes), true).d, T = trabajos(s);
  // Lo de hoy ya está en el móvil: se ve sin esperar a la semana. Y lo quitado aquí no sigue saliendo hasta que lo sepa el servidor.
  const todo = useMemo(() => [...new Map([...T, ...(v.d ?? []), ...(rgs ?? [])].map((t) => [t.id, t])).values()].filter((t) => suyos.includes(t.modulo) && !trabajoDeBaja(t.id)), [T, v.d, rgs, suyos]);
  // Con solo una parte en el móvil y sin red, lo que falta puede no llegar nunca: a los diez segundos se dice.
  const pide = [s.ap, de, a].join(), [tarda, ponTarda] = useState('');
  useEffect(() => { if (v.d) return; const r = setTimeout(() => ponTarda(pide), 10_000); return () => clearTimeout(r); }, [pide, !v.d]);
  const listo = (enDia && hoy) || !!v.d, mal = (v.mal || tarda === pide) && !listo, espera = s.carga === 'cargando' || (!listo && !mal), rota = mal || (s.carga === 'error' && !T.length && !v.d);
  const hojas = useMemo(() => new Map<Dia, Hoja<Vista>>(), [todo, s.hoy, suyos]), hoja = (d: Dia) => { let h = hojas.get(d); if (!h) hojas.set(d, (h = hojaDe(todo, d, s.hoy, suyos))); return h; }, h = hoja(x.dia);
  const mensual = todo.filter((t) => seccionDe(t) === 'mensual' && mesDe(t.previsto) === mes), control = mensual.find((t) => t.abierto) ?? mensual[0];

  /* ---------- Con qué se queda la vista ---------- */
  const base = enDia ? [...h.secciones.flatMap((y) => y.l), ...h.tarde] : todo.filter((t) => { const d = cuentaEn(t); return !!d && d >= de && d <= a; });
  const E: readonly (readonly [string, string, (t: Vista) => boolean, string])[] = [['hechos', 'Hechos', (t) => t.estado === 'completado', 'verde'], ['pend', 'Por hacer', (t) => t.abierto && !vaTarde(t, s.hoy), 'ambar'], ['tarde', 'Atrasados', (t) => vaTarde(t, s.hoy), 'rojo'], ['fuera', 'Fuera de límite', estaFuera, 'rojo']];
  const tipos = [...new Set([...base.map(nombreT), ...(x.f.tipo ? [x.f.tipo] : [])])].map((t) => [t, t] as const).sort(alfa), gente = repartoDe(base).filter((r) => r.uid).map((r) => [r.uid, r.nombre] as const), nomTec = s.equipo.find((p) => p.uid === x.f.tec)?.nombre;
  const campos: FiltroF[] = [...(vigo ? [{ k: 'est', t: 'Estado', ops: [['', `Todos (${base.length})`], ...E.map(([k, t, si]) => [k, `${t} (${base.filter(si).length})`] as const)] as const }] : []), { k: 'tipo', t: 'Tipo', ops: [['', 'Todos'], ...tipos] }, { k: 'tec', t: 'Técnico', ops: [['', 'Todos'], ['-', 'Sin técnico'], ...gente, ...(x.f.tec && x.f.tec !== '-' && !gente.some(([k]) => k === x.f.tec) ? [[x.f.tec, nomTec ?? 'Otra persona'] as const] : [])] }];
  // En el día de Ibiza solo se filtra por persona: lo demás no tendría dónde verse ni quitarse.
  const f: Filtros = enDia && !vigo ? { tec: x.f.tec ?? '' } : x.f, puestos = cuantosF(campos, f), q = vigo ? x.q.trim() : '', cumple = (t: Vista, g: Filtros, est = true) => (!g.tipo || nombreT(t) === g.tipo) && (!g.tec || esDe(t, g.tec)) && (!est || !g.est || !!E.find(([k]) => k === g.est)?.[2](t)) && (!q || coincide(t, q)), filtra = puestos > 0 || !!q || (!enDia && !!f.est);
  const S = base.filter((t) => cumple(t, f, false)), V = base.filter((t) => cumple(t, f)), quita = () => pon({ f: {}, q: '' }), [ventana, ponVentana] = useState(false);
  const por = ordenS(SECCIONES, vigo), pre = enDia ? null : { todo: orden(S), ver: orden([...V].sort(por)) }, dias: Dia[] = [];
  if (!enDia) for (let d = lunesDe(de); d <= a || dias.length % 7; d = sumaDias(d, 1)) dias.push(d);

  /* ---------- Elegir varios ---------- */
  const [el, ponEl] = useState<Map<string, Vista> | null>(null), ult = useRef(''), L = el ? [...el.values()].map((t) => todo.find((y) => y.id === t.id) ?? t).filter((t) => t.abierto) : [], orde = enDia ? base.filter((t) => cumple(t, f)) : [];
  const empieza = (l: Vista[]) => { ult.current = l[0]?.id ?? ''; if (x.modo !== 'd') pon({ modo: 'd', dia: l[0] ? (cuentaEn(l[0]) ?? x.dia) : x.dia }); ponEl(new Map(l.map((t) => [t.id, t]))); };
  const elige = el && enDia ? {
    on: (id: string) => el.has(id),
    toca: (l: Vista[], seguidas?: boolean) => {
      const m = new Map(el), i = orde.findIndex((t) => t.id === ult.current), j = orde.findIndex((t) => t.id === l[0]?.id), abiertos = l.filter((t) => t.abierto);
      // Con mayúsculas, desde el último tocado hasta este.
      if (seguidas && i >= 0 && j >= 0) for (const t of orde.slice(Math.min(i, j), Math.max(i, j) + 1)) { if (t.abierto) m.set(t.id, t); }
      else if (abiertos.every((t) => m.has(t.id))) for (const t of abiertos) m.delete(t.id);
      else for (const t of abiertos) m.set(t.id, t);
      ult.current = l[0]?.id ?? ''; ponEl(m);
    },
  } : undefined;
  const { cambia, capa } = useCambio(), mando = useMando({ dia: x.dia, lista: todo, elige: plan ? empieza : undefined, hecho: (que, quedan) => {
    if (!el) return;
    // Tras poner técnico se sigue eligiendo si queda alguno sin repartir.
    if (quedan.length || (que === 'tec' && h.sinTecnico.some((t) => !el.has(t.id)))) ponEl(new Map(quedan.map((t) => [t.id, t]))); else ponEl(null);
  } });
  useEffect(() => { if (!el) return; const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !capas.length) ponEl(null); }; addEventListener('keydown', tecla); return () => removeEventListener('keydown', tecla); }, [!!el]);
  useEffect(() => ponEl(null), [s.ap, x.modo === 'd']);

  /* ---------- Lo que se crea y la lista desde la que se abre una ficha ---------- */
  // En semana y en mes, lo nuevo va al primer día de lo que se ve, si aún no ha llegado; si no, a hoy.
  const nuevo = enDia ? x.dia : de > s.hoy ? de : s.hoy, [ya, ponYa] = useState(false);
  usaDia(nuevo);
  usaCrear(plan && veg ? [{ i: 'rayo', t: 'Extraordinaria', s: 'Lo que manda sobre el resto del día', haz: () => crea('extra', { dia: nuevo }) }] : []);
  // La lista que envuelve al calendario de Vigo dice la suya al montarse; esta va detrás.
  useEffect(() => ponYa(true), []);
  usaOrden(!ya || x.modo === 'm' ? [] : enDia ? orde.map((t) => t.id) : dias.flatMap((d) => (pre!.ver.get(d) ?? []).map((t) => t.id)));

  const dia = (d: Dia) => pon({ dia: d, modo: 'd' }), botF = <button type="button" className={`b2${puestos ? ' con' : ''}`} aria-haspopup="dialog" aria-label={puestos ? `Filtros, ${puestos} puestos` : 'Filtros'} onClick={() => ponVentana(true)}><Ic n="embudo" /><span className="t7">Filtros{puestos > 0 && ` · ${puestos}`}</span></button>;
  const periodo = <Seg nombre="Periodo" v={x.modo} pon={(modo) => pon({ modo })} ops={[['d', 'Día'], ['s', 'Semana'], ['m', 'Mes']]} />, fecha = <Fecha p={x.modo} v={x.dia} hoy={s.hoy} pon={(d) => pon({ dia: d })} nota={enDia ? [hoy && 'Hoy', fest[x.dia] || (diaSemana(x.dia) > 5 && 'Fin de semana')].filter(Boolean).join(' · ') : undefined} />;
  const viejos = x.modo === 's' && a >= s.hoy ? T.filter((t) => t.abierto && suyos.includes(t.modulo) && seccionDe(t) === 'avisos' && (cuentaEn(t) ?? a) < de).sort((p, r) => p.previsto.localeCompare(r.previsto)) : [], ll = control && llevaTabla(control);
  const sueltas = enDia && hoy && !filtra && vigo && desde !== 'incidencias' && mod !== 'preventivos' ? T.filter((t) => t.modulo === 'incidencias' && t.abierto && t.sinFecha && t.estado !== 'curso').length : 0;
  return (
    <>{vigo ? <><Busca v={x.q} pon={(t) => pon({ q: t })} que="Buscar trabajo…" n={puestos} filtros={() => ponVentana(true)} /><div className={`herr cal${separa ? '' : ' dos-h'}`}>{periodo}{fecha}{separa && <Seg nombre="Qué se ve" v={mod} pon={(m) => pon({ mod: m, f: { ...x.f, tipo: '' } })} ops={[['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)]} />}</div></>
      : <div className={`herr pla${enDia && !plan ? ' dos-h' : ''}`}>{periodo}{fecha}{!enDia ? botF : plan && <button type="button" className={`b2${el ? ' on' : ''}`} aria-label={el ? 'Terminar de elegir' : 'Seleccionar varios'} onClick={() => ponEl(el ? null : new Map())}><Ic n={el ? 'ok' : 'elige'} /><span className="t7">{el ? 'Terminar' : 'Seleccionar'}</span></button>}</div>}
      {rota ? <Fallida t="No se ha podido cargar">{s.enLinea ? 'Vuelve a intentarlo. No significa que no haya nada.' : 'Sin conexión solo se ve el día de hoy.'}</Fallida>
        : espera ? <Hueco altos={enDia ? [64, 60, 76, 76, 60, 76, 76, 76] : x.modo === 's' ? [92, 48, 420] : [92, 24, 92, 92, 92, 92, 92]} />
          : <>{enDia && <Tira dia={x.dia} si={!!el} pon={(d) => pon({ dia: d })} hoja={(d) => (v.d || d === s.hoy ? hoja(d) : null)} />}
            {!enDia && !vigo && <Total n={S.length} t="Trabajos" m={2} on={(k) => x.f.est === k} pon={(k) => pon({ f: { ...x.f, est: x.f.est === k ? '' : k } })} limpia={() => pon({ f: { ...x.f, est: '' } })} grupos={[{ l: E.map(([k, t, si, c]) => ({ k, t, c, n: S.filter(si).length })) }]} />}
            <Puestos l={[...enPuestos(campos.map((c) => (c.k === 'est' ? { ...c, ops: E.map(([k, t]) => [k, t] as const) } : c)), f, (g) => pon({ f: { ...x.f, ...g } }))]} todo={quita} />
            {enDia ? <HojaDia key={x.dia} dia={x.dia} l={todo} h={h} mensual={mensual} pasa={filtra ? (t) => cumple(t, f) : null} quitaFiltros={quita} mando={mando} reabre={(t) => cambia(t, 'previsto')} elige={elige} empieza={empieza} quien={x.f.tec ?? ''} ponQuien={(k) => pon({ f: { ...x.f, tec: k } })} sueltas={sueltas} />
              : filtra && !V.length && base.length ? <NoCoincide uno="Ninguno" quita={quita} />
                : x.modo === 's' ? <>{control && ll && <Franja i="regla" k={control.abierto ? 'azul' : 'verde'} t={`Checklist mensual · ${control.abierto ? `${ll.n} de ${ll.de}` : 'hecho'}`} s={control.abierto ? 'Ayudas visuales RGS03' : ''} haz={() => abre(control.id)} />}{viejos.length > 0 && <Franja i="campana" k="ambar" t={viejos.length === 1 ? '1 aviso abierto desde antes' : `${viejos.length} avisos abiertos desde antes`} haz={() => lleva('avisos', { celdas: ['antes'] })} />}
                  <Semana dias={dias} todo={pre!.todo} ver={pre!.ver} fest={fest} mando={mando} dia={dia} /></>
                  : <><Mes dias={dias} mes={mes} ver={pre!.ver} fest={fest} dia={dia} />{!vigo && mods.length > 1 && mes <= mesDe(s.hoy) && <button type="button" className="b2 mas-l ancha" onClick={() => { recuerda('partes', { doc: 'informe', mes }); ve('partes'); }}><Ic n="doc" />Informe de {nombreMes(mes).split(' ')[0]!.toLowerCase()}</button>}</>}</>}
      {el && enDia && <Elegidos t={L.length ? cuantos(L.length, 'elegido') : 'Toca los trabajos'} fuera={() => ponEl(null)} n={veg ? 4 : 3}><button type="button" className="b1" disabled={!L.length} onClick={() => mando.tecnico(L)}><Ic n="persona" />Técnico</button><button type="button" className="b2" disabled={!L.length} onClick={() => mando.cambiaDia(L)}><Ic n="plan" />Día</button>{veg && <button type="button" className="b2" disabled={!L.length} onClick={() => mando.plano(L)}><Ic n="mapa" />Plano</button>}<button type="button" className="b2" disabled={!L.length} onClick={() => mando.quita(L)}><Ic n="borrar" />Quitar</button></Elegidos>}
      {ventana && <VentanaFiltros campos={campos} v={x.f} pon={(g) => pon({ f: g })} cuenta={(g) => base.filter((t) => cumple(t, g)).length} cierra={() => ponVentana(false)} />}{mando.capa}{capa}</>
  );
}
