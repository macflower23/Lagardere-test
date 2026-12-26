// Un trabajo en la hoja del día: se marca de un toque, se abre tocando el nombre y lo demás va en «···».
import type { ReactNode } from 'react';
import { diaDe, enCorto, horaDe, SIN_HORA, type Dia } from '../../../comun/fechas.ts';
import { fotosDe } from '../../../comun/operaciones.ts';
import { MODULO } from '../../../comun/permisos.ts';
import { corto, deNadie, desdeCuando, llevaTabla, queHace, quienDe, seccionDe, TIPO_PARTE, type Grupo } from '../../../comun/plan.ts';
import { ALTURA, CATEGORIA, cifraZ, limiteDe, situa } from '../../../comun/vegetacion.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { conoce, lee, puedo, useEstado, zona, type Vista } from '../../nucleo.ts';
import { claseDe, desdeEl, Marcada, Pil, situacion, Trozos, vaTarde } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { completa, puedeMover } from '../estados.tsx';
import { Marca } from '../mantenimientos/Marca.tsx';
import { diaT, type Mando } from './Mando.tsx';

/** Con varios elegidos: si está marcado y qué pasa al tocarlo. */
export interface Elige { on: (id: string) => boolean; toca: (l: Vista[], seguidas?: boolean) => void }
export interface PropsT { dia: Dia; mando: Mando; reabre: (t: Vista) => void; elige?: Elige | undefined }
type Sit = [color: string, icono: Icono | undefined, texto: string];
const corta = (d: Dia) => enCorto(d).slice(0, 5);

/** Qué parte de la zona se ha hecho, en tanto por ciento. */
const parteDe = (t: Vista) => (t.pasada ? Math.round((t.pasada.m2 / (t.pasada.total || 1)) * 100) : null);
/** La altura medida. `mal`: pasa del límite y desde entonces no se ha vuelto a cortar. */
export function medidaDe(t: Vista): { cm: number; limite?: number; mal: boolean } | null {
  const cm = t.labor === 'altura' && t.respuestas[ALTURA]?.valor, z = t.zonaId ? zona(t.zonaId) : undefined, s = lee();
  if (typeof cm !== 'number') return null;
  if (!z) return { cm, mal: false };
  const limite = limiteDe(z, s.cfgVeg);
  return { cm, limite, mal: cm > limite && !!situa(z, s.hoy, s.cfgVeg).altura };
}
/** Cuánto lleva hecho algo que se hace por partes: «12 de 96», «45 %». Hecho entero no dice nada. */
export function avanceDe(t: Vista): string {
  const x = t.abierto ? llevaTabla(t) : null, p = parteDe(t);
  return x ? (x.n || seccionDe(t) === 'mensual' ? `${x.n} de ${x.de}` : '') : p !== null && (t.abierto || p < 100) ? `${p} %` : '';
}
/** Lo que hay que saber de él ahora, si hay algo. Lo que solo está pendiente no dice nada. */
export function dice(t: Vista, dia: Dia, hoy: Dia, enLinea: boolean): Sit | null {
  const e = situacion(sinEnvio(t, enLinea), hoy, true), c = t.completado, en = c && (c.movil ?? c.en), a = avanceDe(t), m = medidaDe(t);
  if (t.rechazados) return ['rojo', 'alerta', 'No enviado'];
  if (t.porEnviar && !enLinea) return ['azul', 'nube', 'Por enviar'];
  if (e[2] === 'Fuera de límite' || e[2] === 'Por aprobar') return [e[1], e[0], e[2]];
  if (m) return [m.mal ? 'rojo' : 'verde', m.mal ? 'alerta' : 'ok', `${m.cm} cm${m.limite ? `, límite ${m.limite}` : ''}`];
  if (c && a) return ['verde', 'ok', `Hecho · ${a}`];
  if (c) return ['verde', 'ok', c.dia !== dia ? `Hecho el ${corta(c.dia)}` : en && !en.endsWith(SIN_HORA) && diaDe(en) === c.dia ? `Hecho ${horaDe(en)}` : 'Hecho'];
  if (!t.abierto) return ['gris', 'x', e[2]];
  if (vaTarde(t, hoy)) return ['rojo', 'alerta', dia === hoy ? `Era el ${corta(t.hasta || t.previsto)}` : 'Sin hacer'];
  // Respecto al día que se mira: en la hoja de mañana, el aviso de hoy también viene de antes.
  if (desdeEl(t, dia)) return ['ambar', 'hora', desdeEl(t, dia)];
  if (t.estado === 'material') return ['gris', 'pausa', 'Sin material'];
  if (a) return ['azul', undefined, a];
  if (t.estado === 'curso') return ['azul', 'hora', 'En curso'];
  return t.hasta && t.hasta > dia && seccionDe(t) !== 'mensual' ? ['ambar', 'hora', `Hasta el ${corta(t.hasta)}`] : null;
}
/** Dónde es y cuánto es, dato a dato. El sitio, antes que de qué se trata. */
export function datosDe(t: Vista): string[] {
  const z = t.zonaId ? zona(t.zonaId) : undefined, x = llevaTabla(t), k = seccionDe(t), vigo = k === 'incidencias' || k === 'preventivos', p = t.pasada, parte = p && (parteDe(t) ?? 0) < 100;
  const l = [t.abierto && t.hora, vigo && (t.numero ?? 'Nuevo'), z ? CATEGORIA[z.categoria] : t.lugar, k === 'avisos' && (t.labor === 'peligro' ? ['Peligro', t.categoria] : [claseDe(t)]).filter(Boolean).join(': '), z && z.medida > 0 && t.labor !== 'altura' && (parte ? `${cifraZ(z, p.m2).replace(/\s*m²?$/, '')} de ${cifraZ(z, p.total)}` : cifraZ(z, z.medida)), k === 'mensual' && t.abierto && `Hasta el ${enCorto(t.hasta || t.previsto)}`, x && x.de > 0 && k !== 'mensual' && `${x.de} ${x.de === 1 ? x.que.replace(/s$/, '') : x.que}`, t.menor && 'Obra menor'].filter((d) => typeof d === 'string' && !!d) as string[];
  return l.length ? l : [MODULO[t.modulo].nombre];
}
export { Trozos };
/** Mientras se envía con conexión no cambia de color: sería un parpadeo. */
export const sinEnvio = (t: Vista, enLinea: boolean): Vista => (t.porEnviar && enLinea ? { ...t, porEnviar: 0 } : t);
const colorDe = (t: Vista, hoy: Dia, d: Sit | null, enLinea: boolean) => (d && ['azul', 'rojo'].includes(d[0]) ? d[0] : situacion(sinEnvio(t, enLinea), hoy, true)[1]);

