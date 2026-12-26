// Facturas › Albaranes: el papel del proveedor, con su archivo y las incidencias en que se ha gastado. El importe, solo para quien puede verlo.
import { orderBy, where } from 'firebase/firestore';
import { useRef, useState } from 'react';
import { adjuntosDe, type Albaran } from '../../../comun/albaranes.ts';
import { refDe } from '../../../comun/certificacion.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { enCorto, mesDe, nombreMes, primerDia } from '../../../comun/fechas.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { logoBytes } from '../../logo.ts';
import { di, nuevoId, puedo, trabajos, useEstado } from '../../nucleo.ts';
import { Acceso, Apt, Busca, Campo, Chip, cierraHoja, cuantos, Datos, enPuestos, Et, Eur, Fact, Fallida, Formulario, Hoja, Hueco, ListaLarga, llano, NoCoincide, Opt, Pregunta, Puestos, Sugiere, Total, useRecuerdo, Vacio, VentanaFiltros, type Filtros, type FiltroF, type MalF } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { manda, mandaYa, pideD, subeArchivo, useDoc, useLista, usePorNumero } from '../../vivo.ts';
import { LISTA, type EnLista } from '../comun.tsx';
import { Adjuntos, baja } from '../ficha/Documento.tsx';
import { enCaja } from '../ficha/Economica.tsx';
import { crea } from '../marco/Crear.tsx';

const codigo = (a: Albaran) => a.codigo.replace('ALB-', 'A-');
/** Sube archivos y los deja en el albarán. Un fallo en uno no descarta los demás. */
async function sube(ap: string, id: string, f: File[]) {
  const mal: [string, string][] = [];
  for (const x of f) try { const m = await manda('albaran/adjunto', { ap, id, adjunto: nuevoId(), ...(await subeArchivo(ap, id, x)) }); if (m) mal.push([x.name, m]); } catch (e) { mal.push([x.name, (e as Error).message]); }
  if (mal.length) di(`No se ${mal.length > 1 ? 'han' : 'ha'} guardado ${mal.map(([x]) => x).join(', ')}. ${mal[0]![1]}`, 'alerta'); else di(f.length === 1 ? 'Archivo guardado' : `${f.length} archivos guardados`);
}

