// La ficha de una actuación: cabecera, pestañas y pie fijos. Datos, Económica y Ejecución van cada una en su archivo.
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Bloque } from '../../../comun/fichas.ts';
import { enCorto, momentoCorto } from '../../../comun/fechas.ts';
import { esSuyo, falta, fotosDe } from '../../../comun/operaciones.ts';
import { MODULO } from '../../../comun/permisos.ts';
import type { Estado as EstadoT } from '../../../comun/tipos.ts';
import { LABOR } from '../../../comun/vegetacion.ts';
import { guardaFoto } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { deshaz, opera, puedo, trabajo, trabajoDeBaja, trae, useEstado, type Vista } from '../../nucleo.ts';
import { Apt, capaCierra, cierraHoja, Datos, Hoja, Hueco, NoEsta, Panel, Pes, Pregunta, Trozos, usePes } from '../../piezas.tsx';
import { useSitioDePes } from '../../piezas/sitio.ts';
import { cambia as cambiaFicha, cierra, tomaPestana, type PesFicha } from '../../ruta.ts';
import { useOrden } from '../comun.tsx';
import { ListaEnvios } from '../config/Envios.tsx';
import { diaParte, diHecho, hechoDe, puedeReabrir, queFalta, useCambio } from '../estados.tsx';
import { limpiaDe } from '../paneles/Notificaciones.tsx';
import { sueltaVacio } from '../plano/Zonas.tsx';
import { conBorrador, leeBorrador, ponBorrador } from './borrador.ts';
import { Camara, fotosT } from './Camara.tsx';
import { conBorradores, guardaR, sinGuardar, type Borradores } from './Cuestionario.tsx';
import { FichaDatos, QueHacer } from './Datos.tsx';
import { Economica, PieEconomica } from './Economica.tsx';
import { Ejecucion } from './Ejecucion.tsx';
import { Historial } from './Historial.tsx';
import { Visor } from './Visor.tsx';

const NADA: Borradores = {};
/** La pestaña en la que se abre: la que se pida o, si quedó algo a medias, Ejecución, que es donde se escribe. Sin nada de eso, la de su estado. */
const entra = (id: string) => tomaPestana() ?? (conBorrador(id) ? 'ejecucion' : null);
/** «Incidencia 0240», «Obra menor 0251», «Desbroce 0312». */
const queEs = (t: Vista) => `${t.menor ? 'Obra menor' : t.labor ? LABOR[t.labor].nombre : MODULO[t.modulo].uno} ${t.numero ?? 'sin número hasta enviar'}`;

