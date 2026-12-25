// El plano del aeropuerto: `Plano` en la oficina y `PantallaMapa` en el móvil.
import { useEffect, useMemo, useRef, useState } from 'react';
import { numero } from '../../../comun/dinero.ts';
import { relativo } from '../../../comun/fechas.ts';
import { leeSitio } from '../../../comun/geo.ts';
import { AVISOS, CATEGORIA, CATEGORIAS_Z, NIVEL, NIVELES, PELIGROS, situa, type CfgVeg, type ClaseZ, type Zona } from '../../../comun/vegetacion.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { COLOR_C, COLOR_N, Mapa, useSitio, type Pin, type Por } from '../../Mapa.tsx';
import { di, opera, puedo, trabajos, useEstado, zonas } from '../../nucleo.ts';
import { Apt, Campo, Hoja, HuecoPc, Seg } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { Dibujar } from './Dibujar.tsx';
import { Reglas } from './Reglas.tsx';
import { abreZona, DetalleZona, empieza, laborDe } from './Zonas.tsx';

/** Avisos, peligros y actuaciones con sitio en el plano. */
export function usaPines(): Pin[] {
  const s = useEstado(), T = trabajos(s);
  return useMemo(() => T.filter((t) => t.abierto && t.punto && !t.zonaId).map((t) => ({ id: t.id, sitio: leeSitio(t.punto!)!, i: (t.categoria === 'Avispas' || t.categoria === 'Hormigas' || t.categoria === 'Cucarachas' || t.categoria === 'Ratones' ? 'bicho' : t.categoria === 'Cableado eléctrico' ? 'luz' : (PELIGROS as readonly string[]).includes(t.categoria) ? 'alerta' : (AVISOS as readonly string[]).includes(t.categoria) ? 'campana' : 'verde') as Icono, c: t.labor === 'peligro' ? '#FF5A52' : t.labor === 'aviso' ? '#FFB938' : '#7BDB4E', t: `${t.categoria}: ${t.titulo}`, haz: () => abre(t.id) })), [T]);
}
export const cuentaN = (Z: Zona[], hoy: string, cfg: CfgVeg) => { const n = { limite: 0, toca: 0, pronto: 0, bien: 0 }; for (const z of Z) if (z.clase !== 'senal') n[situa(z, hoy, cfg).nivel]++; return n; };

