import { orderBy, where } from 'firebase/firestore';
import { useRef, useState } from 'react';
import { adjuntosDe, type Albaran } from '../../../comun/albaranes.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { enCorto, primerDia } from '../../../comun/fechas.ts';
import { refDe } from '../../../comun/certificacion.ts';
import { direccion } from '../../fotos.ts';
import { Ic, Tile } from '../../iconos.tsx';
import { di, nuevoId, puedo, trabajos, useEstado } from '../../nucleo.ts';
import { Apt, Campo, Chip, Formulario, Hoja, HuecoPc, Pil, Pregunta, Sugiere, Vacio, cierraHoja, llano } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { manda, mandaYa, subeArchivo, useDoc, useLista, usePorNumero } from '../../vivo.ts';
import { Adjuntos, baja } from '../ficha/Documento.tsx';
import { enCaja } from '../ficha/Economica.tsx';
import { Barra, Buscador, Cuenta } from '../comun.tsx';
import { logoBytes } from '../../logo.ts';

type D = Pick<Albaran, 'titulo' | 'fecha' | 'proveedor' | 'numero' | 'trabajos'> & { importe: string };
export function EditaAlbaran({ a, cierra }: { a: Albaran | null; cierra: () => void }) {
  const s = useEstado(), [id] = useState(() => a?.id ?? nuevoId()), ve = puedo('importes', s), im = useDoc<{ importe: number | null }>(a && ve ? `aeropuertos/${s.ap}/importesAlbaran/${id}` : null).d;
  const [d, pon] = useState<Partial<D>>({}), [q, ponQ] = useState(''), [mal, ponMal] = useState(''), [va, ponVa] = useState(false), [quita, ponQuita] = useState(false);
  const v: D = { titulo: a?.titulo ?? '', fecha: a?.fecha ?? s.hoy, proveedor: a?.proveedor ?? '', numero: a?.numero ?? '', trabajos: a?.trabajos ?? {}, importe: enCaja(im?.importe), ...d }, cambia = (c: Partial<D>) => { ponMal(''); pon({ ...d, ...c }); };
  const guarda = async (c: Partial<D> = {}, sigue = false): Promise<boolean> => {
    const x = { ...v, ...c }, valor = x.importe.trim() ? leeImporte(x.importe) : null;
    if (x.importe.trim() && valor === null) { ponMal('Escribe el importe así: 1234,50'); return false; }
    if (va) return false;
    ponVa(true);
    const m = await manda('albaran/guardar', { id, version: a?.version ?? 0, titulo: x.titulo, fecha: x.fecha, proveedor: x.proveedor, numero: x.numero, trabajos: Object.keys(x.trabajos), ...(ve && d.importe !== undefined && { importe: valor }) }, sigue ? undefined : 'Albarán guardado');
    ponVa(false);
    if (m) { ponMal(m); return false; }
    pon({});
    if (!sigue) cierraHoja();
    return true;
  };
  const sube = async (f: File[]) => {
    // Un fallo en un archivo no descarta los demás.
    if (!a && !(await guarda({}, true))) return;
    for (const x of f) try { const r = await subeArchivo(id, x); await mandaYa('albaran/adjunto', { id, adjunto: nuevoId(), ...r }); } catch (e) { di((e as Error).message, 'alerta'); }
  };
  const viejas = usePorNumero(q, ['incidencias']), T = [...new Map([...viejas, ...trabajos(s)].map((t) => [t.id, t])).values()].filter((t) => t.modulo === 'incidencias' && !t.baja && !v.trabajos[t.id]), solo = !puedo('planificar', s);
  return (
    <><Hoja t={a ? a.codigo : 'Nuevo albarán'} sub={a?.titulo} cierra={cierra} sucia={Object.keys(d).length > 0} pie={solo ? undefined : <button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button>}>
      <fieldset disabled={solo}><Apt i="albaran" t="Albarán"><Campo t="Título">{(k) => <input id={k} value={v.titulo} maxLength={160} autoComplete="off" onChange={(e) => cambia({ titulo: e.target.value })} />}</Campo>
        <div className="dos"><Campo t="Fecha">{(k) => <input id={k} type="date" required value={v.fecha} onChange={(e) => e.target.value && cambia({ fecha: e.target.value })} />}</Campo><Campo t="Número">{(k) => <input id={k} value={v.numero} maxLength={40} autoComplete="off" onChange={(e) => cambia({ numero: e.target.value })} />}</Campo></div>
        <Campo t="Proveedor">{(k) => <input id={k} value={v.proveedor} maxLength={120} autoComplete="off" onChange={(e) => cambia({ proveedor: e.target.value })} />}</Campo>
        {ve && <Campo t="Importe sin IVA">{(k) => <span className="unid"><input id={k} inputMode="decimal" autoComplete="off" value={v.importe} onChange={(e) => cambia({ importe: e.target.value })} /><b>€</b></span>}</Campo>}
        {mal && <p className="mal" role="alert">{mal}</p>}</Apt></fieldset>
      <Apt i="clip" t="Archivos"><Adjuntos varios que="Añadir archivos" l={a ? adjuntosDe(a).map(([k, x]) => ({ id: k, archivo: x.archivo, nombre: x.nombre, tipo: x.tipo, pie: x.nombre ? `Añadido por ${s.equipo.find((p) => p.uid === x.por)?.nombre ?? 'la oficina'}` : '' })) : []} dueno={id} de="albaran" {...(!solo && { sube, quita: (k: string) => void mandaYa('albaran/adjunto', { id, adjunto: k, quitar: true }, 'Archivo quitado') })} /></Apt>
      <Apt i="lista" t="Incidencias">{Object.keys(v.trabajos).length > 0 && <ul className="gastos">{Object.entries(v.trabajos).map(([k, t]) => <li key={k}><button className="enl" onClick={() => abre(k)}><b>{t.numero}</b><span>{t.titulo}</span></button><button disabled={solo} aria-label={`Quitar ${t.titulo}`} onClick={() => { const { [k]: _, ...r } = v.trabajos; cambia({ trabajos: r }); }}><Ic n="x" /></button></li>)}</ul>}
        {!solo && <Sugiere t="Añadir incidencia por nombre o número" v={q} pon={ponQ} busca={(x) => T.filter((t) => llano(`${t.numero} ${t.aviso} ${t.titulo} ${t.lugar}`).includes(llano(x.trim())))} texto={(t) => <><b>{t.numero}</b> {t.titulo}</>} elige={(t) => { cambia({ trabajos: { ...v.trabajos, [t.id]: { numero: refDe(t), titulo: t.titulo } } }); ponQ(''); }} />}</Apt>
      {a && !solo && <div className="gestion"><button className="b2" onClick={() => ponQuita(true)}><Ic n="borrar" />Dar de baja</button></div>}
    </Hoja>
      {quita && <Pregunta t={`¿Dar de baja ${a!.codigo}?`} texto="Deja de verse en la lista. Se puede recuperar." b="Dar de baja" haz={async () => { if (await mandaYa('albaran/baja', { id })) { di('Albarán dado de baja', 'borrar', { nombre: 'Deshacer', haz: () => void mandaYa('albaran/baja', { id, recuperar: true }) }); cierra(); } }} cierra={() => ponQuita(false)} />}</>
  );
}
export function Albaranes() {
  const s = useEstado(), { d, mal } = useLista<Albaran>(`alb-${s.ap}`, `aeropuertos/${s.ap}/albaranes`, where('vivo', '==', true), orderBy('codigo', 'desc')), ve = puedo('importes', s), im = useLista<{ id: string; importe: number | null }>(ve ? `albi-${s.ap}` : null, `aeropuertos/${s.ap}/importesAlbaran`).d;
  const [q, ponQ] = useState(''), [ed, ponEd] = useState<string | null>(null), [inf, ponInf] = useState(false), haciendo = useRef(false);
  const V = (d ?? []).filter((a) => llano(`${a.codigo} ${a.titulo} ${a.proveedor} ${a.numero} ${Object.values(a.trabajos).map((t) => `${t.numero} ${t.titulo}`).join(' ')}`).includes(llano(q.trim())));
  const informe = async (x: Record<string, string>) => {
    const l = (d ?? []).filter((a) => a.fecha >= x.desde! && a.fecha <= x.hasta!).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.codigo.localeCompare(b.codigo));
    if (x.desde! > x.hasta!) return 'La fecha de inicio es posterior a la de fin';
    if (!l.length) return 'No hay albaranes entre esas fechas';
    if (haciendo.current) return '';
    haciendo.current = true;
    try {
      const m = await import('../../../comun/documentos.ts');
      baja(new Blob([await m.pdfAlbaranes(l, `${enCorto(x.desde!)} a ${enCorto(x.hasta!)}`, (a) => Promise.all(adjuntosDe(a).map(async ([, f]) => {
        const u = await direccion(a.id, f.archivo, 'albaran'), r = u ? await fetch(u) : null;
        if (!r?.ok) throw new Error(`No se ha podido leer ${f.nombre}. Vuelve a intentarlo`);
        return { nombre: f.nombre, tipo: f.tipo, bytes: new Uint8Array(await r.arrayBuffer()) };
      })), new Date().toISOString(), await logoBytes()) as BlobPart], { type: 'application/pdf' }), `Albaranes ${x.desde} a ${x.hasta}.pdf`);
      di('Informe descargado');
      return '';
    } catch (e) { return (e as Error).message; } finally { haciendo.current = false; }
  };
  return (
    <><Barra t="Albaranes"><Buscador v={q} pon={ponQ} que="Buscar por título, proveedor, número o incidencia" /><button className="b2" onClick={() => ponInf(true)}><Ic n="bajar" />Informe</button>{puedo('planificar', s) && <button className="b1" onClick={() => ponEd('')}><Ic n="mas" />Nuevo albarán</button>}</Barra>
      <div className="zona-l">{mal ? <Vacio i="sinred" t="No se han podido cargar">Comprueba la conexión. No significa que no haya ninguno.</Vacio> : !d ? <HuecoPc /> : <div className="gente-v suelta">
        {V.map((a) => { const v = im?.find((x) => x.id === a.id)?.importe; return <button key={a.id} className="caja it b-verde" onClick={() => ponEd(a.id)}><Tile n="albaran" c="p" /><span className="l1"><b className="num">{a.codigo.replace('ALB-', 'A-')}</b><strong>{a.titulo || 'Sin título'}</strong></span><Pil c={adjuntosDe(a).length ? 'verde' : 'ambar'}>{adjuntosDe(a).length ? 'Con archivo' : 'Sin archivo'}</Pil>
          <span className="l2"><Chip i="plan">{enCorto(a.fecha)}</Chip><Chip i="caja">{a.proveedor || 'Sin proveedor'}</Chip></span><span className="l3"><Cuenta i="clip" n={adjuntosDe(a).length} t="archivos" /><Cuenta i="lista" n={Object.keys(a.trabajos).length} t="incidencias" /><time>{v != null ? eur(v) : ''}</time></span></button>; })}
        {!V.length && (d.length ? <p className="nada">Ningún albarán coincide.</p> : <Vacio i="albaran" t="No hay albaranes">Crea el primero y añádele la foto o el PDF.</Vacio>)}</div>}</div>
      {ed !== null && <EditaAlbaran key={ed || 'nuevo'} a={d?.find((a) => a.id === ed) ?? null} cierra={() => ponEd(null)} />}
      {inf && <Formulario t="Informe de albaranes" texto="Una página por albarán, con sus fotos y documentos." b="Descargar" campos={[{ k: 'desde', t: 'Desde', tipo: 'fecha', v: primerDia(s.hoy.slice(0, 7)) }, { k: 'hasta', t: 'Hasta', tipo: 'fecha', v: s.hoy }]} haz={informe} cierra={() => ponInf(false)} />}</>
  );
}
