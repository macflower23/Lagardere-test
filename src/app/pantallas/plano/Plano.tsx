// El plano del aeropuerto. Quien planifica reparte y dibuja también desde la vista de técnico; en el campo, para avisar está la barra de abajo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { leeSitio } from '../../../comun/geo.ts';
import { AVISOS, CATEGORIA, CATEGORIAS_Z, NIVEL, NIVELES, PELIGROS, situa, type CfgVeg, type ClaseZ, type Zona } from '../../../comun/vegetacion.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { COLOR_C, ICONO_N, Mapa, useSitio, type Pin, type Por } from '../../Mapa.tsx';
import { di, puedo, trabajos, useEstado, vuelveACargar, zonas } from '../../nucleo.ts';
import { Ajuste, Hoja, Hueco, Interruptor, Menu, Pregunta, Seg, useRecuerdo, Vacio } from '../../piezas.tsx';
import { abre, abreCapa, CAMPO, ponFreno, quitaCapa, useRuta, type Capa } from '../../ruta.ts';
import { crea } from '../marco/Crear.tsx';
import { vuelveA } from '../planificacion/Planificacion.tsx';
import { EditaZona } from './EditaZona.tsx';
import { abreZona } from './labor.ts';
import { BarraReparto, LoQueToca, usaReparto } from './Planificar.tsx';
import { Reglas } from './Reglas.tsx';

const ICONO_P: Record<string, Icono> = { Avispas: 'bicho', Hormigas: 'bicho', Cucarachas: 'bicho', Ratones: 'bicho', 'Cableado eléctrico': 'rayo' };
/** Avisos, peligros y actuaciones con sitio en el plano. */
export function usaPines(): Pin[] {
  const s = useEstado(), T = trabajos(s);
  return useMemo(() => T.filter((t) => t.abierto && t.punto && !t.zonaId).map((t) => ({ id: t.id, sitio: leeSitio(t.punto!)!, i: ICONO_P[t.categoria] ?? ((PELIGROS as readonly string[]).includes(t.categoria) ? 'alerta' : (AVISOS as readonly string[]).includes(t.categoria) ? 'campana' : 'verde'), c: t.labor === 'peligro' ? '#FF5A52' : t.labor === 'aviso' ? '#FFB938' : '#7BDB4E', t: `${t.categoria}: ${t.titulo}`, haz: () => abre(t.id) })), [T]);
}
export const cuentaN = (Z: Zona[], hoy: string, cfg: CfgVeg) => { const n = { limite: 0, toca: 0, pronto: 0, bien: 0 }; for (const z of Z) if (z.clase !== 'senal') n[situa(z, hoy, cfg).nivel]++; return n; };

const CAPAS = [['area', 'Zonas'], ['vallado', 'Vallados'], ['senal', 'Señales'], ['nombres', 'Nombres'], ['pines', 'Avisos y peligros']] as const;
type Capas = Record<(typeof CAPAS)[number][0], boolean>;
/** Lo que se ve y con qué color se queda como se dejó. */
const INI: { por: Por; f: string; capas: Capas } = { por: 'estado', f: '', capas: { area: true, vallado: true, senal: true, nombres: true, pines: true } };