type D = Pick<Albaran, 'titulo' | 'fecha' | 'proveedor' | 'numero' | 'trabajos'> & { importe: string };
/** Alta y ficha de un albarán. */
export function EditaAlbaran({ a: dado, cierra }: { a: Albaran | null; cierra: () => void }) {
  const s = useEstado(), R = `aeropuertos/${s.ap}`, [id] = useState(() => dado?.id ?? nuevoId()), ve = puedo('importes', s), solo = !puedo('planificar', s);
  // Al añadir un archivo a uno nuevo se guarda antes: desde ahí se sigue el que ya existe.
  const [hecho, ponHecho] = useState(false), suyo = useDoc<Albaran>(!dado && hecho ? `${R}/albaranes/${id}` : null).d, a = dado ?? suyo ?? null, im = useDoc<{ importe: number | null }>(a && ve ? `${R}/importesAlbaran/${id}` : null).d;
  const [d, pon] = useState<Partial<D>>({}), [q, ponQ] = useState(''), [mal, ponMal] = useState<[string, string]>(['', '']), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false);
  const era: D = { titulo: a?.titulo ?? '', fecha: a?.fecha ?? s.hoy, proveedor: a?.proveedor ?? '', numero: a?.numero ?? '', trabajos: a?.trabajos ?? {}, importe: enCaja(im?.importe) }, v: D = { ...era, ...d }, igual = (k: keyof D) => (k === 'trabajos' ? Object.keys(v.trabajos).sort().join() === Object.keys(era.trabajos).sort().join() : v[k] === era[k]);
  const sucia = (Object.keys(era) as (keyof D)[]).some((k) => !igual(k)), cambia = (c: Partial<D>) => { ponMal(['', '']); pon({ ...d, ...c }); };
  const guarda = async (sigue = false): Promise<boolean> => {
    const valor = v.importe.trim() ? leeImporte(v.importe) : null;
    if (v.importe.trim() && valor === null) { ponMal(['importe', 'Escribe el importe así: 1234,50']); return false; }
    if (va) return false;
    ponVa(true);
    // Sin permiso no se manda el importe: el servidor rechazaría el albarán entero.
    const r = await pideD('albaran/guardar', { id, version: a?.version ?? 0, titulo: v.titulo, fecha: v.fecha, proveedor: v.proveedor, numero: v.numero, trabajos: Object.keys(v.trabajos), ...(ve && !igual('importe') && { importe: valor }) });
    ponVa(false);
    if (r.mal) { ponMal(['', r.mal]); return false; }
    if (sigue) { ponHecho(true); return true; }
    di('Albarán guardado'); cierraHoja();
    return true;
  };
  const viejas = usePorNumero(q, ['incidencias']), T = [...new Map([...viejas, ...trabajos(s)].map((t) => [t.id, t])).values()].filter((t) => t.modulo === 'incidencias' && !t.baja && !v.trabajos[t.id]), suyas = Object.entries(v.trabajos), entra = (k: 'titulo' | 'proveedor' | 'numero', t: string, max: number) => <Campo t={t}>{(i) => <input id={i} value={v[k]} maxLength={max} autoComplete="off" onChange={(e) => cambia({ [k]: e.target.value })} />}</Campo>;
  const archivos = a ? adjuntosDe(a) : [];
  return (
    <><Hoja t={a ? a.titulo || 'Sin título' : 'Nuevo albarán'} {...(a && { sub: `Albarán ${codigo(a)}` })} cierra={cierra} sucia={sucia && !solo} {...(mal[1] && !mal[0] && { fijo: <p className="franja-r" role="alert"><Ic n="alerta" />{mal[1]}</p> })}
      {...(!solo && { pie: <>{a ? <button type="button" className="b2" onClick={() => va || ponQuita(true)}><Ic n="borrar" />Dar de baja</button> : <button type="button" className="b2" onClick={cierraHoja}>Cancelar</button>}<button type="button" className="b1" aria-busy={va} onClick={() => void guarda()}>{va ? 'Guardando' : 'Guardar'}</button></> })}>
      <Apt i="albaran" t="Albarán" c="suelto">{solo ? <Datos l={[['Fecha', enCorto(v.fecha)], ['Número', v.numero || 'Sin número'], ['Proveedor', v.proveedor || 'Sin proveedor'], ve && ['Importe sin IVA', im?.importe == null ? 'Sin importe' : eur(im.importe)]]} />
        : <div className="form">{entra('titulo', 'Título', 160)}<div className="par"><Campo t="Fecha">{(k) => <input id={k} type="date" required value={v.fecha} onChange={(e) => e.target.value && cambia({ fecha: e.target.value })} />}</Campo>{entra('numero', 'Número', 40)}</div>{entra('proveedor', 'Proveedor', 120)}
          {ve && <Campo t="Importe sin IVA" mal={mal[0] === 'importe' ? mal[1] : ''}>{(k) => <span className="unid"><input id={k} inputMode="decimal" autoComplete="off" aria-invalid={mal[0] === 'importe'} value={v.importe} onChange={(e) => cambia({ importe: e.target.value })} /><b>€</b></span>}</Campo>}</div>}</Apt>
      <Apt i="clip" t="Archivos" n={archivos.length || ''} c="suelto"><div className="filas">{!archivos.length && <p className="nada-c">{solo ? 'Sin archivos.' : 'La foto del papel o el PDF que manda el proveedor.'}</p>}
        <Adjuntos varios que="Añadir archivos" l={archivos.map(([k, x]) => ({ id: k, archivo: x.archivo, nombre: x.nombre, tipo: x.tipo, pie: `Añadido por ${s.equipo.find((p) => p.uid === x.por)?.nombre ?? 'la oficina'}` }))} dueno={id} de="albaran" {...(!solo && { sube: async (f: File[]) => { if (!a && !(await guarda(true))) return; ponVa(true); await sube(s.ap, id, f); ponVa(false); }, quita: (k: string) => void mandaYa('albaran/adjunto', { id, adjunto: k, quitar: true }, 'Archivo quitado') })} /></div></Apt>
      <Apt i="lista" t="Incidencias" n={suyas.length || ''} c="suelto"><div className="filas arriba-l" onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}>{suyas.map(([k, t]) => <div className="con-x" key={k}><Opt i="alerta" t={t.titulo} s={t.numero || 'Sin número'} haz={() => abre(k)} />{!solo && <button type="button" aria-label={`Quitar ${t.titulo}`} onClick={() => { const { [k]: _, ...r } = v.trabajos; cambia({ trabajos: r }); }}><Ic n="x" /></button>}</div>)}
        {solo ? !suyas.length && <p className="nada-c">Sin incidencias.</p> : <Sugiere t="Añadir incidencia" ayuda="Por su nombre, su número o el del aviso." v={q} pon={ponQ} busca={(x) => T.filter((t) => llano(`${t.numero} ${t.aviso} ${t.titulo} ${t.lugar}`).includes(llano(x.trim())))} texto={(t) => <span className="una"><b>{refDe(t) || 'Sin número'}</b> {t.titulo}</span>} elige={(t) => { cambia({ trabajos: { ...v.trabajos, [t.id]: { numero: refDe(t), titulo: t.titulo } } }); ponQ(''); }} />}</div></Apt>
    </Hoja>
      {quita && a && <Pregunta t={`¿Dar de baja el ${codigo(a)}?`} texto="Dejará de verse en la lista, con sus archivos." b="Dar de baja" haz={async () => { if (await mandaYa('albaran/baja', { id })) { cierraHoja(); di('Albarán dado de baja', 'borrar', { nombre: 'Deshacer', haz: () => void mandaYa('albaran/baja', { ap: s.ap, id, recuperar: true }) }); } }} cierra={() => ponQuita(false)} />}</>
  );
}

