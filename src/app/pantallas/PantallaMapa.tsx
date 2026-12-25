// El plano del aeropuerto y la lista de zonas por lo que les toca.
import { useEffect, useMemo, useRef, useState } from 'react';
import { leeNumero, numero } from '../../comun/dinero.ts';
import { enCorto, relativo } from '../../comun/fechas.ts';
import { leeSitio } from '../../comun/geo.ts';
import { AVISOS, CATEGORIA, CATEGORIAS_Z, CLASE_Z, NIVEL, NIVELES, PELIGROS, situa, type CfgVeg, type ClaseZ, type Nivel, type Zona } from '../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { COLOR_C, COLOR_N, ICONO_N, Mapa, useSitio, type Pin, type Por } from '../Mapa.tsx';
import { di, opera, puedo, trabajos, useEstado, zonas } from '../nucleo.ts';
import { Apt, Campo, Elegir, Hoja, HuecoPc, Kpis, llano, Seg, Vacio } from '../piezas.tsx';
import { abre, useRuta, ve } from '../ruta.ts';
import { manda } from '../vivo.ts';
import { Buscador } from './Oficina.tsx';
import { tomaPedido } from './Inicio.tsx';
import { abreZona, DetalleZona, EditaZona, empieza, laborDe, PilN } from './Zonas.tsx';

/** Avisos, peligros y actuaciones con sitio en el plano. */
export function usaPines(): Pin[] {
  const s = useEstado(), T = trabajos(s);
  return useMemo(() => T.filter((t) => t.abierto && t.punto && !t.zonaId).map((t) => ({ id: t.id, sitio: leeSitio(t.punto!)!, i: (t.categoria === 'Avispas' || t.categoria === 'Hormigas' || t.categoria === 'Cucarachas' || t.categoria === 'Ratones' ? 'bicho' : t.categoria === 'Cableado eléctrico' ? 'luz' : (PELIGROS as readonly string[]).includes(t.categoria) ? 'alerta' : (AVISOS as readonly string[]).includes(t.categoria) ? 'campana' : 'verde') as Icono, c: t.labor === 'peligro' ? '#FF5A52' : t.labor === 'aviso' ? '#FFB938' : '#7BDB4E', t: `${t.categoria}: ${t.titulo}`, haz: () => abre(t.id) })), [T]);
}
const N0 = (Z: Zona[], hoy: string, cfg: CfgVeg) => { const n = { limite: 0, toca: 0, pronto: 0, bien: 0 }; for (const z of Z) if (z.clase !== 'senal') n[situa(z, hoy, cfg).nivel]++; return n; };

