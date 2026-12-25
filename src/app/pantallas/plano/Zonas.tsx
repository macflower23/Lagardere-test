// La ficha de una zona, un tramo o una señal: cómo está, qué se le ha hecho y qué se puede apuntar.
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { diasEntre, enCorto, relativo } from '../../../comun/fechas.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { ALTURA, CATEGORIA, cifraZ, LABOR, NIVEL, situa, tituloLabor, type CfgVeg, type Zona } from '../../../comun/vegetacion.ts';
import { db } from '../../firebase.ts';
import { Ic } from '../../iconos.tsx';
import { ICONO_N } from '../../Mapa.tsx';
import { conoce, di, nuevoId, opera, puedo, trabajo, trabajos, useEstado, vuelveACargar, zona } from '../../nucleo.ts';
import { Apt, Campo, Datos, Dialogo, Fa, Hoja, Hueco, ListaLarga, Nadie, Pregunta, tecnicosDe, Vacio } from '../../piezas.tsx';
import { abre, alPlano, cierra } from '../../ruta.ts';
import { Tecnicos } from '../mantenimientos/Repetir.tsx';
import { EditaZona } from './EditaZona.tsx';
import { empieza, haceDias, laborDe } from './labor.ts';

export { abreZona, empieza, laborDe, sueltaVacio } from './labor.ts';
export { EnZona } from './Pintor.tsx';

/** Por qué está así, en una frase entera. */
function porque(z: Zona, hoy: string, cfg: CfgVeg): string {
  const q = situa(z, hoy, cfg), va = z.clase === 'vallado', que = va ? 'corte' : 'desbroce', l: string[] = [];
  if (q.altura && q.altura.cm > q.limite) l.push(`Mide ${numero(q.altura.cm)} cm y el límite es de ${q.limite}.`);
  if (!q.ultimo) l.push(va ? 'Todavía no se ha cortado.' : 'Todavía no se ha desbrozado.');
  else if (!va && q.m2 && q.pct < 50) l.push(`Solo está hecho el ${Math.round(q.pct)} %.`);
  else if (!q.m2) l.push(`Hace ${diasEntre(q.ultimo, hoy)} días del último ${que}. El plazo es de ${cfg.caduca}.`);
  if (l.length) return l.join(' ');
  if (q.previsto !== null && q.previsto <= cfg.aviso) l.push(q.previsto ? `Llegará al límite en ${q.previsto} ${q.previsto === 1 ? 'día' : 'días'}.` : 'Ya habrá llegado al límite.');
  if (q.quedan !== null && q.quedan <= cfg.aviso) l.push(`Toca repasar en ${q.quedan} ${q.quedan === 1 ? 'día' : 'días'}.`);
  return l.join(' ') || `Último ${que}, ${haceDias(diasEntre(q.ultimo!, hoy))}.`;
}