/* ---------- Informe en PDF ---------- */
const useAlbaranes = () => { const s = useEstado(); return useLista<Albaran>(`alb-${s.ap}`, `aeropuertos/${s.ap}/albaranes`, where('vivo', '==', true), orderBy('codigo', 'desc')); };
/** Entre dos fechas, una página por albarán con sus archivos. Se abre desde aquí y desde Informes. */
export function InformeAlbaranes({ cierra }: { cierra: () => void }) {
  const s = useEstado(), { d, mal } = useAlbaranes();
  const crea = async (x: Record<string, string>): Promise<MalF> => {
    const l = (d ?? []).filter((a) => a.fecha >= x.desde! && a.fecha <= x.hasta!).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.codigo.localeCompare(b.codigo));
    if (!d) return mal ? 'No se han podido leer los albaranes. Comprueba la conexión' : 'Todavía se están cargando. Vuelve a pulsar en un momento';
    if (x.desde! > x.hasta!) return ['desde', 'La fecha de inicio es posterior a la de fin'];
    if (!l.length) return 'No hay albaranes entre esas fechas';
    try {
      const m = await import('../../../comun/documentos.ts');
      baja(new Blob([await m.pdfAlbaranes(l, `${enCorto(x.desde!)} a ${enCorto(x.hasta!)}`, (a) => Promise.all(adjuntosDe(a).map(async ([, f]) => {
        const u = await direccion(a.id, f.archivo, 'albaran', s.ap), r = u ? await fetch(u) : null;
        if (!r?.ok) throw new Error(`No se ha podido leer ${f.nombre}. Vuelve a intentarlo`);
        return { nombre: f.nombre, tipo: f.tipo, bytes: new Uint8Array(await r.arrayBuffer()) };
      })), new Date().toISOString(), await logoBytes()) as BlobPart], { type: 'application/pdf' }), `Albaranes ${x.desde} a ${x.hasta}.pdf`);
      di('Informe descargado');
      return '';
    } catch (e) { return (e as Error).message; }
  };
  return <Formulario t="Informe de albaranes" i="bajar" texto="Una página por albarán, con sus fotos y documentos." b="Descargar" campos={[{ k: 'desde', t: 'Desde', tipo: 'fecha', v: primerDia(mesDe(s.hoy)) }, { k: 'hasta', t: 'Hasta', tipo: 'fecha', v: s.hoy }]} haz={crea} cierra={cierra} />;
}