interface Capas { nombres: boolean; pines: boolean; area: boolean; vallado: boolean; senal: boolean }
let previo = { por: 'estado' as Por, capas: { nombres: true, pines: true, area: true, vallado: true, senal: true } as Capas };
export function PantallaMapa({ oficina = false, lista = false }: { oficina?: boolean; lista?: boolean }) {
  const s = useEstado(), Z = zonas(s), plan = puedo('planificar', s), [por, ponPor0] = useState<Por>(previo.por), [capas, ponCapas0] = useState(previo.capas), [sel, ponSel] = useState<string | null>(null), [hoja, ponHoja] = useState<'capas' | 'reglas' | null>(null), [nueva, ponNueva] = useState<ClaseZ | null>(null), [pedido] = useState(() => { const d = oficina ? sessionStorage.getItem('plano-dia') : null; sessionStorage.removeItem('plano-dia'); return d; }), [asigna, ponAsigna] = useState(!!pedido), [dia, ponDia] = useState(pedido ?? s.hoy), [mira, ponMira] = useState(false), yo = useSitio(mira), pines = usaPines(), [centro, ponCentro] = useState<{ k: string; puntos: number[] } | null>(null), va = useRef(new Set<string>());
  const ponPor = (v: Por) => { previo = { ...previo, por: v }; ponPor0(v); }, ponCapas = (v: Capas) => { previo = { ...previo, capas: v }; ponCapas0(v); };
  useEffect(() => { if (yo.mal) { di(yo.mal, 'alerta'); ponMira(false); } }, [yo.mal]);
  const cerca = (k: string, q: { lat: number; lng: number }, m = 0.0014) => ponCentro({ k, puntos: [q.lat - m, q.lng - m, q.lat + m, q.lng + m] });
  useEffect(() => { if (yo.v && centro?.k !== 'yo') cerca('yo', yo.v.sitio); }, [!!yo.v]);
  // Se llega desde una ficha: con esa zona o ese punto en el centro.
  useEffect(() => { const q = sessionStorage.getItem('plano'); if (!q || !Z || lista) return; sessionStorage.removeItem('plano'); const z = Z.find((x) => x.id === q), p = leeSitio(q); if (z) { ponSel(z.id); if (z.puntos.length > 2) ponCentro({ k: z.id, puntos: z.puntos }); else cerca(z.id, { lat: z.puntos[0]!, lng: z.puntos[1]! }); } else if (p) cerca(q, p); }, [!!Z, lista]);
  const T = trabajos(s), puestos = useMemo(() => new Map(T.filter((t) => t.zonaId && t.previsto === dia && (t.labor === 'desbroce' || t.labor === 'corte') && t.estado !== 'noaplica').map((t) => [t.zonaId!, t])), [T, dia]), marcadas = useMemo(() => new Set(puestos.keys()), [puestos]);
  if (!Z) return oficina ? <HuecoPc /> : <div className="rollo"><p className="nadie" role="status">Cargando el plano</p></div>;
  const modo = !oficina && <div className="cab-m"><Seg nombre="Vista" v={lista ? 'l' : 'p'} pon={(v) => ve(v === 'l' ? 'revisa' : 'plano')} ops={[['p', 'Plano'], ['l', 'Revisiones']]} /></div>;
  if (lista) return <div className="rollo">{modo}<Revisiones /></div>;
  const V = Z.filter((z) => capas[z.clase]), n = N0(Z, s.hoy, s.cfgVeg), x = Z.find((z) => z.id === sel);
  const asignar = async (z: Zona) => {
    if (z.clase === 'senal' || va.current.has(z.id)) return;
    va.current.add(z.id);
    const t = puestos.get(z.id);
    if (!t) { if (await empieza(z, laborDe(z), dia, true)) di(`${z.codigo} ${z.nombre}: ${relativo(dia, s.hoy).toLowerCase()}`); }
    else if (!t.abierto || Object.keys(t.fotos).length || t.pasada) { di(`${z.codigo} ya tiene trabajo hecho ese día`, 'alerta', { nombre: 'Abrir', haz: () => abre(t.id) }); }
    else if (await opera('baja', t.id, { motivo: 'Quitado de la planificación' })) di(`${z.codigo}: quitada`, 'ok', { nombre: 'Deshacer', haz: () => void opera('recuperar', t.id, {}) });
    va.current.delete(z.id);
  };
  const elige = (z: Zona | null) => { if (asigna) { if (z) void asignar(z); return; } if (!z) return ponSel(null); ponSel(z.id); if (!oficina || innerWidth < 1181) abreZona(z.id); };
  const puesta = Z.filter((z) => marcadas.has(z.id)), sum = (c: ClaseZ) => puesta.filter((z) => z.clase === c).reduce((a, z) => a + z.medida, 0);
  const cats = CATEGORIAS_Z.filter((c) => V.some((z) => z.categoria === c && z.clase !== 'senal'));
  const mapa = (
    <Mapa recuerda zonas={V} por={por} sel={x?.id ?? null} nombres={capas.nombres} pines={capas.pines && !asigna ? pines : []} yo={yo.v} encuadra={centro} toca={elige} {...(asigna && { marcadas })} nombre={`Plano de ${s.aeropuertos[s.ap]?.nombre ?? s.ap}`}>
      <div className="mandos-m"><button type="button" className="red" aria-label="Capas y colores" onClick={() => ponHoja('capas')}><Ic n="capas" /></button><button type="button" className="red" aria-label="Dónde estoy" aria-pressed={mira} onClick={() => { ponMira(!mira); if (mira) ponCentro(null); }}><Ic n="mira" /></button></div>
      {!asigna && <div className="leyenda-m" aria-label="Colores">{por === 'estado' ? NIVELES.map((k) => <span key={k}><i style={{ background: COLOR_N[k] }} />{NIVEL[k].nombre}<b>{n[k]}</b></span>) : cats.map((c) => <span key={c}><i style={{ background: COLOR_C[c] }} />{CATEGORIA[c]}</span>)}</div>}
    </Mapa>);
  const barra = asigna && <section className="tar asigna"><Campo t="Día">{(id) => <input id={id} type="date" value={dia} onChange={(e) => e.target.value && ponDia(e.target.value)} />}</Campo><p aria-live="polite"><b>{puesta.length ? `${puesta.length} ${puesta.length === 1 ? 'zona' : 'zonas'}` : 'Toca las zonas'}</b><span>{puesta.length ? [sum('area') > 0 && `${numero(sum('area'))} m²`, sum('vallado') > 0 && `${numero(sum('vallado'))} m de vallado`].filter(Boolean).join(' y ') : 'Tocar otra vez la quita'}</span></p><button className="b1" onClick={() => ponAsigna(false)}><Ic n="ok" />Listo</button></section>;
  return (
    <>{modo}
      {oficina && <section className="tar barra-m"><Seg nombre="Colores" v={por} pon={ponPor} ops={[['estado', 'Por estado'], ['categoria', 'Por categoría']]} />{plan && <><button className="b2" aria-pressed={asigna} onClick={() => ponAsigna(!asigna)}><Ic n="plan" />Planificar un día</button><button className="b2" onClick={() => ponNueva('area')}><Ic n="mas" />Dibujar</button><button className="b2" onClick={() => ponHoja('reglas')}><Ic n="regla" />Reglas</button></>}</section>}
      {oficina && barra}
      <div className={`mapa-c ${oficina && x && !asigna ? 'con-det' : ''}`}>
        <section className="mapa-m">{mapa}</section>
        {oficina && x && !asigna && <aside className="tar det"><header><b className="num">{x.codigo}</b><button className="red" aria-label="Cerrar" onClick={() => ponSel(null)}><Ic n="x" /></button></header><div className="cuerpo" key={x.id}><h2 className="tt">{x.nombre}</h2><DetalleZona z={x} /></div></aside>}
      </div>
      {!oficina && barra}
      {hoja === 'capas' && <Hoja t="Capas y colores" cierra={() => ponHoja(null)}><Apt i="grafico" t="Colores"><Seg nombre="Colores" v={por} pon={ponPor} ops={[['estado', 'Estado'], ['categoria', 'Categoría']]} /></Apt>
        <Apt i="capas" t="Qué se ve" c="casillas">{([['area', 'Zonas'], ['vallado', 'Vallados'], ['senal', 'Señales'], ['nombres', 'Nombres'], ['pines', 'Avisos y peligros']] as const).map(([k, t]) => <label key={k}><input type="checkbox" checked={capas[k]} onChange={(e) => ponCapas({ ...capas, [k]: e.target.checked })} />{t}</label>)}</Apt>
        {plan && !oficina && <Apt i="lapiz" t="Oficina"><button className="b2" onClick={() => { ponHoja(null); ponAsigna(true); }}><Ic n="plan" />Planificar un día</button><button className="b2" onClick={() => { ponHoja(null); ponNueva('area'); }}><Ic n="mas" />Dibujar</button></Apt>}</Hoja>}
      {hoja === 'reglas' && <Reglas cierra={() => ponHoja(null)} />}
      {nueva && <Dibujar cierra={() => ponNueva(null)} />}</>
  );
}
function Dibujar({ cierra }: { cierra: () => void }) {
  const [c, pon] = useState<ClaseZ | null>(null), hecho = useRef(false);
  if (c) return <EditaZona clase={c} cierra={cierra} />;
  return <Elegir t="¿Qué quieres dibujar?" ops={(Object.keys(CLASE_Z) as ClaseZ[]).map((k) => [k === 'area' ? 'Una zona de desbroce' : k === 'vallado' ? 'Un tramo de vallado' : 'Una señal o cartel', () => { hecho.current = true; pon(k); }])} cierra={() => { if (!hecho.current) cierra(); }} />;
}
/** Los límites y plazos con que se decide cómo está una zona. */
function Reglas({ cierra }: { cierra: () => void }) {
  const s = useEstado(), c = s.cfgVeg, [d, pon] = useState<Record<string, string>>(() => ({ caduca: String(c.caduca), aviso: String(c.aviso), freno: String(c.freno), giro: numero(c.mapa.giro), resto: String(c.limites.resto), ...Object.fromEntries(CATEGORIAS_Z.map((k) => [k, c.limites[k] === undefined ? '' : String(c.limites[k])])) })), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [version] = useState(c.version);
  const N = (k: string, t: string, u: string, vacio = false) => <Campo key={k} t={t}>{(id) => <span className="unid"><input id={id} inputMode="decimal" autoComplete="off" value={d[k]} placeholder={vacio ? d.resto : ''} onChange={(e) => { ponMal(''); pon({ ...d, [k]: e.target.value }); }} /><b>{u}</b></span>}</Campo>;
  const guarda = async () => {
    const n = (k: string) => leeNumero(d[k]!);
    ponVa(true);
    const m = await manda('reglas/guardar', { version, reglas: { caduca: n('caduca'), aviso: n('aviso'), freno: n('freno'), limites: { resto: n('resto'), ...Object.fromEntries(CATEGORIAS_Z.filter((k) => d[k]!.trim()).map((k) => [k, n(k)])) }, mapa: { ...c.mapa, giro: n('giro') } } }, 'Reglas guardadas');
    ponVa(false);
    if (m) ponMal(m); else cierra();
  };
  return (
    <Hoja t="Reglas" sub="Deciden el color de cada zona" cierra={cierra} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button>}>
      {mal && <p className="aviso rojo alto" role="alert"><Ic n="alerta" />{mal}</p>}
      <Apt i="hora" t="Plazos">{N('caduca', 'Lo desbrozado cuenta durante', 'días')}{N('aviso', 'Avisar antes', 'días')}{N('freno', 'Preguntar si se repite antes de', 'días')}</Apt>
      <Apt i="regla" t="Altura máxima">{N('resto', 'Todas, salvo las de abajo', 'cm')}<div className="dos rejilla">{CATEGORIAS_Z.filter((k) => k !== 'vallado').map((k) => N(k, CATEGORIA[k], 'cm', true))}</div></Apt>
      <Apt i="mapa" t="Plano">{N('giro', 'Giro para ver la pista en horizontal', 'grados')}</Apt>
    </Hoja>
  );
}