/** Un número y el día. Si pasa del límite, lo dice mientras se escribe. */
function MideAltura({ z, limite, cierra: fin }: { z: Zona; limite: number; cierra: () => void }) {
  const s = useEstado(), [v, pon] = useState({ cm: '', dia: s.hoy }), [mal, ponMal] = useState<['cm' | 'dia' | '', string]>(['', '']), [va, ponVa] = useState(false), n = leeNumero(v.cm), pasa = n !== null && n > limite && n <= 500;
  const guarda = async (fuera: () => void) => {
    if (va) return;
    if (!v.cm.trim()) return ponMal(['cm', 'Escribe la altura']);
    if (n === null || n < 0 || n > 500) return ponMal(['cm', 'La altura no es válida']);
    if (!v.dia || v.dia > s.hoy) return ponMal(['dia', 'No puede ser una fecha futura']);
    ponVa(true);
    const id = nuevoId();
    if (!(await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor('altura', z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR.altura.nombre, previsto: v.dia, hora: '', tecnicos: {}, labor: 'altura', zonaId: z.id }))) return ponVa(false);
    await opera('responder', id, { bloque: ALTURA, valor: n, antes: null });
    await opera('completar', id, v.dia === s.hoy ? {} : { dia: v.dia });
    fuera();
    di(`${z.codigo}: ${numero(n)} cm`, 'ok', { nombre: 'Deshacer', haz: () => void opera('baja', id, { motivo: 'Deshacer' }) });
  };
  return (
    <Dialogo t="Medir altura" texto={`${z.codigo} ${z.nombre}`} i="regla" c="verde" cierra={fin} sucia={!!v.cm.trim()} manda={guarda}>{(fuera) => ({
      cuerpo: <><Campo t="Altura media" mal={mal[0] === 'cm' ? mal[1] : ''} ayuda={pasa ? <span className="pasa-l" role="status"><Ic n="alerta" />Pasa del límite, que es de {limite} cm</span> : `Límite, ${limite} cm`}>{(id) => <span className="unid"><input id={id} inputMode="decimal" autoComplete="off" autoFocus maxLength={6} value={v.cm} aria-invalid={mal[0] === 'cm'} onChange={(e) => { ponMal(['', '']); pon({ ...v, cm: e.target.value }); }} /><b>cm</b></span>}</Campo>
        <Campo t="Día" mal={mal[0] === 'dia' ? mal[1] : ''}>{(id) => <input id={id} type="date" max={s.hoy} value={v.dia} aria-invalid={mal[0] === 'dia'} onChange={(e) => { ponMal(['', '']); pon({ ...v, dia: e.target.value }); }} />}</Campo></>,
      pie: <><button type="button" className="b2" onClick={fuera}>Cancelar</button><button className="b1" disabled={va}>Guardar</button></>,
    })}</Dialogo>
  );
}
/** Dejarla puesta para un día, con técnico o sin él. */
function PonDia({ z, cierra: fin }: { z: Zona; cierra: () => void }) {
  const s = useEstado(), labor = laborDe(z), [dia, ponDia] = useState(s.hoy), [tec, ponTec] = useState<Record<string, string>>({}), [mal, ponMal] = useState(''), [va, ponVa] = useState(false);
  const guarda = async (fuera: () => void) => {
    if (va) return;
    if (!dia) return ponMal('Elige un día');
    if (trabajos(s).some((t) => t.zonaId === z.id && t.labor === labor && t.abierto && t.previsto === dia)) return ponMal('Ya está puesta para ese día');
    ponVa(true);
    if (!(await empieza(z, labor, dia, true, tec))) return ponVa(false);
    fuera();
    di(`${z.codigo}: ${relativo(dia, s.hoy).toLowerCase()}${Object.keys(tec).length ? `, ${Object.values(tec).join(' y ')}` : ''}`);
  };
  return (
    <Dialogo t={labor === 'corte' ? 'Planificar el corte' : 'Planificar el desbroce'} texto={`${z.codigo} ${z.nombre}`} i="plan" c="verde" cierra={fin} sucia={dia !== s.hoy || Object.keys(tec).length > 0} manda={guarda}>{(fuera) => ({
      cuerpo: <><Campo t="Día" mal={mal}>{(id) => <input id={id} type="date" autoFocus value={dia} aria-invalid={!!mal} onChange={(e) => { ponMal(''); ponDia(e.target.value); }} />}</Campo><Tecnicos mod="vegetacion" v={tec} pon={ponTec} /></>,
      pie: <><button type="button" className="b2" onClick={fuera}>Cancelar</button><button className="b1" disabled={va}>Planificar</button></>,
    })}</Dialogo>
  );
}