/** Lo dado de baja se puede ver y recuperar. No se puede cambiar nada más. */
function DeBaja({ t }: { t: Vista }) {
  const s = useEstado(), puede = puedo('planificar', s) || (puedo('trabajar', s) && esSuyo(t, s.yo!.uid)), [va, ponVa] = useState(false);
  const recupera = async () => { ponVa(true); if (await opera('recuperar', t.id, {})) diHecho('Trabajo recuperado'); ponVa(false); };
  return (
    <Hoja t={t.titulo} sub={queEs(t)} cierra={cierra} conRuta pie={puede ? <button type="button" className="b1" disabled={va} onClick={() => void recupera()}><Ic n="volver" />Recuperar</button> : undefined}>
      <Apt i="borrar" t="Dado de baja" c="filas"><Datos l={[['Quién', t.baja!.nombre], ['Cuándo', momentoCorto(t.baja!.en)], !!t.baja!.motivo && ['Motivo', t.baja!.motivo], ['Lugar', t.lugar || 'Sin lugar'], ['Previsto', enCorto(t.previsto)], t.estado === 'completado' && !!t.completado && ['Completado', enCorto(t.completado.dia)]]} /></Apt>
      <QueHacer t={t} /><Historial t={t} abierto />
    </Hoja>
  );
}
/** `oficina`: abre en Datos y deja pasar a la anterior y a la siguiente. El técnico entra en Ejecución. `camara`: abre ya la cámara. */
export function Ficha({ id, camara = false, oficina = false }: { id: string; camara?: boolean; oficina?: boolean }) {
  const s = useEstado(), t = trabajo(id, s), orden = useOrden(), pid = usePes(), { cambia, capa } = useCambio(), [de, ponDe] = useState(id), [hoja, ponHoja] = useState<PesFicha | null>(() => entra(id)),
    [cam, ponCam] = useState<Bloque | boolean>(camara), [sinFoto, ponSinFoto] = useState(false), [ver, ponVer] = useState<number | null>(null), [hecho, ponHecho] = useState(false), [borr, ponBorr] = useState<Borradores>(() => leeBorrador(`${id}|respuestas`, NADA)), [otroDia, ponDia0] = useState<string | null>(() => leeBorrador(`dia|${id}`, null)), [buscado, ponBuscado] = useState(''), [envios, ponEnvios] = useState(false), [pasando, ponPasando] = useState(false);
  // Al pasar a otra, la ventana es la misma y lo de la anterior no se arrastra.
  if (de !== id) { ponDe(id); ponCam(camara); ponSinFoto(false); ponVer(null); ponHecho(false); ponBorr(leeBorrador(`${id}|respuestas`, NADA)); ponDia0(leeBorrador(`dia|${id}`, null)); ponEnvios(false); const p = entra(id); if (p) ponHoja(p); }
  // El día en que se hizo, si no es hoy, también espera a que se complete.
  const ponDia = (d: string | null) => { ponBorrador(`dia|${id}`, d, null); ponDia0(d); };
  const aqui = useRef(id);
  aqui.current = id;
  // Al pasar a otra, lo que se estaba guardando de la anterior termina después: va a la suya.
  const escribe = useCallback((k: string, b: Borradores[string] | null) => {
    const pasa = (x: Borradores) => { if (b) return { ...x, [k]: b }; if (!x[k]) return x; const { [k]: _, ...r } = x; return r; }, clave = `${id}|respuestas`;
    if (aqui.current === id) ponBorr(pasa); else ponBorrador(clave, pasa(leeBorrador(clave, NADA)), NADA);
  }, [id]);
  useEffect(() => ponBorrador(`${de}|respuestas`, borr, NADA), [de, borr]);
  useEffect(() => { if (!t && s.carga !== 'cargando') trae(id); }, [!t, s.carga, id]);
  // Sin conexión nadie dice que no exista: se da por perdido cuando lo guardado en el móvil ya ha tenido tiempo de salir.
  useEffect(() => { if (t || s.carga === 'cargando') return; const k = setTimeout(() => ponBuscado(id), 1500); return () => clearTimeout(k); }, [!t, s.carga, id]);
  // Al resolver uno, los demás del trabajo se vuelven a intentar y por un momento no hay ninguno rechazado: se cierra cuando ya no queda nada suyo.
  const quedan = s.envios.some((x) => x.op.trabajo === id);
  useEffect(() => { if (!quedan) ponEnvios(false); }, [quedan]);
  useEffect(() => { limpiaDe(id); }, [id, s.avisos.length]);
  // Al cerrarse, antes se guarda lo que estuviera a medias en sus campos y después se mira si se ha quedado vacío.
  useEffect(() => { aqui.current = id; return () => { aqui.current = ''; queueMicrotask(() => void sueltaVacio(id)); }; }, [id]);
  const deBaja = trabajoDeBaja(id, s), eco = t?.modulo === 'incidencias' && puedo('importes', s), v: PesFicha = hoja && (hoja !== 'economica' || eco) ? hoja : !oficina || t?.estado === 'curso' || t?.estado === 'material' || t?.rechazados ? 'ejecucion' : 'datos';
  useSitioDePes(pid, v, `${id}|${!!t}`);
  if (!t && deBaja) return <DeBaja t={deBaja} />;
  if (!t) return <Hoja t="Actuación" cierra={cierra} conRuta>{!s.faltan.includes(id) && (s.enLinea || buscado !== id) ? <Hueco altos={[34, 110, 34, 260]} /> : <NoEsta ruta={`trabajos/${id}`} id={id}>Puede que se haya dado de baja o que no esté en este aparato.</NoEsta>}</Hoja>;
  const trab = puedo('trabajar', s), plan = puedo('planificar', s), mio = trab && esSuyo(t, s.yo!.uid), ok = !t.abierto, fotos = fotosDe(t), fijo = ok || !trab, corrige = (plan || mio) && t.estado === 'completado' && !t.certificado, dia = otroDia ?? t.hecho ?? diaParte(t) ?? s.hoy;
  const pestanas = [['datos', 'Datos'], ...(eco ? [['economica', 'Económica']] : []), ['ejecucion', 'Ejecución']] as [PesFicha, string][];
  const lleno = conBorradores(t, borr), f = falta(lleno), i = oficina ? orden.indexOf(id) : -1, reabre = puedeReabrir(t);
  // Las fotos recién hechas: se dice y, con el teclado, se va a la primera. El botón de «Hacer foto» ya es otro.
  const aLaNueva = (n: number) => {
    const ya = new Set(fotos.map(([k]) => k)), voz = document.getElementById('voz');
    flushSync(() => ponCam(false));
    const l = fotosDe(trabajo(id) ?? t), j = l.findIndex(([k]) => !ya.has(k)), x = document.getElementById(`${pid}-ejecucion`)?.querySelector<HTMLElement>(`.foto[aria-label="Ver la foto ${j + 1}"]`);
    if (voz) { voz.textContent = ''; setTimeout(() => { voz.textContent = fotosT(n); }, 150); }
    x?.focus({ preventScroll: true });
    if (x?.matches(':focus-visible')) x.scrollIntoView({ block: 'nearest' });
  };
  const comp = async () => {
    if (hecho) return;
    ponHecho(true);
    ponHoja(v);
    for (const x of sinGuardar(t, borr)) if (!(await guardaR(t, x.b, x.valor, x.motivo ? { motivo: x.motivo } : {}))) return ponHecho(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion:reduce)').matches ? 200 : 560));
    const op = await opera('completar', t.id, dia !== s.hoy || t.hecho ? { dia } : {});
    if (!op) return ponHecho(false);
    navigator.vibrate?.(25);
    diHecho(hechoDe(t), 'ok', { nombre: 'Deshacer', id: t.id, haz: () => void deshaz(op, t.id, t) });
    ponBorr(NADA);
    ponDia(null);
    cierraHoja();
  };
  /** Abre Ejecución y lleva el foco a lo que falta. */
  const va = (sel: string) => { flushSync(() => ponHoja('ejecucion')); const e = document.getElementById(`${pid}-ejecucion`), x = e?.querySelector<HTMLElement>(sel) ?? e?.querySelector<HTMLElement>('.tabla-p button'); x?.scrollIntoView({ block: 'center' }); x?.focus({ preventScroll: true }); };
  // Lo que falta para completarla. Es el botón del pie y también lo que pasa al tocar «Completado».
  const mot = f && 'bloque' in f && f.bloque && borr[f.bloque.id]?.pideMotivo;
  const que = queFalta(lleno);
  const [texto, sigue] = !f ? ['Completar', () => void comp()] : f.que === 'foto' ? [f.bloque?.texto && f.bloque.texto.length < 26 ? f.bloque.texto : 'Hacer foto', () => ponCam(f.bloque ?? true)] : f.que === 'pintar' ? ['Falta marcar lo hecho', () => va('.mini')]
    : [mot ? 'Escribe el motivo' : `Falta${que!.n === 1 ? '' : 'n'} ${que!.t}`, () => va(`[data-${mot ? 'mot' : 'pto'}="${f.bloque.id}"]`)];
  // Tocar el estado que ya tiene no hace nada: volver a completar lo hecho lo reescribe, y deshacerlo lo reabre.
  const pasa = (e: EstadoT) => { if (e === t.estado) return; if (e === 'completado') sigue(); else cambia(t, e); };
  const boton = t.estado === 'noaplica' && (plan || mio) ? <button type="button" className="b2" onClick={() => cambia(t, 'previsto')}><Ic n="volver" />Volver a abrir</button>
    : ok || !trab ? (t.estado === 'completado' && reabre ? <button type="button" className="b2" onClick={() => cambia(t, 'previsto')}><Ic n="volver" />Reabrir</button> : <button type="button" className="b2" onClick={() => capaCierra()}>Cerrar</button>)
      : <button type="button" className={`b1${hecho ? ' hecho' : ''}`} onClick={sigue}>{hecho ? <><svg className="hace" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" pathLength="100" /><path pathLength="100" d="m14 25 7 7 14-15" /></svg>{s.enLinea ? 'Hecho' : 'Guardado en el móvil'}</> : <>{!f ? <Ic n="ok" /> : f.que === 'foto' ? <Ic n="foto" /> : null}{texto}{f && f.que !== 'foto' && <Ic n="der" />}</>}</button>;
  const paso = (n: number, nombre: string, ic: 'izq' | 'der') => <button type="button" className="b2 paso" aria-label={nombre} disabled={!orden[i + n]} onClick={() => { ponPasando(true); ponHoja(v); cambiaFicha(orden[i + n]!); }}><Ic n={ic} /></button>;
  return (
    <><Hoja t={t.titulo} nombre={`${queEs(t)}: ${t.titulo}`} sub={oficina ? <Trozos l={[queEs(t), i >= 0 && orden.length > 1 && `${i + 1} de ${orden.length}`]} /> : [t.numero ?? 'Sin número hasta enviar', t.lugar].filter(Boolean).join(' · ')} cierra={cierra} conRuta
      fijo={<><Pes id={pid} nombre="Apartados de la ficha" v={v} pon={ponHoja} ops={pestanas} />{t.rechazados > 0 && <button type="button" className="franja-r" aria-haspopup="dialog" onClick={() => ponEnvios(true)}><Ic n="alerta" />No se ha podido enviar. Ver motivo</button>}<p className="sr" role="status">{pasando && i >= 0 && `${t.titulo}, ${i + 1} de ${orden.length}`}</p></>}
      pie={<>{i >= 0 && orden.length > 1 && <>{paso(-1, 'Anterior', 'izq')}{paso(1, 'Siguiente', 'der')}</>}{v === 'economica' ? <PieEconomica t={t} si={boton} /> : boton}</>}>
      <Panel key={`d${id}`} id={pid} k="datos" v={v}><FichaDatos t={t} cambia={plan || mio} alPresupuesto={eco ? () => ponHoja('economica') : undefined} /></Panel>
      {eco && <Panel key={`e${id}`} id={pid} k="economica" v={v}><Economica t={t} /></Panel>}
      <Panel key={`j${id}`} id={pid} k="ejecucion" v={v}><Ejecucion t={t} oficina={oficina} trab={trab} fijo={fijo} corrige={corrige} reabre={reabre} dia={dia} ponDia={ponDia} cambia={pasa} borr={borr} escribe={escribe} camara={ponCam} ver={ponVer} sinFoto={() => ponSinFoto(true)} /></Panel>
    </Hoja>{capa}
      {envios && quedan && <Hoja t="Envíos" sub={queEs(t)} c="auto" cierra={() => ponEnvios(false)}><ListaEnvios de={id} /></Hoja>}
      {cam && <Camara t={typeof cam === 'object' && cam.texto ? cam.texto : t.titulo} cierra={() => ponCam(false)} hecha={(x) => guardaFoto(t.id, x, typeof cam === 'object' ? cam.id : undefined)} fin={aLaNueva} />}
      {ver !== null && fotos[ver] && <Visor t={t} fotos={fotos} i={ver} pon={ponVer} cierra={() => ponVer(null)} />}
      {sinFoto && <Pregunta t="¿Por qué no hay foto?" motivo="Motivo" b="Guardar" haz={(m) => opera('sinFoto', t.id, { motivo: m })} cierra={() => ponSinFoto(false)} />}</>
  );
}
