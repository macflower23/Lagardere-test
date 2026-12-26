// La planificación: la hoja de un día, la semana y el mes. En Vigo es la vista Calendario de Actuaciones.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { diaSemana, lunesDe, mesDe, nombreMes, primerDia, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { estaFuera } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { cuentaEn, deNadie, hojaDe, llevaTabla, repartoDe, SECCIONES, seccionDe, sigueEn, tramosDe, yaEsta, type Hoja } from '../../../comun/plan.ts';
import { Ic } from '../../iconos.tsx';
import { ficha, puedo, sinLeer, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Busca, cuantos as cuantosF, Elegidos, enPuestos, Fallida, Fecha, Franja, Hueco, NoCoincide, Parcial, Puestos, recuerda, Seg, Total, vaTarde, VentanaFiltros, type Filtros, type FiltroF } from '../../piezas.tsx';
import { aTarjeta } from '../../piezas/foco.ts';
import { aSitio } from '../../piezas/foco.ts';
import { abre, capas, dejaPaso, sueltaPaso, ve, vuelvePaso } from '../../ruta.ts';
import { usePrevistos, type Previstos } from '../../vivo.ts';
import { Actuacion, coincide, lleva, NoLeido, usaOrden } from '../comun.tsx';
import { useCambio } from '../estados.tsx';
import { deCampo } from '../marco/estructura.ts';
import { useFestivos } from '../mantenimientos/Repetir.tsx';
import { crea, usaCrear, usaDia } from '../marco/Crear.tsx';
import { HojaDia, Tira } from './Dia.tsx';
import { CERCA, cuantos, leeDesde, useMando, type Nada } from './Mando.tsx';
import { Mes } from './Mes.tsx';
import { ordenS, Semana } from './Semana.tsx';
import { medidaDe } from './Trabajo.tsx';

type Modo = 'd' | 's' | 'm';
/** Al abrir un trabajo y volver, la planificación sigue donde estaba. `de`: la pestaña de la que se vino; `*`, se pidió un día suelto. */
interface Previo { ap: string; modo: Modo; dia: Dia; mod: Modulo | 'todo'; f: Filtros; q: string; de?: string }
/** Uno por aeropuerto: mirar el calendario de uno no mueve el del otro. */
const previos = new Map<string, Previo>();
const ESTRECHO = matchMedia('(max-width:700px)');
const LIBRE = { mod: 'todo' as const, f: {}, q: '' };
/** Y lo cerrado, desde hace estos. */
const ATRAS = 7;
/** Abre la planificación en un día. */
/** Por una dirección de antes, el calendario empieza con todo junto, como entonces; no filtrado por la pestaña en la que vive. Si ya se ha dicho a qué día va (`alDia`), no se toca. */
export const conTodo = (ap: string, hoy: Dia) => { const p = previos.get(ap); if (p?.de !== '*') previos.set(ap, { ...(p ?? { ap, modo: innerWidth > 700 ? 's' : 'd', dia: hoy }), ...LIBRE, de: '*' }); };
/** De vuelta del plano: a ese día. Si ya sale en la semana o el mes que se miraba, se deja como estaba. */
export const vuelveA = (ap: string, dia: Dia) => {
  const p = previos.get(ap), sale = p && (p.modo === 's' ? lunesDe(p.dia) === lunesDe(dia) : p.modo === 'm' && mesDe(p.dia) === mesDe(dia));
  if (!sale) previos.set(ap, { ...(p ?? { ap, ...LIBRE }), modo: 'd', dia });
  ve('planificacion');
  aSitio(() => document.querySelector<HTMLElement>(`button[data-dia="${dia}"]`) ?? document.querySelector<HTMLElement>('button.add[aria-label^="Añadir en Desbroc"]'));
};
export const alDia = (ap: string, dia: Dia) => { previos.set(ap, { ap, modo: 'd', dia, ...LIBRE, de: '*' }); ve('planificacion'); };

const soloMes = (mes: string) => nombreMes(mes).split(' ')[0]!.toLowerCase();
const nombreT = (t: Vista) => t.categoria || t.titulo;
const esDe = (t: Vista, k: string) => repartoDe([t]).some((r) => (r.uid || '-') === k);
const alfa = (a: readonly string[], b: readonly string[]) => a[1]!.localeCompare(b[1]!, 'es');
const orden = (l: Vista[]) => { const m = new Map<Dia, Vista[]>(); for (const t of l) { const d = cuentaEn(t); if (d) m.set(d, [...(m.get(d) ?? []), t]); } return m; };