/** El círculo da por hecho de un toque; la flecha lleva a lo que falta por rellenar; al elegir es una casilla. */
function Boton({ t, dia, mando, reabre, elige }: PropsT & { t: Vista }) {
  const s = useEstado(), n = corto(t);
  if (elige) return t.abierto ? <button type="button" className="hecho" role="checkbox" aria-checked={elige.on(t.id)} aria-label={`Elegir ${n}`} onClick={(e) => elige.toca([t], e.shiftKey)}><Marcada on={elige.on(t.id)} /></button> : <span className="hecho" />;
  if (!t.abierto) { const no = t.estado === 'noaplica', c = `hecho ${no ? 'no' : 'si'}`, i = <i><Ic n={no ? 'x' : 'ok'} /></i>; return puedeMover(t) ? <button type="button" className={c} aria-label={`${no ? 'No aplica. Volver a abrir' : 'Hecho. Reabrir'}: ${n}`} onClick={() => { conoce(t); reabre(t); }}>{i}</button> : <span className={c}>{i}</span>; }
  if (!puedo('trabajar', s)) return <span className="hecho"><i /></span>;
  if (t.tipo === TIPO_PARTE && !fotosDe(t).length) return <button type="button" className="hecho va" aria-label={`Añadir foto: ${n}`} onClick={() => mando.foto(t)}><i><Ic n="foto" /></i></button>;
  if (queHace(t) === 'abre') return <button type="button" className="hecho va" aria-label={`Rellenar: ${n}`} onClick={() => abre(t.id, 'ejecucion')}><i><Ic n="der" /></i></button>;
  // En un día pasado se apunta ese día. Un preventivo no lo admite: vale el de hoy.
  const suyo = dia < s.hoy && (t.modulo === 'vegetacion' || t.modulo === 'limpieza') ? dia : undefined;
  // Si estaba para más adelante se dice, porque hoy cuenta hoy.
  const mas = t.previsto > s.hoy ? ` hoy, ${diaT(s.hoy, s.hoy).toLowerCase()}. Estaba para el ${diaT(t.previsto, s.hoy).toLowerCase()}` : '';
  return <button type="button" className="hecho" aria-label={`Marcar como hecho: ${n}`} onClick={() => { conoce(t); void completa(t, suyo, mas); }}><i><Ic n="ok" /></i></button>;
}
const Punt = ({ l, n, mando }: { l: Vista[]; n: string; mando: Mando }) => { const s = useEstado(); return puedo('planificar', s) || puedo('trabajar', s) ? <button type="button" className="punt" aria-haspopup="menu" aria-label={`Más opciones de ${n}`} onClick={(e) => mando.menu(l, e.currentTarget)}><Ic n="masp" /></button> : <span className="punt" />; };
/** Con dos o más, solo los nombres: enteros no caben. Uno solo va en dos renglones antes que cortado. */
const enCortoQ = (q: string) => (q.includes(', ') ? q.split(', ').map((x) => x.split(' ')[0]).join(', ') : q);
const De = ({ q }: { q: string }) => (q ? <span className="te"><Ic n="persona" /><span className="dosl" title={q}>{enCortoQ(q)}</span></span> : <span className="te sin"><Ic n="persona" />Sin técnico</span>);
/** El color del mantenimiento va pegado al primer dato. */
const conMarca = (t: Vista, l: ReactNode[]) => { const [a, ...r] = l.filter(Boolean); return [t.color ? <><Marca c={t.color} />{a}</> : a, ...r]; };
const Sin = <b className="t-ambar">Sin técnico</b>;