interface Registro { id: string; dia: string; en: string; k: string; t: string; nombre: string }
export function FichaZona({ id }: { id: string }) {
  const s = useEstado(), z = zona(id, s);
  if (z) return <Ficha z={z} />;
  return <Hoja t="Zona" c={s.zonas ? 'auto' : ''} cierra={cierra} conRuta>{s.zonas ? <Vacio i="mapa" t="Esta zona ya no está en el plano" b="Ver el plano" haz={() => alPlano('')}>Lo que se hizo en ella sigue en el histórico.</Vacio> : !s.enLinea || s.carga === 'error' ? <Vacio mal i="alerta" t="No se ha podido abrir" b="Reintentar" haz={vuelveACargar}>Comprueba la conexión y vuelve a intentarlo.</Vacio> : <Hueco altos={[98, 104, 34, 262, 34, 214]} />}</Hoja>;
}
function Ficha({ z }: { z: Zona }) {
  const s = useEstado(), q = situa(z, s.hoy, s.cfgVeg), trab = puedo('trabajar', s), plan = puedo('planificar', s), [ver, ponVer] = useState<'mide' | 'dia' | 'edita' | 'otra' | null>(null), va = z.clase === 'vallado', senal = z.clase === 'senal', area = z.clase === 'area', labor = laborDe(z), n = NIVEL[q.nivel], no = () => ponVer(null);
  const suyos = trabajos(s).filter((t) => t.zonaId === z.id && t.abierto).sort((a, b) => a.previsto.localeCompare(b.previsto)), curso = suyos.filter((t) => t.pasada);
  const pct = (h: { m2: number; total: number }) => (h.total ? Math.round((h.m2 / h.total) * 100) : 0), cifra = (h: { m2: number; total: number }) => cifraZ(z, h.m2) + (area && pct(h) < 100 ? ` · ${pct(h)} %` : '');
  const l: Registro[] = [...curso.map((t) => ({ id: t.id, dia: t.previsto, en: t.cambiado.en, k: 'azul', t: `Desbroce en curso · ${pct(t.pasada!)} %`, nombre: tecnicosDe(t) || t.cambiado.nombre })), ...[...Object.entries(z.hechos).map(([id, h]) => ({ id, dia: h.dia, en: h.en, k: 'verde', t: `${va ? 'Corte' : 'Desbroce'} · ${cifra(h)}`, nombre: h.nombre })), ...Object.entries(z.medidas).map(([id, h]) => ({ id, dia: h.dia, en: h.en, k: h.cm > q.limite ? 'rojo' : 'verde', t: `Altura · ${numero(h.cm)} cm`, nombre: h.nombre }))].sort((a, b) => b.dia.localeCompare(a.dia) || b.en.localeCompare(a.en))].slice(0, 40);
  const apunta = async (otro = false) => { const id = await empieza(z, labor, undefined, otro); if (id) abre(id, 'ejecucion'); };
  // Repetir lo que se acaba de hacer entero suele ser un descuido. Lo hecho a medias lo pregunta el pintor.
  const reciente = !!q.ultimo && diasEntre(q.ultimo, s.hoy) <= s.cfgVeg.freno && (va || q.pct >= 99) && !suyos.some((t) => t.labor === labor && t.previsto <= s.hoy);
  const abreUno = async (id: string) => { if (!trabajo(id, s)) { const d = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', 'vegetacion'), where('id', '==', id))).catch(() => null), t = d?.docs[0]?.data() as Trabajo | undefined; if (!t) return di('Hace falta conexión para abrirlo', 'sinred'); conoce(t); } abre(id); };
  return (
    <Hoja t={`${z.codigo} ${z.nombre}`} sub={senal ? 'Señal' : `${CATEGORIA[z.categoria]} · ${cifraZ(z, z.medida)}`} c={senal ? 'auto' : ''} cierra={cierra} conRuta pie={trab && !senal && <button type="button" className="b1" onClick={() => (reciente ? ponVer('otra') : void apunta())}><Ic n={va ? 'ok' : 'pincel'} />{va ? 'Apuntar corte' : 'Apuntar desbroce'}</button>}>
      {!senal && <div className={`zsit p-${n.c}`}><span className="cuad"><Ic n={ICONO_N[q.nivel]} /></span><div><b>{n.nombre}</b><p>{porque(z, s.hoy, s.cfgVeg)}</p></div></div>}
      <div className="dos hazlo">{trab && area && <button type="button" className="b2" onClick={() => ponVer('mide')}><Ic n="regla" />Medir altura</button>}{trab && !senal && <button type="button" className="b2" onClick={() => ponVer('dia')}><Ic n="plan" />Planificar</button>}<button type="button" className="b2" onClick={() => alPlano(z.id)}><Ic n="mapa" />Ver en el plano</button>{plan && <button type="button" className="b2" onClick={() => ponVer('edita')}><Ic n="lapiz" />Editar</button>}</div>
      <Apt i="lista" t="Datos" c="filas"><Datos l={[
        senal && ['Categoría', CATEGORIA[z.categoria]],
        !senal && [va ? 'Último corte' : 'Último desbroce', q.ultimo ? enCorto(q.ultimo) : 'Nunca'],
        curso[0] && ['Hecho del que está en marcha', `${pct(curso[0].pasada!)} %`],
        area && q.m2 > 0 && ['Desbrozado', `${Math.round(q.pct)} % · ${cifraZ(z, q.m2)}`],
        area && ['Altura', q.altura ? <span className={q.altura.cm > q.limite ? 't-rojo' : ''}>{numero(q.altura.cm)} cm de {q.limite}</span> : `Sin medir · límite, ${q.limite} cm`],
        area && q.altura && ['Medida el', enCorto(q.altura.dia)],
        q.ritmo !== null && ['Crece', `${numero(Math.round(q.ritmo * 10) / 10)} cm al día`],
        !!q.previsto && ['Llega al límite', `En ${q.previsto} ${q.previsto === 1 ? 'día' : 'días'}`],
        q.quedan !== null && ['Toca repasar', `En ${q.quedan} ${q.quedan === 1 ? 'día' : 'días'}`],
        ...(senal ? [] : suyos.length ? suyos.map((t, i): [string, React.ReactNode] => [i ? 'Y después' : 'Previsto', <button type="button" className="enl" onClick={() => abre(t.id)}>{relativo(t.previsto, s.hoy)} · {tecnicosDe(t) || 'Sin técnico'}</button>]) : [['Previsto', 'Sin planificar'] as [string, string]]),
      ]} />{z.descripcion && <p className="desc-z">{z.descripcion}</p>}</Apt>
      {!senal && <Apt i="hora" t="Historial" n={l.length || undefined} c="filas">{l.length ? <ListaLarga l={l} paso={3} mas={40} c="filas">{(r) => <Fa key={r.id + r.t} k={r.k} t={r.t} s={`${enCorto(r.dia)} · ${r.nombre}`} haz={() => void abreUno(r.id)} />}</ListaLarga> : <Nadie>Sin registros en el último año</Nadie>}</Apt>}
      {ver === 'mide' && <MideAltura z={z} limite={q.limite} cierra={no} />}
      {ver === 'dia' && <PonDia z={z} cierra={no} />}
      {ver === 'otra' && <Pregunta t={va ? 'Ya está cortado' : 'Ya está desbrozada'} texto={`Se apuntó ${haceDias(diasEntre(q.ultimo!, s.hoy))}. ¿Apuntar otro ${va ? 'corte' : 'desbroce'}?`} b="Apuntar otro" haz={() => void apunta(true)} cierra={no} />}
      {ver === 'edita' && <EditaZona z={z} cierra={no} />}
    </Hoja>
  );
}