const esControl = (t: Vista, mes: string) => seccionDe(t) === 'mensual' && mesDe(t.previsto) === mes;
/** El control de un mes. Suele ser del día 1; si no está ahí ni en lo que ya se sabe, se hizo otro día y se mira el mes entero. `v`, lo que ya se lee, va de `de` a `a`.
 *  `busca`: aún no se sabe si lo hay (`va`) o no se ha podido saber (`mal`). Solo sin eso se puede decir que falta. */
function useControl(mes: string | null, T: Vista[], v: Previstos, de: Dia, a: Dia): { l: Vista[]; busca: 'va' | 'mal' | '' } {
  const ini = mes ? primerDia(mes) : null, fin = mes ? ultimoDia(mes) : '', dentro = !!ini && ini >= de && ini <= a, suelto = usePrevistos(dentro ? [] : ['vegetacion'], ini, ini ?? '', true), uno = dentro ? v : suelto,
    junta = (...L: (Vista[] | null)[]) => (mes ? [...new Map(L.flatMap((l) => l ?? []).filter((t) => esControl(t, mes)).map((t) => [t.id, t])).values()] : []), l1 = useMemo(() => junta(T, v.d, uno.d), [mes, T, v.d, uno.d]),
    resto = usePrevistos(uno.d && !l1.length && !(dentro && fin <= a) ? ['vegetacion'] : [], ini, fin, true), todo = dentro && fin <= a ? v : resto, l = useMemo(() => (l1.length ? l1 : junta(todo.d)), [l1, todo.d]);
  return { l, busca: !mes || l.length || (uno.d && !uno.parte && todo.d && !todo.parte) ? '' : uno.mal || uno.parte || todo.mal || todo.parte ? 'mal' : 'va' };
}