export function Tra({ t, entero, ...x }: PropsT & { t: Vista; /** Fuera de su apartado, «Z-05» a secas no dice qué es */ entero?: boolean }) {
  const s = useEstado(), d = dice(t, x.dia, s.hoy, s.enLinea), l = datosDe(t), q = quienDe(t), n = entero ? t.titulo : corto(t), on = !!x.elige?.on(t.id), nadie = !q && t.abierto;
  return (
    <article className={`tra k-${colorDe(t, s.hoy, d, s.enLinea)}${t.abierto ? '' : ' lista-h'}${on ? ' eleg' : ''}`} data-k={t.id}>
      <Boton t={t} {...x} />
      <button type="button" disabled={!!x.elige && !t.abierto} tabIndex={x.elige ? -1 : 0} onClick={(e) => (x.elige ? x.elige.toca([t], e.shiftKey) : abre(t.id))}><b className="dosl" title={n}>{n}</b>
        <Trozos c="lar" l={conMarca(t, [t.maximo && <b className="t-nar">MÁXIMO</b>, ...l])} />
        <Trozos c="cor" l={conMarca(t, [t.maximo && <b className="t-nar">MÁXIMO</b>, d && <b className={`t-${d[0]}`}>{d[2]}</b>, enCortoQ(q) || (nadie && Sin), ...l])} /></button>
      {q || nadie ? <De q={q} /> : <span className="te" />}{d ? <Pil c={d[0]} {...(d[1] && { i: d[1] })}>{d[2]}</Pil> : <span className="pil" />}<Punt l={[t]} n={n} mando={x.mando} />
    </article>
  );
}
/** Lo que manda sobre el resto del día: con su explicación entera a la vista. */
export function Extra({ t, ...x }: PropsT & { t: Vista }) {
  const s = useEstado(), d = dice(t, x.dia, s.hoy, s.enLinea), q = quienDe(t), on = !!x.elige?.on(t.id);
  return (
    <article className={`tra extra${t.abierto ? '' : ' lista-h'}${on ? ' eleg' : ''}`} data-k={t.id}><Boton t={t} {...x} />
      <button type="button" disabled={!!x.elige && !t.abierto} tabIndex={x.elige ? -1 : 0} onClick={(e) => (x.elige ? x.elige.toca([t], e.shiftKey) : abre(t.id))}><h3>{t.titulo}</h3>{t.descripcion && <p>{t.descripcion}</p>}<Trozos c="lar" l={[t.hora, t.lugar]} /><Trozos c="cor" l={[d && <b className={`t-${d[0]}`}>{d[2]}</b>, enCortoQ(q) || (t.abierto && Sin), t.hora, t.lugar]} /></button>
      {q || t.abierto ? <De q={q} /> : <span className="te" />}{d ? <Pil c={d[0]} {...(d[1] && { i: d[1] })}>{d[2]}</Pil> : <span className="pil" />}<Punt l={[t]} n={t.titulo} mando={x.mando} /></article>
  );
}
/** El mismo mantenimiento sin hacer varios días: una fila, no una por día. */
export function Varios({ g, abreG, ...x }: PropsT & { g: Grupo<Vista>; abreG: () => void }) {
  const n = g.l.length, q = [...new Set(g.l.map(quienDe))], con = q.filter(Boolean), sin = g.l.filter(deNadie).length, L = new Set(g.l.map((t) => t.lugar).filter(Boolean)), quien = con.length > 1 ? `${con.length} técnicos` : (con[0] ?? ''), on = !!x.elige && g.l.every((t) => x.elige!.on(t.id)), l = [`${n} sin hacer`, L.size > 1 ? `${L.size} lugares` : [...L][0], quien && sin > 0 && <span className="t-ambar">{sin} sin técnico</span>], d = `Desde el ${corta(desdeCuando(g.l))}`;
  return (
    <article className={`tra k-rojo${on ? ' eleg' : ''}`} data-k={g.k}>
      {x.elige ? <button type="button" className="hecho" role="checkbox" aria-checked={on} aria-label={`Elegir ${g.t}, ${n} días`} onClick={() => x.elige!.toca(g.l)}><Marcada on={on} /></button> : <button type="button" className="hecho va" aria-label={`Ver los ${n} días de ${g.t}`} onClick={abreG}><i><Ic n="der" /></i></button>}
      <button type="button" tabIndex={x.elige ? -1 : 0} onClick={() => (x.elige ? x.elige.toca(g.l) : abreG())}><b className="dosl" title={g.t}>{g.t}</b><Trozos c="lar" l={l} /><Trozos c="cor" l={[<b className="t-rojo">{d}</b>, quien || Sin, ...l]} /></button>
      <De q={quien} /><Pil c="rojo" i="alerta">{d}</Pil><Punt l={g.l} n={g.t} mando={x.mando} /></article>
  );
}