export function PantallaMapa() {
  const s = useEstado(), r = useRuta(), Z = zonas(s), plan = puedo('planificar', s), avisa = plan || (!CAMPO.includes(r[0] || 'hoy') && puedo('trabajar', s)), [v, ponV] = useRecuerdo('plano', INI), { por, capas } = v;
  const [pedido] = useState(() => { const d = plan ? sessionStorage.getItem('plano-dia') : null; sessionStorage.removeItem('plano-dia'); return d; }), [asigna, ponAsigna] = useState(!!pedido), rep = usaReparto(Z ?? [], asigna, pedido ?? s.hoy);
  const [sel, ponSel] = useState<string | null>(null), [centro, ponCentro] = useState<{ k: string; puntos: number[] } | null>(null), [busca, ponBusca] = useState<{ k: number; id: string } | null>(null), [mira, ponMira] = useState(false), yo = useSitio(mira), pines = usaPines();
  const [hoja, ponHoja] = useState<'capas' | 'reglas' | 'salir' | null>(null), [dibuja, ponDibuja] = useState<ClaseZ | null>(null), nuevo = useRef<HTMLButtonElement>(null), [menu, ponMenu] = useState(false);
  useEffect(() => { if (yo.mal) { di(yo.mal, 'alerta'); ponMira(false); } }, [yo.mal]);
  // Planificar un día es un paso: «atrás» sale de ahí, no del plano. Con algo elegido, irse por cualquier lado pregunta lo mismo que «Terminar».
  // Si se vino desde la hoja de un día, al acabar se vuelve a ella.
  const alDia = () => { if (pedido) vuelveA(s.ap, rep.dia); };
  const paso = useRef<Capa>(null), luego = useRef<(() => void) | undefined>(undefined), termina = (f?: () => void) => { ponFreno(null); if (paso.current) quitaCapa(paso.current); rep.limpia(); ponAsigna(false); (f ?? alDia)(); }, sal = (f?: () => void) => { if (!rep.n) return termina(f); luego.current = f; ponHoja('salir'); }, ult = useRef(sal);
  ult.current = sal;
  useEffect(() => { if (!asigna) return; const c: Capa = { el: () => null, cierra: () => ult.current(), paso: true, dialogo: true }; paso.current = c; abreCapa(c); ponFreno((f) => ult.current(f)); return () => { ponFreno(null); quitaCapa(c); }; }, [asigna]);
  const cerca = (k: string, q: { lat: number; lng: number }, m = 0.0014) => ponCentro({ k, puntos: [q.lat - m, q.lng - m, q.lat + m, q.lng + m] });
  useEffect(() => { if (yo.v && centro?.k !== 'yo') cerca('yo', yo.v.sitio); }, [!!yo.v]);
  // Se llega desde una ficha, o desde la zona que se tenía abierta: con ella en el centro.
  useEffect(() => { const q = sessionStorage.getItem('plano'); if (q === null || !Z || r[1]) return; sessionStorage.removeItem('plano'); const z = Z.find((x) => x.id === q), p = leeSitio(q), k = `${q}|${Date.now()}`; if (z) { ponSel(z.id); if (!capas[z.clase]) ponV({ ...v, capas: { ...capas, [z.clase]: true } }); if (z.puntos.length > 2) ponCentro({ k, puntos: z.puntos }); else cerca(k, { lat: z.puntos[0]!, lng: z.puntos[1]! }); } else if (p) cerca(k, p); }, [!!Z, r[1]]);
  const V = useMemo(() => (Z ?? []).filter((z) => capas[z.clase]), [Z, capas]), n = cuentaN(V, s.hoy, s.cfgVeg), cats = CATEGORIAS_Z.map((c) => [c, V.filter((z) => z.categoria === c && z.clase !== 'senal').length] as const).filter(([, x]) => x);
  const f = !asigna && (por === 'estado' ? v.f in n : cats.some(([c]) => c === v.f)) ? v.f : '', tenues = useMemo(() => (f ? new Set(V.filter((z) => z.clase === 'senal' || (por === 'estado' ? situa(z, s.hoy, s.cfgVeg).nivel : z.categoria) !== f).map((z) => z.id)) : undefined), [f, por, V, s.hoy, s.cfgVeg]);

  if (!Z) return s.carga !== 'cargando' && (!s.enLinea || s.carga === 'error') ? <Vacio mal i="alerta" t="No se ha podido cargar el plano" b="Reintentar" haz={vuelveACargar}>La primera vez hace falta conexión. Después se ve también sin ella.</Vacio> : <Hueco c="plano" altos={[58, 0, 56]} />;
  const sale = dibuja && <EditaZona clase={dibuja} cierra={() => ponDibuja(null)} />;
  if (!Z.length) return <><Vacio i="mapa" t="El plano está vacío" {...(plan && { b: 'Dibujar una zona', haz: () => ponDibuja('area') })}>{plan ? 'Dibuja la primera zona para empezar a apuntar desbroces.' : 'Cuando la oficina dibuje las zonas, saldrán aquí.'}</Vacio>{sale}</>;
  const toca = (z: Zona | null) => { if (asigna) { if (z) rep.toca(z); return; } ponSel(z?.id ?? null); if (z) abreZona(z.id); };
  const ley = por === 'estado' ? NIVELES.map((k) => ({ k: k as string, t: NIVEL[k].nombre, n: n[k], i: <span className={`t-${NIVEL[k].c}`}><Ic n={ICONO_N[k]} /></span> })) : cats.map(([k, x]) => ({ k: k as string, t: CATEGORIA[k], n: x, i: <i style={{ background: COLOR_C[k] }} /> }));
  return (
    <>
      <div className={`plano${asigna ? ' repartiendo' : ''}`}>
        <div className={`p-herr${plan ? '' : avisa ? ' con2' : ' con1'}`}>
          <Seg nombre="Color de las zonas" v={por} pon={(x) => ponV({ ...v, por: x, f: '' })} ops={[['estado', <><Ic n="capas" />Por estado</>], ['categoria', <><Ic n="grid" />Por categoría</>]]} />
          <button type="button" className="b2" aria-label="Capas" onClick={() => ponHoja('capas')}><Ic n="capas" /><span>Capas</span></button>
          {avisa && <button type="button" className="b2" ref={nuevo} aria-haspopup="menu" aria-expanded={menu} onClick={() => ponMenu(true)}><Ic n="mas" />Nuevo</button>}
          {plan && (asigna ? <button type="button" className="b2" onClick={() => sal()}><Ic n="ok" />Terminar</button> : <button type="button" className="b1" onClick={() => { ponSel(null); ponAsigna(true); }}><Ic n="plan" /><span>Planificar<span className="largo"> un día</span></span></button>)}
        </div>
        <div className={asigna ? 'conlista' : 'solo-p'}>
          <Mapa recuerda zonas={V} por={por} sel={sel} nombres={capas.nombres} pines={capas.pines ? pines : []} yo={yo.v} encuadra={centro} busca={busca} toca={toca} tenues={tenues} mira={{ on: mira, toca: () => { ponMira(!mira); if (mira) ponCentro(null); } }} {...(asigna && { marcadas: rep.marcadas })} nombre={`Plano de ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`} />
          {asigna && <LoQueToca Z={Z} r={rep} busca={(id) => ponBusca({ k: Date.now(), id })} />}
        </div>
        {!asigna && <div className={`leyp${ley.length > 4 ? ' muchas' : ''}`} role="group" aria-label={por === 'estado' ? 'Filtrar por estado' : 'Filtrar por categoría'} style={{ '--cols': ley.length < 6 ? ley.length : Math.ceil(ley.length / 2) } as React.CSSProperties}>{ley.map((x) => <button type="button" key={x.k} aria-pressed={x.k === f} disabled={!x.n} onClick={() => ponV({ ...v, f: x.k === f ? '' : x.k })}>{x.i}<span className="una">{x.t}</span><b>{x.n}</b></button>)}</div>}
      </div>
      {asigna && <BarraReparto Z={Z} r={rep} cierra={() => { ponAsigna(false); alDia(); }} />}
      {menu && nuevo.current && <Menu t="Nuevo" junto={nuevo.current} cierra={() => ponMenu(false)} l={[{ t: 'Aviso', i: 'campana', haz: () => crea('aviso') }, { t: 'Peligro', i: 'alerta', haz: () => crea('peligro') }, ...(plan ? [{ t: 'Zona', i: 'verde' as const, haz: () => ponDibuja('area') }, { t: 'Vallado', i: 'regla' as const, haz: () => ponDibuja('vallado') }, { t: 'Señal', i: 'nota' as const, haz: () => ponDibuja('senal') }] : [])]} />}
      {hoja === 'capas' && <Hoja t="Capas" sub="Qué se ve en el plano" c="auto" cierra={() => ponHoja(null)}><div className="panel capas">{CAPAS.map(([k, t]) => <Ajuste key={k} t={t}><Interruptor t={t} on={capas[k]} pon={(on) => ponV({ ...v, capas: { ...capas, [k]: on } })} /></Ajuste>)}</div>
        {plan && <button type="button" className="b2 quita" onClick={() => ponHoja('reglas')}><Ic n="regla" />Reglas de desbroce</button>}</Hoja>}
      {hoja === 'reglas' && <Reglas cierra={() => ponHoja(null)} />}
      {hoja === 'salir' && <Pregunta t="¿Salir sin asignar?" texto="Lo que has elegido no se ha guardado todavía." b="Salir" haz={() => termina(luego.current)} cierra={() => ponHoja(null)} />}
      {sale}</>
  );
}
/** El plano de la oficina. */
export const Plano = PantallaMapa;