/** `de`: el filtro de la pestaña de la que se viene. */
export function Planificacion({ de: desde, vis, sueltas: deFuera }: { de?: Modulo; /** El cambio de vista de la pestaña: va debajo del buscador, como en la lista */ vis?: ReactNode; /** Cuántas abiertas no tienen día y dónde verlas: todas o, si las que están en curso ya salen aquí, las demás */ sueltas?: { n: number; ve: (quietas: boolean) => void } } = {}) {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], plan = puedo('planificar', s), vigo = !deCampo(ficha(s)), separa = vigo && mods.length > 1, veg = mods.includes('vegetacion');
  const [x, ponX] = useState<Previo>(() => { const previo = previos.get(s.ap); return previo ? { ...previo, ...(desde && previo.de !== '*' && previo.de !== desde && { ...LIBRE, mod: desde }), de: desde ?? '' } : { ap: s.ap, de: desde ?? '', modo: desde && innerWidth > 700 ? 's' : 'd', dia: s.hoy, ...LIBRE, mod: desde ?? 'todo' }; });
  previos.set(x.ap, x);
  const pon = (c: Partial<Previo>) => ponX((a) => ({ ...a, ...c })), mod: Modulo | 'todo' = x.mod !== 'todo' && mods.includes(x.mod) ? x.mod : 'todo', suyos = useMemo(() => (mod === 'todo' ? mods : [mod]), [mod, mods]), fest = useFestivos()?.dias ?? {}, mes = mesDe(x.dia), lunes = lunesDe(x.dia), enDia = x.modo === 'd', hoy = x.dia === s.hoy;

  /* ---------- Qué hay esos días ---------- */
  const [de, a] = x.modo === 'm' ? [primerDia(mes), ultimoDia(mes)] : [lunes, sumaDias(lunes, 6)], cerca = sumaDias(s.hoy, CERCA),
    antes = leeDesde(de, s.hoy), v = usePrevistos(mods, antes, a, true), T = trabajos(s);
  // Una semana puede pisar dos meses: cada uno tiene su control, se entre por el día que se entre.
  const meses = x.modo === 's' && mesDe(a) !== mesDe(de) ? [mesDe(de), mesDe(a)] : [mes], C1 = useControl(veg ? meses[0]! : null, T, v, antes, a), C2 = useControl(veg ? (meses[1] ?? null) : null, T, v, antes, a);
  const entero = useMemo(() => [...new Map([...T, ...(v.d ?? []), ...C1.l, ...C2.l].map((t) => [t.id, t])).values()], [T, v.d, C1.l, C2.l]), todo = useMemo(() => entero.filter((t) => suyos.includes(t.modulo)), [entero, suyos]);
  // Lo de hoy ya está en el aparato: se ve sin esperar a la semana, pero solo con todos los módulos. Si alguno no llega, sale lo que haya, sin cifras.
  const leido = suyos.every((m) => s.leidos.includes(m)), listo = enDia && hoy ? leido || ((v.mal || !!v.d) && suyos.some((m) => s.leidos.includes(m))) : !!v.d, mal = v.mal && !listo, espera = s.carga === 'cargando' || (!listo && !mal), rota = mal || (sinLeer(s) && !v.d);
  // Sin conexión, de los días lejanos solo está lo que se llegó a guardar: si no se leyó entero, puede faltar algo y no se cuenta. Lo que sigue abierto de antes solo está en lo del aparato.
  const sabeDe = (leido: boolean) => (d: Dia) => (!!v.d && !v.parte && (leido || d < s.hoy)) || (leido && d >= sumaDias(s.hoy, -ATRAS) && d <= cerca), sabe = sabeDe(leido), parte = enDia ? !sabe(x.dia) : !sabe(de) || !sabe(a);
  const hojas = useMemo(() => new Map<Dia, Hoja<Vista>>(), [todo, s.hoy, suyos]), hoja = (d: Dia) => { let h = hojas.get(d); if (!h) hojas.set(d, (h = hojaDe(todo, d, s.hoy, suyos))); return h; }, h = hoja(x.dia);
  // Mirando un solo módulo, un día sin nada suyo no está libre si lo tiene del otro: se dice cuánto.
  const otros = mods.filter((m) => !suyos.includes(m)), sabeO = sabeDe(otros.every((m) => s.leidos.includes(m))), ajenos = useMemo(() => entero.filter((t) => !suyos.includes(t.modulo)), [entero, suyos]), nada = (d: Dia): Nada => {
    const n = otros.length && sabeO(d) ? ajenos.filter((t) => cuentaEn(t) === d || sigueEn(t, d)).length : 0, que = MODULO[otros[0] ?? 'limpieza'], suyo = MODULO[suyos[0] ?? 'limpieza'];
    if (!otros.length || (!n && sabeO(d))) return { t: 'Libre', uno: 'Libre', cero: 'Libre', mas: '', c: '' };
    return { t: `Sin ${suyo.nombre.toLowerCase()}`, uno: suyo.uno.endsWith('a') ? 'Ninguna' : 'Ninguno', cero: '0', mas: n ? `${n} ${(n === 1 ? que.uno : que.nombre).toLowerCase()}` : '', c: n ? `${n} ${que.uno.slice(0, que.uno.startsWith('I') ? 3 : 4).toLowerCase()}.` : '', ...(otros[0] && { mod: otros[0] }) };
  };
  const mensual = suyos.includes('vegetacion') ? C1.l : [];

  /* ---------- Con qué se queda la vista ---------- */
  const deVista = (l: Vista[], y: Hoja<Vista>) => (enDia ? [...y.secciones.flatMap((z) => z.l), ...y.tarde] : l.filter((t) => { const d = cuentaEn(t); return !!d && d >= de && d <= a; })), base = deVista(todo, h);
  const E: readonly (readonly [string, string, (t: Vista) => boolean, string])[] = [['hechos', 'Hechos', yaEsta, 'verde'], ['pend', 'Por hacer', (t) => t.abierto && !vaTarde(t, s.hoy), 'ambar'], ['tarde', 'Atrasados', (t) => vaTarde(t, s.hoy), 'rojo'], ['fuera', 'Fuera de límite', (t) => estaFuera(t) || !!medidaDe(t)?.mal, 'rojo']];
  const tipos = [...new Set([...base.map(nombreT), ...(x.f.tipo ? [x.f.tipo] : [])])].map((t) => [t, t] as const).sort(alfa), gente = repartoDe(base).filter((r) => r.uid).map((r) => [r.uid, r.nombre] as const), nomTec = s.equipo.find((p) => p.uid === x.f.tec)?.nombre;
  // Donde no cabe el conmutador de módulo, va en los filtros. Lo de la pestaña no cuenta como filtro.
  const suyoM = desde ?? 'todo', enF = separa && ESTRECHO.matches, modF = (m: Modulo | 'todo') => (m === suyoM ? '' : m), modos = [['todo', 'Todo'], ...mods.map((m) => [m, MODULO[m].nombre] as const)] as (readonly [Modulo | 'todo', string])[], ponMod = (m: Modulo | 'todo', g: Filtros) => { const { mod: _, ...r } = g; pon({ mod: m, f: m === mod ? r : { ...r, tipo: '' } }); };
  const campos: FiltroF[] = [...(enF ? [{ k: 'mod', t: 'Qué se ve', ops: [...modos].sort(([r]) => (r === suyoM ? -1 : 0)).map(([k, t]) => [modF(k), t] as const) }] : []), ...(vigo ? [{ k: 'est', t: 'Estado', ops: [['', parte ? 'Todos' : `Todos (${base.length})`], ...E.map(([k, t, si]) => [k, parte ? t : `${t} (${base.filter(si).length})`] as const)] as const }] : []), { k: 'tipo', t: 'Tipo', ops: [['', 'Todos'], ...tipos] }, { k: 'tec', t: 'Técnico', ops: [['', 'Todos'], ['-', 'Sin técnico'], ...gente, ...(x.f.tec && x.f.tec !== '-' && !gente.some(([k]) => k === x.f.tec) ? [[x.f.tec, nomTec ?? 'Otra persona'] as const] : [])] }];
  // En el día de Ibiza solo se filtra por persona: lo demás no tendría dónde verse ni quitarse.
  const f: Filtros = enDia && !vigo ? { tec: x.f.tec ?? '' } : { ...x.f, ...(enF && { mod: mod === 'todo' ? '' : modF(mod) }) }, puestos = cuantosF(campos, f), q = vigo ? x.q.trim() : '', cumple = (t: Vista, g: Filtros, est = true) => (!g.tipo || nombreT(t) === g.tipo) && (!g.tec || esDe(t, g.tec)) && (!est || !g.est || !!E.find(([k]) => k === g.est)?.[2](t)) && (!q || coincide(t, q)), filtra = puestos > (f.mod ? 1 : 0) || !!q || (!enDia && !!f.est);
  const deF = (g: Filtros) => (enF ? ((g.mod || suyoM) as Modulo | 'todo') : mod), otroMod = (m: Modulo | 'todo') => { const M = m === 'todo' ? mods : [m], l = entero.filter((t) => M.includes(t.modulo)); return deVista(l, hojaDe(l, x.dia, s.hoy, M)); };
  const S = base.filter((t) => cumple(t, f, false)), V = base.filter((t) => cumple(t, f)), quita = () => pon({ f: {}, q: '', ...(f.mod && { mod: suyoM }) }), [ventana, ponVentana] = useState(false);
  const por = ordenS(SECCIONES, vigo), pre = enDia ? null : { todo: orden(S), ver: orden([...V].sort(por)) }, D = enDia ? [] : tramosDe(todo, de, a).filter((t) => cumple(t, f, false)), tramos = D.filter((t) => cumple(t, f)), dias: Dia[] = [];
  if (!enDia) for (let d = lunesDe(de); d <= a || dias.length % 7; d = sumaDias(d, 1)) dias.push(d);

  /* ---------- Elegir varios ---------- */
  // Solo cuenta lo que se ve: lo que esconde un filtro no se mueve ni se quita sin querer.
  const [el, ponEl] = useState<Map<string, Vista> | null>(null), ult = useRef(''), L = el ? [...el.values()].map((t) => todo.find((y) => y.id === t.id) ?? t).filter((t) => t.abierto && cumple(t, f)) : [], orde = enDia ? base.filter((t) => cumple(t, f)) : [];
  /** Con el teclado, el sitio donde queda el foco se trae a la vista; con el ratón o con el dedo nada debe saltar. */
  const aFila = (k: string | undefined, tecla: boolean) => setTimeout(() => {
    if (k && tecla) return aTarjeta(k);
    const x = (k && document.querySelector<HTMLElement>(`.tra[data-k="${CSS.escape(k)}"]>button:nth-child(2)`)) || [...document.querySelectorAll<HTMLElement>('[data-elegir]')].find((y) => y.offsetParent);
    x?.focus({ preventScroll: true }); if (tecla) x?.scrollIntoView({ block: 'center' });
  }), conTecla = () => !!document.activeElement?.matches(':focus-visible');
  // Al dejar de elegir se sigue en la fila en la que se estaba; sin haber tocado ninguna, en el botón con el que se empezó.
  const deja = () => { const a = document.activeElement?.closest<HTMLElement>('.tra')?.dataset.k ?? ult.current; aFila(document.querySelector(`.tra[data-k="${CSS.escape(a)}"]`) ? a : undefined, conTecla()); ponEl(null); };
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
  const { cambia, capa } = useCambio(), mando = useMando({ dia: x.dia, varios: !enDia, lista: entero, elige: plan ? empieza : undefined, hecho: (que, quedan) => {
    if (!el) return;
    // Tras poner técnico se sigue eligiendo si queda alguno sin repartir.
    if (quedan.length || (que === 'tec' && h.sinTecnico.some((t) => !el.has(t.id)))) ponEl(new Map(quedan.map((t) => [t.id, t])));
    else {
      // Se acaba de repartir lo que había: a la primera de las tocadas o, si ya no está ese día, a la siguiente.
      const i = orde.findIndex((t) => el.has(t.id)), k = (que === 'tec' ? orde[i] : (orde.slice(i).find((t) => !el.has(t.id)) ?? orde.findLast((t) => !el.has(t.id))))?.id;
      aFila(k, conTecla()); ponEl(null);
    }
  } });
  // Se mira antes que nadie (captura): si hay una ventana abierta, ese Escape es suyo.
  useEffect(() => { if (!el) return; const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape' && !capas.length) deja(); }; addEventListener('keydown', tecla, true); return () => removeEventListener('keydown', tecla, true); }, [!!el]);
  useEffect(() => ponEl(null), [s.ap, x.modo === 'd']);

  /* ---------- Lo que se crea y la lista desde la que se abre una ficha ---------- */
  // En semana y en mes, lo nuevo va al primer día de lo que se ve, si aún no ha llegado; si no, a hoy.
  const nuevo = enDia ? x.dia : de > s.hoy ? de : s.hoy;
  usaDia(nuevo);
  usaCrear(plan && veg ? [{ i: 'rayo', t: 'Extraordinaria', s: 'Lo que manda sobre el resto del día', haz: () => crea('extra', { dia: nuevo }) }] : []);
  usaOrden(x.modo === 'm' ? [] : enDia ? orde.map((t) => t.id) : [...new Set([...tramos, ...dias.flatMap((d) => pre!.ver.get(d) ?? [])].map((t) => t.id))]);

  // Del mes o de la semana a un día: «atrás» vuelve a donde se estaba, con el foco en el día que se tocó.
  const vuelta = useRef<Pick<Previo, 'modo' | 'dia'> | null>(null);
  useEffect(() => sueltaPaso, []);
  const dia = (d: Dia) => {
    vuelta.current = { modo: x.modo, dia: x.dia };
    dejaPaso(() => { const y = vuelta.current; vuelta.current = null; if (!y) return; pon(y); let n = 0; const va = () => { const b = document.querySelector<HTMLElement>(`[data-dia="${d}"]`); if (b) b.focus(); else if (n++ < 40) setTimeout(va, 60); }; setTimeout(va, 60); });
    pon({ dia: d, modo: 'd' });
  }, aModo = (modo: Modo) => { if (vuelta.current?.modo === modo && enDia) { vuelta.current.dia = x.dia; if (vuelvePaso()) return; } pon({ modo }); };
  const botF = <button type="button" className={`b2${puestos ? ' con' : ''}`} aria-haspopup="dialog" aria-label={puestos ? `Filtros, ${puestos} puestos` : 'Filtros'} onClick={() => ponVentana(true)}><Ic n="embudo" /><span className="t7">Filtros{puestos > 0 && ` · ${puestos}`}</span></button>;
  const periodo = <Seg nombre="Periodo" v={x.modo} pon={aModo} ops={[['d', 'Día'], ['s', 'Semana'], ['m', 'Mes']]} />, fecha = <Fecha p={x.modo} v={x.dia} hoy={s.hoy} pon={(d) => pon({ dia: d })} nota={enDia ? [hoy && 'Hoy', fest[x.dia] || (diaSemana(x.dia) > 5 && x.dia.slice(0, 4) === s.hoy.slice(0, 4) && 'Fin de semana')].filter(Boolean).join(' · ') : undefined} />;
  // En esta semana, los mismos que cuenta hoy y que enseña «De antes» en Avisos. En una que viene, los que cuenta su lunes: también los de hoy que sigan sin resolver.
  const luego = de > s.hoy, viejos = x.modo === 's' && a >= s.hoy ? hojaDe(todo, luego ? de : s.hoy, s.hoy, suyos).otros.filter((t) => t.abierto && seccionDe(t) === 'avisos' && cumple(t, luego ? { tec: f.tec ?? '' } : f)).length : 0,
    nadie = plan && !vigo && x.modo === 's' && !f.tec && !parte ? new Set([...base, ...tramosDe(todo, de, a)].filter(deNadie)).size : 0;
  // Las que hoy ya salen como «En curso sin día puesto» no son «otras».
  const quietas = enDia && hoy, sueltas = { n: !deFuera || mod === 'preventivos' ? 0 : deFuera.n - (quietas ? h.otros.filter((t) => t.abierto && t.sinFecha).length : 0), ve: () => deFuera?.ve(quietas) }, botS = sueltas.n > 0 && !el && <button type="button" className="b2 mas-l ancha" onClick={sueltas.ve}>{sueltas.n === 1 ? 'Otra abierta sin día puesto' : `Otras ${sueltas.n} abiertas sin día puesto`}</button>;
  const nadaV = (d: Dia): Nada => (f.tec || f.tipo || q ? { t: 'Ninguno', uno: 'Ninguno', cero: '0', mas: '', c: '' } : nada(d));
  const botE = <button type="button" data-elegir className={`b2 bot-e${el ? ' on' : ''}`} aria-label={el ? 'Terminar de elegir' : 'Seleccionar varios'} onClick={() => { if (el) return deja(); ult.current = ''; ponEl(new Map()); }}><Ic n={el ? 'ok' : 'elige'} /><span className="t7">{el ? 'Terminar' : 'Seleccionar'}</span></button>;
  // En el móvil, el mes empieza por el calendario: los totales, debajo.
  const totales = !enDia && !vigo && !parte && <Total n={S.length} t="Trabajos" m={2} on={(k) => x.f.est === k} pon={(k) => pon({ f: { ...x.f, est: x.f.est === k ? '' : k } })} limpia={() => pon({ f: { ...x.f, est: '' } })} grupos={[{ l: E.map(([k, t, si, c]) => ({ k, t, c, n: S.filter(si).length })) }]} />, mesMovil = x.modo === 'm' && matchMedia('(max-width:700px)').matches;
  return (
    <>{vigo ? <><Busca v={x.q} pon={(t) => pon({ q: t })} que="Buscar trabajo…" n={puestos} filtros={() => ponVentana(true)} />{vis}<div className={`herr cal${x.modo === 's' ? ' sem' : ''}${separa ? '' : ' dos-h'}${enDia && plan ? '' : ' sin-e'}`}>{periodo}{fecha}{separa && <Seg c="t7" nombre="Qué se ve" v={mod} pon={(m) => ponMod(m, x.f)} ops={modos} />}{enDia && plan && botE}</div></>
      : <div className={`herr pla${x.modo === 's' ? ' sem' : ''}${enDia && !plan ? ' dos-h' : ''}`}>{periodo}{fecha}{!enDia ? botF : plan && botE}</div>}
      {rota ? sinLeer(s) ? <NoLeido t="No se ha podido cargar la planificación" {...(mod !== 'todo' && { mod })} fila={(t) => <Actuacion key={t.id} t={t} />} /> : <Fallida t="No se ha podido cargar">{s.enLinea ? 'Vuelve a intentarlo. No significa que no haya nada.' : 'Sin conexión solo se ve el día de hoy.'}</Fallida>
        : espera ? <Hueco altos={enDia ? [64, 60, 76, 76, 60, 76, 76, 76] : x.modo === 's' ? [92, 48, 420] : [92, 24, 92, 92, 92, 92, 92]} />
          : <>{enDia && <Tira dia={x.dia} nada={nada} si={!!el} pon={(d) => pon({ dia: d })} hoja={(d) => ((v.d || d === s.hoy) && sabe(d) ? hoja(d) : null)} />}
            {parte && <Parcial />}
            {!mesMovil && totales}
            <Puestos l={[...enPuestos(campos.map((c) => (c.k === 'est' ? { ...c, ops: E.map(([k, t]) => [k, t] as const) } : c)), f, (g) => ponMod(g.mod ? (g.mod as Modulo) : f.mod ? suyoM : mod, { ...x.f, ...g }))]} todo={quita} />
            {enDia ? <HojaDia key={x.dia} dia={x.dia} l={todo} h={h} mensual={mensual} busca={C1.busca} parte={parte} pasa={filtra ? (t) => cumple(t, f) : null} quitaFiltros={quita} mando={mando} reabre={(t) => cambia(t, 'previsto')} elige={elige} empieza={empieza} nada={nada(x.dia)} verTodo={() => ponMod('todo', x.f)} quien={x.f.tec ?? ''} ponQuien={(k) => pon({ f: { ...x.f, tec: k } })} sueltas={sueltas} />
              : filtra && !V.length && !tramos.length && base.length ? <NoCoincide uno="Ninguno" quita={quita} />
                : x.modo === 's' ? <><div className="frs">{[C1, C2].map(({ l }, i) => { const t = l.find((y) => y.abierto) ?? l[0], ll = t && llevaTabla(t); return t && ll && cumple(t, f) && <Franja key={t.id} i="regla" k={t.abierto ? 'azul' : 'verde'} t={<>Checklist {meses[1] ? `de ${soloMes(meses[i]!)}` : 'mensual'} · <span>{t.abierto ? `${ll.n} de ${ll.de}` : 'hecho'}</span></>} s={t.abierto ? 'RGS03' : ''} haz={() => abre(t.id)} />; })}{viejos > 0 && <Franja i="campana" k="ambar" t={viejos === 1 ? '1 aviso sigue abierto' : `${viejos} avisos siguen abiertos`} s={luego ? 'De antes de esa semana' : 'De antes de hoy'} haz={() => (luego ? dia(de) : lleva('avisos', { celdas: ['avisos', 'antes'], f: { ...(f.tec && { tecnico: f.tec === '-' ? '-' : (nomTec ?? '') }), ...(f.tipo && { categoria: f.tipo }) } }))} />}{nadie > 0 && <Franja i="persona" k="ambar" t={`${nadie} sin técnico`} s="Ver solo esos" haz={() => { pon({ f: { ...x.f, tec: '-' } }); setTimeout(() => document.querySelector<HTMLElement>('.puestos button')?.focus({ preventScroll: true })); }} />}</div>
                  <Semana nada={nadaV} dias={dias} todo={pre!.todo} ver={pre!.ver} tramos={tramos} duran={D} fest={fest} rotulos={!vigo} sabe={sabe} mando={mando} dia={dia} /></>
                  : <><Mes nada={nadaV} dias={dias} mes={mes} ver={pre!.ver} tramos={tramos} fest={fest} sabe={sabe} mando={mando} dia={dia} />{mesMovil && totales}{!vigo && mods.length > 1 && mes <= mesDe(s.hoy) && <button type="button" className="b2 mas-l ancha" onClick={() => { recuerda('partes', { doc: 'informe', mes }); ve('partes'); }}><Ic n="doc" />Informe de {soloMes(mes)}</button>}</>}{!enDia && botS}</>}
      {/* Cuántos quedan con el filtro o, al elegir, cuántos van y dónde está la barra: es lo último del recorrido. */}<p className="sr" role="status">{el && enDia ? `${L.length ? cuantos(L.length, 'elegido') : 'Eligiendo'}. Abajo: Técnico, Día${veg ? ', Plano' : ''} y Quitar` : filtra && !parte && !espera && !rota ? `${cuantos(new Set([...V, ...tramos]).size)} con ese filtro` : ''}</p>
      {el && enDia && <Elegidos t={L.length ? cuantos(L.length, 'elegido') : 'Toca los trabajos'} fuera={deja} n={veg ? 4 : 3}><button type="button" className="b1" disabled={!L.length} onClick={() => mando.tecnico(L)}><Ic n="persona" />Técnico</button><button type="button" className="b2" disabled={!L.length} onClick={() => mando.cambiaDia(L)}><Ic n="plan" />Día</button>{veg && <button type="button" className="b2" disabled={!L.length} onClick={() => mando.plano(L)}><Ic n="mapa" />Plano</button>}<button type="button" className="b2" disabled={!L.length} onClick={() => mando.quita(L)}><Ic n="borrar" />Quitar</button></Elegidos>}
      {ventana && <VentanaFiltros campos={campos} v={{ ...x.f, ...(enF && { mod: modF(mod) }) }} pon={(g) => ponMod(deF(g), g)} cuenta={(g) => (deF(g) === mod ? base : otroMod(deF(g))).filter((t) => cumple(t, g)).length} cierra={() => ponVentana(false)} />}{mando.capa}{capa}</>
  );
}