export function Revisiones({ oficina = false }: { oficina?: boolean }) {
  const s = useEstado(), Z = (zonas(s) ?? []).filter((z) => z.clase !== 'senal'), n = N0(Z, s.hoy, s.cfgVeg), [f, ponF] = useState<Nivel | 'todas'>(() => (oficina && (tomaPedido() as Nivel | null)) || 'todas'), [q, ponQ] = useState(''), r = useRuta();
  if (!s.zonas) return oficina ? <HuecoPc /> : <p className="nadie" role="status">Cargando las zonas</p>;
  const V = Z.filter((z) => (f === 'todas' || situa(z, s.hoy, s.cfgVeg).nivel === f) && (!q.trim() || llano(`${z.codigo} ${z.nombre} ${CATEGORIA[z.categoria]}`).includes(llano(q.trim())))), cats = CATEGORIAS_Z.filter((c) => V.some((z) => z.categoria === c));
  return (
    <><section className={oficina ? 'tar panel' : 'kp-m'}><Kpis v={f} pon={ponF} l={[...(oficina ? [{ k: 'todas' as const, n: Z.length, t: 'Zonas', c: 'sum' }] : []), { k: 'limite', n: n.limite, t: oficina ? 'Sobre el límite' : 'Límite', c: 'k-rojo' }, { k: 'toca', n: n.toca, t: 'Toca ya', c: 'k-ambar' }, { k: 'pronto', n: n.pronto, t: 'Toca pronto', c: 'k-azul' }, { k: 'bien', n: n.bien, t: 'Al día', c: 'k-verde' }]} /></section>
      <div className="busca-z"><Buscador v={q} pon={ponQ} que="Buscar una zona" />{f !== 'todas' && !oficina && <button className="b2" onClick={() => ponF('todas')}>Ver todas</button>}</div>
      {cats.map((c) => { const l = V.filter((z) => z.categoria === c).sort((a, b) => situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })); return (
        <section className="apt" key={c}><div className="sec"><Tile n={c === 'vallado' ? 'puerta' : 'mapa'} /><h2>{CATEGORIA[c]}</h2><b>{l.length}</b></div><div className="zonas-l">{l.map((z) => { const e = situa(z, s.hoy, s.cfgVeg), va = z.clase === 'vallado'; return (
          <button className={`tar zona-f b-${NIVEL[e.nivel].c}`} key={z.id} aria-current={r[1] === `z:${z.id}`} onClick={() => abreZona(z.id)}><Tile n={ICONO_N[e.nivel]} c="p" /><span className="zn"><b className="num">{z.codigo}</b><strong>{z.nombre}</strong></span><PilN z={z} /><span className="zm">{e.motivos[0] ?? 'Sin datos'}</span><span className="zd"><span>{va ? `${numero(z.medida)} m` : `Hecho ${Math.round(e.pct)} %`}</span><span>{va ? 'Vallado' : e.altura ? `${numero(e.altura.cm)} de ${e.limite} cm` : 'Sin medir'}</span><time>{e.ultimo ? enCorto(e.ultimo) : 'Nunca'}</time></span></button>); })}</div></section>); })}
      {!cats.length && (Z.length ? <p className="tar nada">Ninguna zona coincide.</p> : <Vacio i="mapa" t="El plano está vacío">Cuando la oficina dibuje las zonas, saldrán aquí.</Vacio>)}</>
  );
}