interface Capas { nombres: boolean; pines: boolean; area: boolean; vallado: boolean; senal: boolean }
let previo = { por: 'estado' as Por, capas: { nombres: true, pines: true, area: true, vallado: true, senal: true } as Capas };
export function PantallaMapa({ oficina = false }: { oficina?: boolean }) {
  const s = useEstado(), Z = zonas(s), plan = puedo('planificar', s), [por, ponPor0] = useState<Por>(previo.por), [capas, ponCapas0] = useState(previo.capas), [sel, ponSel] = useState<string | null>(null), [hoja, ponHoja] = useState<'capas' | 'reglas' | null>(null), [nueva, ponNueva] = useState<ClaseZ | null>(null), [pedido] = useState(() => { const d = oficina ? sessionStorage.getItem('plano-dia') : null; sessionStorage.removeItem('plano-dia'); return d; }), [asigna, ponAsigna] = useState(!!pedido), [dia, ponDia] = useState(pedido ?? s.hoy), [mira, ponMira] = useState(false), yo = useSitio(mira), pines = usaPines(), [centro, ponCentro] = useState<{ k: string; puntos: number[] } | null>(null), va = useRef(new Set<string>());
  const ponPor = (v: Por) => { previo = { ...previo, por: v }; ponPor0(v); }, ponCapas = (v: Capas) => { previo = { ...previo, capas: v }; ponCapas0(v); };
  useEffect(() => { if (yo.mal) { di(yo.mal, 'alerta'); ponMira(false); } }, [yo.mal]);
  const cerca = (k: string, q: { lat: number; lng: number }, m = 0.0014) => ponCentro({ k, puntos: [q.lat - m, q.lng - m, q.lat + m, q.lng + m] });
  useEffect(() => { if (yo.v && centro?.k !== 'yo') cerca('yo', yo.v.sitio); }, [!!yo.v]);
  // Se llega desde una ficha: con esa zona o ese punto en el centro.
  useEffect(() => { const q = sessionStorage.getItem('plano'); if (!q || !Z) return; sessionStorage.removeItem('plano'); const z = Z.find((x) => x.id === q), p = leeSitio(q); if (z) { ponSel(z.id); if (z.puntos.length > 2) ponCentro({ k: z.id, puntos: z.puntos }); else cerca(z.id, { lat: z.puntos[0]!, lng: z.puntos[1]! }); } else if (p) cerca(q, p); }, [!!Z]);
  const T = trabajos(s), puestos = useMemo(() => new Map(T.filter((t) => t.zonaId && t.previsto === dia && (t.labor === 'desbroce' || t.labor === 'corte') && t.estado !== 'noaplica').map((t) => [t.zonaId!, t])), [T, dia]), marcadas = useMemo(() => new Set(puestos.keys()), [puestos]);
  if (!Z) return <HuecoPc />;
  const V = Z.filter((z) => capas[z.clase]), n = cuentaN(Z, s.hoy, s.cfgVeg), x = Z.find((z) => z.id === sel);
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
      <div className="mandos-m"><button type="button" className="cierra" aria-label="Capas y colores" onClick={() => ponHoja('capas')}><Ic n="capas" /></button><button type="button" className="cierra" aria-label="Dónde estoy" aria-pressed={mira} onClick={() => { ponMira(!mira); if (mira) ponCentro(null); }}><Ic n="mira" /></button></div>
      {!asigna && <div className="leyenda-m" aria-label="Colores">{por === 'estado' ? NIVELES.map((k) => <span key={k}><i style={{ background: COLOR_N[k] }} />{NIVEL[k].nombre}<b>{n[k]}</b></span>) : cats.map((c) => <span key={c}><i style={{ background: COLOR_C[c] }} />{CATEGORIA[c]}</span>)}</div>}
    </Mapa>);
  const barra = asigna && <section className="caja asigna"><Campo t="Día">{(id) => <input id={id} type="date" value={dia} onChange={(e) => e.target.value && ponDia(e.target.value)} />}</Campo><p aria-live="polite"><b>{puesta.length ? `${puesta.length} ${puesta.length === 1 ? 'zona' : 'zonas'}` : 'Toca las zonas'}</b><span>{puesta.length ? [sum('area') > 0 && `${numero(sum('area'))} m²`, sum('vallado') > 0 && `${numero(sum('vallado'))} m de vallado`].filter(Boolean).join(' y ') : 'Tocar otra vez la quita'}</span></p><button className="b1" onClick={() => ponAsigna(false)}><Ic n="ok" />Listo</button></section>;
  return (
    <>
      {oficina && <section className="caja barra-m"><Seg nombre="Colores" v={por} pon={ponPor} ops={[['estado', 'Por estado'], ['categoria', 'Por categoría']]} />{plan && <><button className="b2" aria-pressed={asigna} onClick={() => ponAsigna(!asigna)}><Ic n="plan" />Planificar un día</button><button className="b2" onClick={() => ponNueva('area')}><Ic n="mas" />Dibujar</button><button className="b2" onClick={() => ponHoja('reglas')}><Ic n="regla" />Reglas</button></>}</section>}
      {oficina && barra}
      <div className={`mapa-c ${oficina && x && !asigna ? 'con-det' : ''}`}>
        <section className="mapa-m">{mapa}</section>
        {oficina && x && !asigna && <aside className="caja det"><header><b className="num">{x.codigo}</b><button className="cierra" aria-label="Cerrar" onClick={() => ponSel(null)}><Ic n="x" /></button></header><div className="cuerpo" key={x.id}><h2 className="tt">{x.nombre}</h2><DetalleZona z={x} /></div></aside>}
      </div>
      {!oficina && barra}
      {hoja === 'capas' && <Hoja t="Capas y colores" cierra={() => ponHoja(null)}><Apt i="grafico" t="Colores"><Seg nombre="Colores" v={por} pon={ponPor} ops={[['estado', 'Estado'], ['categoria', 'Categoría']]} /></Apt>
        <Apt i="capas" t="Qué se ve" c="casillas">{([['area', 'Zonas'], ['vallado', 'Vallados'], ['senal', 'Señales'], ['nombres', 'Nombres'], ['pines', 'Avisos y peligros']] as const).map(([k, t]) => <label key={k}><input type="checkbox" checked={capas[k]} onChange={(e) => ponCapas({ ...capas, [k]: e.target.checked })} />{t}</label>)}</Apt>
        {plan && !oficina && <Apt i="lapiz" t="Oficina"><button className="b2" onClick={() => { ponHoja(null); ponAsigna(true); }}><Ic n="plan" />Planificar un día</button><button className="b2" onClick={() => { ponHoja(null); ponNueva('area'); }}><Ic n="mas" />Dibujar</button></Apt>}</Hoja>}
      {hoja === 'reglas' && <Reglas cierra={() => ponHoja(null)} />}
      {nueva && <Dibujar cierra={() => ponNueva(null)} />}</>
  );
}
/** El plano de la oficina. */
export const Plano = () => <PantallaMapa oficina />;