/* ---------- La lista ---------- */
const CAMPOS: FiltroF[] = [{ k: 'arch', t: 'Archivo', ops: [['', 'Todos'], ['con', 'Con archivo'], ['sin', 'Sin archivo']] }, { k: 'inc', t: 'Incidencia', ops: [['', 'Todos'], ['con', 'Con incidencia'], ['sin', 'Sin incidencia']] }];
export function Albaranes() {
  const s = useEstado(), { d, mal } = useAlbaranes(), dinero = puedo('importes', s), plan = puedo('planificar', s), im = useLista<{ id: string; importe: number | null }>(dinero ? `albi-${s.ap}` : null, `aeropuertos/${s.ap}/importesAlbaran`).d;
  const [e, ponE] = useRecuerdo<EnLista>('lista-albaranes', LISTA), [ed, ponEd] = useState<Albaran | null>(null), [inf, ponInf] = useState(false), [filtra, ponFiltra] = useState(false), [va, ponVa] = useState(''), en = useRef<HTMLInputElement>(null), para = useRef('');
  if (mal) return <Fallida>Comprueba la conexión. No significa que no haya ninguno.</Fallida>;
  if (!d) return <Hueco c="hue-f alb" altos={[96, 66, 20, 118, 118, 118, 118]} />;
  const mes = mesDe(s.hoy), con = (a: Albaran) => adjuntosDe(a).length > 0, tiene = (a: Albaran, k: string) => (k === 'con' ? con(a) : k === 'sin' ? !con(a) : (mesDe(a.fecha) >= mes) === (k === 'mes')), par: Record<string, string> = { mes: 'antes', antes: 'mes' };
  const q = llano(e.q.trim()), escrito = (a: Albaran) => llano(`${codigo(a)} ${a.codigo} ${a.titulo} ${a.proveedor} ${a.numero} ${Object.values(a.trabajos).map((t) => `${t.numero} ${t.titulo}`).join(' ')}`).includes(q);
  const pasa = (a: Albaran, f: Filtros) => (!f.arch || tiene(a, f.arch)) && (!f.inc || (Object.keys(a.trabajos).length > 0) === (f.inc === 'con')) && e.celdas.every((k) => tiene(a, k)) && escrito(a), V = d.filter((a) => pasa(a, e.f)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo)), limpia = () => ponE(LISTA), n = (k: string) => d.filter((a) => tiene(a, k)).length;
  // «Con archivo» y «Sin archivo» son el mismo filtro en la celda y en la ventana.
  const pon = (k: string) => (k === 'con' || k === 'sin' ? ponE({ ...e, f: { ...e.f, arch: e.f.arch === k ? '' : k } }) : ponE({ ...e, celdas: e.celdas.includes(k) ? [] : [k].filter((x) => x !== par[x]) }));
  const Carta = (a: Albaran) => { const c = con(a), t = a.titulo || 'Sin título', v = im?.find((x) => x.id === a.id)?.importe, pide = !c && plan, nombre = pide ? (va === a.id ? 'Subiendo…' : 'Añadir archivo') : 'Ver albarán'; return <Fact id={a.id} n={codigo(a)} abre={() => ponEd(a)} k={c ? 'verde' : 'ambar'} arriba={<Et c={c ? 'quien' : 'sin'}>{c ? 'CON ARCHIVO' : 'SIN ARCHIVO'}</Et>} t={t} chips={<><Chip i="plan">{enCorto(a.fecha)}</Chip><Chip i="caja">{a.proveedor || 'Sin proveedor'}</Chip></>} eur={v == null ? <span /> : <Eur v={eur(v)} />} b={<button type="button" className="b2" aria-busy={va === a.id} aria-label={`${nombre}: ${t}`} onClick={() => { if (!pide) return ponEd(a); if (va) return; para.current = a.id; en.current?.click(); }}>{nombre}</button>} />; };
  const abierto = ed && (d.find((a) => a.id === ed.id) ?? ed), mesDeAqui = nombreMes(mes).split(' ')[0]!.toLowerCase();
  return (
    <><Total n={d.length} t="Albaranes" m={2} on={(k) => e.f.arch === k || e.celdas.includes(k)} pon={pon} limpia={limpia} grupos={[{ l: [{ k: 'con', t: 'Con archivo', c: 'verde', n: n('con') }, { k: 'sin', t: 'Sin archivo', c: 'ambar', n: n('sin') }, ...(dinero ? [{ k: 'mes', t: `De ${mesDeAqui}`, n: n('mes') }, { k: 'antes', t: 'De antes', n: n('antes') }] : [])] }]} />
      <Busca hay={V.length} v={e.q} pon={(x) => ponE({ ...e, q: x })} que="Buscar albarán…" n={cuantos(CAMPOS, e.f)} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(CAMPOS, e.f, (f) => ponE({ ...e, f }))} todo={limpia} />
      {!d.length ? <Vacio i="albaran" t="No hay albaranes" {...(plan && { b: 'Crear uno', haz: () => crea('albaran') })}>{plan ? 'Crea el primero y añádele la foto o el PDF.' : 'Cuando la oficina cree uno, saldrá aquí.'}</Vacio> : !V.length ? <NoCoincide uno="Ninguno" quita={limpia} />
        : <ListaLarga l={V} paso={30} clave={JSON.stringify(['alb', e, s.ap])} nombre="Albaranes" c="lista por-mes">{(a, i) => <div key={a.id}>{(!i || mesDe(V[i - 1]!.fecha) !== mesDe(a.fecha)) && <h2 className="tit">{nombreMes(mesDe(a.fecha))}</h2>}{Carta(a)}</div>}</ListaLarga>}
      {d.length > 0 && <div className="al-final"><Acceso i="bajar" t="Informe de albaranes" s="En PDF, entre dos fechas" haz={() => ponInf(true)} /></div>}
      <input ref={en} type="file" className="oculto" tabIndex={-1} aria-hidden="true" multiple onChange={async (x) => { const f = [...(x.target.files ?? [])], id = para.current; x.target.value = ''; if (!f.length || va) return; ponVa(id); await sube(s.ap, id, f); ponVa(''); }} />
      {abierto && <EditaAlbaran key={abierto.id} a={abierto} cierra={() => ponEd(null)} />}{inf && <InformeAlbaranes cierra={() => ponInf(false)} />}
      {filtra && <VentanaFiltros campos={CAMPOS} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => d.filter((a) => pasa(a, f)).length} cierra={() => ponFiltra(false)} />}</>
  );
}
