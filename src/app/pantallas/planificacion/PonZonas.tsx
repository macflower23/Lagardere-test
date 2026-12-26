// Elegir qué zonas o qué tramos se hacen un día y quién. Primero, lo que más falta hace.
import { useMemo, useRef, useState } from 'react';
import { enCorto, enLargo, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { puede } from '../../../comun/permisos.ts';
import { deNadie, quienDe } from '../../../comun/plan.ts';
import { cifraZ, NIVEL, situa, type Zona } from '../../../comun/vegetacion.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { conoce, di, opera, trabajos, useEstado, zonas, type Vista } from '../../nucleo.ts';
import { Busca, Campo, cierraHoja, Elegir, Fallida, Hoja, Hueco, llano, Marcada, NoCoincide, Nota, Seg, useRecuerdo, Vacio } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { usePrevistos } from '../../vivo.ts';
import { empieza, laborDe } from '../plano/Zonas.tsx';
import { cambiaDe, deshazTodo, diaT } from './Mando.tsx';
import { Trozos } from './Trabajo.tsx';

/** Hasta dónde se mira si una zona ya está puesta. Los abiertos hasta 14 días ya están en el aparato. */
const CERCA = 14, LEJOS = 365;
type Cuales = 'todas' | 'limite' | 'toca';
export function PonZonas({ clase, dia, l, cierra }: { clase: 'area' | 'vallado'; dia: Dia; l: Vista[]; cierra: () => void }) {
  const s = useEstado(), [q, ponQ] = useState(''), [c, ponC] = useState<Cuales>('todas'), va = useRef(new Set<string>()), [, pinta] = useState(0), todas = zonas(s), Z = (todas ?? []).filter((z) => z.clase === clase), [ofrece, ponO] = useState<{ z: Zona; t: Vista } | null>(null), [tec, ponTec] = useRecuerdo('pon-zonas-tec', ''), gente = s.equipo.filter((p) => p.activo && p.modulos.includes('vegetacion') && puede(p, 'trabajar') && p.perfil === 'tecnico'), yo = gente.find((p) => p.uid === tec), con: Record<string, string> = yo ? { [yo.uid]: yo.nombre } : {}, area = clase === 'area', labor = area ? 'desbroce' : 'corte', uno = area ? 'zona' : 'tramo';
  const puestos = new Map(l.filter((t) => t.zonaId && t.labor === labor && t.previsto === dia && t.estado !== 'noaplica' && !t.baja).map((t) => [t.zonaId!, t])), nivel = (z: Zona) => situa(z, s.hoy, s.cfgVeg).nivel;
  // Lo que ya está puesto otro día: se dice, y va al final. Ponerla dos veces suele ser un descuido. Hasta tener también lo de más adelante no sale la lista: parecerían libres.
  const v = usePrevistos(['vegetacion'], sumaDias(s.hoy, CERCA + 1), sumaDias(s.hoy, LEJOS)), sabe = !!v.d || v.mal, medio = v.mal || v.parte || !s.leidos.includes('vegetacion'), sabidos = [...new Map([...(v.d ?? []), ...trabajos(s)].map((t) => [t.id, t])).values()];
  const otros = new Map(sabidos.filter((t) => t.zonaId && t.labor === labor && t.abierto && !t.sinFecha && !(t.previsto <= dia && (t.hasta || t.previsto) >= dia)).sort((a, b) => b.previsto.localeCompare(a.previsto)).map((t) => [t.zonaId!, t])), luego = (z: Zona) => !puestos.has(z.id) && (otros.get(z.id)?.previsto ?? '') >= s.hoy;
  // El orden se queda como estaba al cargar: si no, las filas saltarían al tocarlas.
  const orden = useMemo(() => new Map([...Z].sort((a, b) => Number(luego(a)) - Number(luego(b)) || situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })).map((z, i) => [z.id, i])), [!todas, sabe, clase, s.cfgVeg]);
  const V = Z.filter((z) => (c === 'todas' || nivel(z) === c) && (!q.trim() || llano(`${z.codigo} ${z.nombre}`).includes(llano(q.trim())))).sort((a, b) => (orden.get(a.id) ?? 999) - (orden.get(b.id) ?? 999)), suma = Z.filter((z) => puestos.has(z.id)).reduce((a, z) => a + z.medida, 0), n = puestos.size, sin = [...puestos.values()].filter(deNadie).length;
  // Se pueden tocar varias seguidas sin esperar; la misma, no dos veces a la vez.
  const toca = async (z: Zona, pasa?: Vista) => {
    if (va.current.has(z.id)) return;
    va.current.add(z.id); pinta((x) => x + 1);
    const t = puestos.get(z.id);
    if (pasa) { await cambiaDe([pasa], dia); if (yo && deNadie(pasa)) await opera('editar', pasa.id, { cambios: { tecnicos: con }, antes: { tecnicos: {} } }); }
    else if (!t) await empieza(z, laborDe(z), dia, true, con);
    else if (!t.abierto || Object.keys(t.fotos).length || t.pasada) di(`${z.codigo} ya tiene trabajo hecho ese día`, 'alerta');
    else { conoce(t); await deshazTodo([{ id: t.id, vuelve: () => opera('baja', t.id, { motivo: 'Quitado de la planificación' }) }]); }
    va.current.delete(z.id); pinta((x) => x + 1);
  };
  const de = (k: Cuales) => (k === 'todas' ? Z.length : Z.filter((z) => nivel(z) === k).length);
  return (
    <Hoja t={area ? 'Zonas para desbrozar' : 'Tramos de vallado'} sub={enLargo(dia)} cierra={cierra} pie={<><button type="button" className="b2" onClick={() => { sessionStorage.setItem('plano-dia', dia); ve('mapa'); }}><Ic n="mapa" />En el plano</button><button type="button" className="b1" onClick={() => cierraHoja()}><Ic n="ok" />{n ? `Listo, ${n}` : 'Listo'}</button></>}
      fijo={<div className="pon-z"><Campo t="Técnico">{(id) => <select id={id} value={yo ? tec : ''} onChange={(e) => ponTec(e.target.value)}><option value="">Sin técnico</option>{gente.map((p) => <option key={p.uid} value={p.uid}>{p.nombre}</option>)}</select>}</Campo><Busca hay={todas && sabe ? V.length : undefined} v={q} pon={ponQ} que={`Buscar ${uno}…`} /><Seg nombre="Cuáles" v={c} pon={ponC} ops={[['todas', <>{area ? 'Todas' : 'Todos'} <b>{de('todas')}</b></>], ['limite', <>Sobre límite <b>{de('limite')}</b></>], ['toca', <>Tocan ya <b>{de('toca')}</b></>]].map(([k, t]) => [k as Cuales, t] as const)} /><p aria-live="polite">{n ? <><b>{n} {n === 1 ? uno : `${uno}s`}</b> · {cifraZ({ clase }, suma)}{sin > 0 && <b className="t-ambar"> · {sin} sin técnico</b>}</> : 'Toca para poner o quitar. Arriba, lo que más falta hace.'}</p></div>}>
      {medio && sabe && !!todas && <Nota i="info">Solo se comprueba lo guardado en este aparato: {area ? 'alguna zona' : 'algún tramo'} puede tener ya otro día.</Nota>}
      {!todas || !sabe ? (!todas && s.carga === 'error' ? <Fallida /> : <Hueco altos={[64, 64, 64, 64, 64]} />) : !Z.length ? <Vacio i="verde" t={area ? 'No hay zonas dibujadas' : 'No hay tramos dibujados'} b="Ir al plano" haz={() => ve('mapa')}>Se dibujan en el plano, y después se ponen aquí.</Vacio> : !V.length ? <NoCoincide uno={area ? 'Ninguna' : 'Ninguno'} quita={() => { ponQ(''); ponC('todas'); }} />
        : <div className="filas z-el">{V.map((z) => { const x = situa(z, s.hoy, s.cfgVeg), si = puestos.has(z.id) !== va.current.has(z.id), o = !puestos.has(z.id) && otros.get(z.id), pas = o && o.previsto < s.hoy; return <button type="button" key={z.id} className="opt" role="checkbox" aria-checked={si} onClick={() => (o && !va.current.has(z.id) ? ponO({ z, t: o }) : void toca(z))}><Tile n={area ? 'verde' : 'puerta'} c="p" /><span><b className="dosl">{z.codigo} {z.nombre}</b><Trozos l={[puestos.has(z.id) && (quienDe(puestos.get(z.id)!) || <b className="t-ambar">Sin técnico</b>), o && <b className={pas ? 't-rojo' : 't-azul'}>{pas ? `Quedó sin hacer el ${enCorto(o.previsto).slice(0, 5)}` : `Ya ${area ? 'puesta' : 'puesto'} el ${diaT(o.previsto, s.hoy).toLowerCase()}`}</b>, <b className={`t-${NIVEL[x.nivel].c}`}>{x.motivos[0] ?? NIVEL[x.nivel].nombre}</b>, !puestos.has(z.id) && cifraZ(z, z.medida)]} /></span><Marcada on={si} /></button>; })}</div>}
      {ofrece && <Elegir t={`${ofrece.z.codigo} ya está ${area ? 'puesta' : 'puesto'}`} texto={`${ofrece.t.previsto < s.hoy ? 'Quedó sin hacer el' : 'Está para el'} ${enLargo(ofrece.t.previsto).toLowerCase()}.`} ops={[[`${area ? 'Pasarla' : 'Pasarlo'} al ${diaT(dia, s.hoy).toLowerCase()}`, () => void toca(ofrece.z, ofrece.t)], [`${area ? 'Ponerla' : 'Ponerlo'} también este día`, () => void toca(ofrece.z)]]} cierra={() => ponO(null)} />}
    </Hoja>
  );
}
