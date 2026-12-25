import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { diaDe, enCorto, enLargo, mesDe, nombreMes, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { CFG_PARTES, DATO, DOCUMENTO, semanasDe, TEXTO, type CfgPartes, type Contacto, type Documento, type Entrega, type Informe } from '../../../comun/partes.ts';
import { filasRgs01, tablaDe, textoSemana, type MarcaP } from '../../../comun/partesPdf.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { direccion } from '../../fotos.ts';
import { Ic, Tile, type Icono } from '../../iconos.tsx';
import { di, ficha, nuevoId, puedo, useEstado, zonas } from '../../nucleo.ts';
import { Apt, Campo, Hoja, HuecoPc, Meses, Pil, Pregunta, Seg, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { manda, mandaYa, subeArchivo, useDoc, useLista } from '../../vivo.ts';
import { VerDocumento } from '../ficha/Documento.tsx';
import { Barra } from '../comun.tsx';
import { fotosPdf, guardaPdf, marcado } from '../ficha/Pdf.tsx';

const ICONO: Record<Documento, Icono> = { rgs01: 'verde', rgs02: 'regla', rgs03: 'ojo', limpieza: 'limpio', diario: 'plan', informe: 'doc' };
interface Fila { periodo: Dia; t: string; sub: string; n: string; trabajos: Trabajo[]; crea: (m: MarcaP, l: Trabajo[]) => Promise<Uint8Array>; /** Aún no se puede sacar: falta cerrarlo */ abierto?: Trabajo | undefined; vacio?: boolean }
const junta = (l: Fila[]) => l.reduce<Fila[]>((a, f) => { const y = f.abierto ? undefined : a.find((x) => x.periodo === f.periodo && !x.abierto); if (y) Object.assign(y, { trabajos: [...y.trabajos, ...f.trabajos], n: cuantos(y.trabajos.length + 1, 'parte', 'partes') }); else a.push(f); return a; }, []);
const cuantos = (n: number, uno: string, mas: string) => `${n} ${n === 1 ? uno : mas}`;
/** El mes ya está arriba: «Jueves 24» */
const diaT = (d: Dia) => enLargo(d).split(' de ')[0]!;
const con = (t: Trabajo) => t.completado?.nombre ?? '';

/** Todo lo hecho y lo previsto entre dos días, de los dos módulos. */
function useMes(ap: string, mods: string, de: Dia, a: Dia) {
  const [l, pon] = useState<{ k: string; l: Trabajo[] | 'mal' } | null>(null), [vez, otra] = useState(0), k = `${ap}|${mods}|${de}|${a}`;
  useEffect(() => {
    let v = true; const r = collection(db, `aeropuertos/${ap}/trabajos`);
    Promise.all(mods.split(',').flatMap((m) => [getDocs(query(r, where('modulo', '==', m), where('cerrado', '>=', de), where('cerrado', '<=', a))), getDocs(query(r, where('modulo', '==', m), where('previsto', '>=', de), where('previsto', '<=', a)))]))
      .then((d) => v && pon({ k, l: d.every((x) => x.metadata.fromCache) && !navigator.onLine ? 'mal' : [...new Map(d.flatMap((x) => x.docs.map((t) => [t.id, t.data() as Trabajo] as const))).values()].filter((t) => !t.baja) }), () => v && pon({ k, l: 'mal' }));
    return () => { v = false; };
  }, [k, vez]);
  return { l: l?.k === k ? l.l : null, otra: () => otra(vez + 1) };
}
const malas = (t: Trabajo, b: ReturnType<typeof tablaDe>) => b!.filas!.filter((f) => b!.columnas!.some((c) => c.clase === 'elige' && !!c.malo && t.respuestas[`${b!.id}.${f.id}.${c.id}`]?.valor === c.malo)).length;

export function Partes() {
  const s = useEstado(), mods = (ficha(s)?.modulos ?? []).filter((m) => m === 'vegetacion' || m === 'limpieza'), veg = mods.includes('vegetacion'), dos = mods.length === 2, R = `aeropuertos/${s.ap}`;
  const [mes, ponMes] = useState(mesDe(s.hoy)), docs = (Object.keys(DOCUMENTO) as Documento[]).filter((d) => (d === 'limpieza' ? mods.includes('limpieza') : d === 'diario' || d === 'informe' ? dos : veg)), [doc, ponDoc] = useState<Documento>(docs[0] ?? 'rgs01');
  const S = semanasDe(mes), plan = puedo('planificar', s), { l, otra } = useMes(s.ap, mods.join(), S[0]!.lunes, sumaDias(S.at(-1)!.lunes, 6)), cfgD = useDoc<CfgPartes>(veg ? `${R}/config/partes` : null), cfg = { ...CFG_PARTES, ...cfgD.d };
  // Una semana puede tocar dos meses: lo entregado se mira también en el de antes y el de después.
  const ent = useLista<Entrega>(`ent-${s.ap}-${doc}`, `${R}/entregas`, where('documento', '==', doc)), E = (ent.d ?? []).filter((e) => !e.baja).sort((a, b) => b.en.localeCompare(a.en));
  const [ver, ponVer] = useState<{ f: Fila; b: Uint8Array; nombre: string } | null>(null), [viejo, ponViejo] = useState<Entrega | null>(null), [ajusta, ponAjusta] = useState(false), [va, ponVa] = useState(''), inf = useDoc<Informe>(dos ? `${R}/informes/${mes}` : null), Z = zonas(s) ?? [];
  const T = Array.isArray(l) ? l : [], enMes = (d?: string) => !!d && mesDe(d) === mes, u = ultimoDia(mes) < s.hoy ? ultimoDia(mes) : s.hoy;
  const filas = ((): Fila[] => {
    if (doc === 'rgs01') return S.map((q) => { const a = sumaDias(q.lunes, 6), f = filasRgs01(T, cfg, q.lunes, a), h = T.filter((t) => f.some((x) => x.ids.includes(t.zonaId ?? '') && x.dia === t.completado?.dia)); return { periodo: q.lunes, t: `Semana ${q.n}`, sub: `Del ${enCorto(q.lunes).slice(0, 5)} al ${enCorto(a).slice(0, 5)}`, n: cuantos(h.length, 'desbroce', 'desbroces'), trabajos: h, vacio: !f.length, crea: async (m) => (await pdf()).pdfRgs01(T, Z, [{ de: q.lunes, a }], m) }; });
    // Dos partes del mismo día van en el mismo documento.
    if (doc === 'rgs02' || doc === 'rgs03' || doc === 'limpieza') return junta(T.filter((t) => tablaDe(t, doc) && enMes(doc === 'rgs03' ? t.previsto : (t.completado?.dia ?? t.previsto)) && (t.completado || (t.abierto && t.previsto <= u))).sort((a, b) => (b.completado?.dia ?? b.previsto).localeCompare(a.completado?.dia ?? a.previsto)).map((t): Fila => {
      const b = tablaDe(t, doc)!, d = t.completado?.dia ?? t.previsto, n = malas(t, b);
      return { periodo: doc === 'rgs03' ? t.previsto.slice(0, 7) : d, t: doc === 'rgs03' ? nombreMes(mesDe(t.previsto)) : diaT(d), sub: con(t) || 'Sin cerrar', n: t.completado ? (n ? cuantos(n, 'fila mal', 'filas mal') : 'Todo bien') : enCorto(t.previsto), trabajos: [t], abierto: t.completado ? undefined : t, crea: async (m, l) => { const p = await pdf(); return doc === 'rgs02' ? p.pdfRgs02(l, Z, m) : doc === 'rgs03' ? p.pdfRgs03(l, m) : p.pdfLimpieza(l, T.filter((x) => x.labor === 'aviso' && x.modulo === 'limpieza'), fotosPdf, m); } };
    }));
    if (doc === 'diario') return Array.from({ length: Math.max(0, mesDe(u) === mes ? Number(u.slice(8)) : 0) }, (_, i) => sumaDias(u, -i)).map((d) => { const h = T.filter((t) => t.completado?.dia === d); return { periodo: d, t: diaT(d), sub: 'Uso interno, sin firma', n: cuantos(h.length, 'hecho', 'hechos'), trabajos: h, vacio: !h.length, crea: async (m) => (await pdf()).pdfDiario(T.filter((t) => mesDe(t.completado?.dia ?? t.previsto) === mes || (t.hasta ?? '') >= d), Z, d, fotosPdf, m) }; });
    const h = T.filter((t) => enMes(t.completado?.dia));
    return [{ periodo: mes, t: nombreMes(mes), sub: `${S.length} semanas`, n: cuantos(h.length, 'trabajo', 'trabajos'), trabajos: h, vacio: !h.length, crea: async (m) => (await pdf()).pdfInforme(mes, T, Z, inf.d ?? { semanas: {}, consideraciones: '' }, fotosPdf, m) }];
  })();
  // Lo entregado no desaparece de la lista aunque el parte haya cambiado de día o se haya quitado.
  const F = [...filas, ...E.filter((e, i) => e.mes === mes && !filas.some((f) => f.periodo === e.periodo) && E.findIndex((x) => x.periodo === e.periodo) === i).map((e): Fila => ({ periodo: e.periodo, t: e.periodo.length > 7 ? diaT(e.periodo) : nombreMes(e.periodo), sub: `Entregado el ${enCorto(diaDe(e.en))}`, n: 'Ya no hay parte', trabajos: [], vacio: true, crea: async () => new Uint8Array() }))];
  const marca = async (): Promise<MarcaP> => { const b = await marcado(); let ajeno: Uint8Array | undefined; if (cfg.logo) { const x = await direccion('logo-partes', cfg.logo, 'logo'), r = x ? await fetch(x).catch(() => null) : null; if (!r?.ok) throw new Error('No se ha podido leer el logotipo. Comprueba la conexión'); ajeno = new Uint8Array(await r.arrayBuffer()); } return { ...b, cfg, ajeno, giro: s.cfgVeg.mapa.giro }; };
  const nombreDe = (f: Fila) => (doc === 'rgs01' ? `RGS01 semana ${S.find((q) => q.lunes === f.periodo)?.n} ${f.periodo.slice(0, 4)}` : doc === 'informe' ? `Informe mensual ${mes}` : `${DOCUMENTO[doc].nombre} ${f.periodo}`);
  const prepara = async (f: Fila) => {
    if (va) return; if (f.abierto) return abre(f.abierto.id); if (f.vacio) return di('No hay nada que poner en ese documento', 'alerta');
    ponVa(f.periodo);
    try { ponVer({ f, b: await f.crea(await marca(), f.trabajos), nombre: `${nombreDe(f)}.pdf` }); } catch (e) { di((e as Error).message || 'No se ha podido crear. Vuelve a intentarlo', 'alerta'); }
    ponVa('');
  };
  /** Los que ya se pueden sacar, uno detrás de otro en el orden del mes. */
  const juntos = async () => {
    if (va) return;
    const l = F.filter((f) => !f.abierto && !f.vacio).sort((a, b) => a.periodo.localeCompare(b.periodo));
    if (!l.length) return di('No hay ninguno terminado este mes', 'alerta');
    ponVa('todo');
    try { const m = await marca(), { junta: une } = await import('../../../comun/pdf.ts'), bs: Uint8Array[] = []; for (const f of l) bs.push(await f.crea(m, f.trabajos)); guardaPdf(await une(bs), `${DOCUMENTO[doc].nombre} ${mes}`); di(`Descargado: ${cuantos(l.length, 'documento', 'documentos')}${F.some((f) => f.abierto) ? '. Falta lo que está sin cerrar' : ''}`); } catch (e) { di((e as Error).message || 'No se ha podido crear. Vuelve a intentarlo', 'alerta'); }
    ponVa('');
  };
  const guarda = async () => {
    const { f, b, nombre } = ver!, id = nuevoId();
    try {
      const x = await subeArchivo(id, new File([b as BlobPart], nombre, { type: 'application/pdf' }), doc === 'limpieza' ? 'limpieza' : 'vegetacion');
      if (await mandaYa('partes/entregar', { id, documento: doc, periodo: f.periodo, mes: f.periodo.slice(0, 7), titulo: nombre, archivo: x.archivo }, 'Guardado como entregado')) ponVer(null);
    } catch (e) { di((e as Error).message, 'alerta'); }
  };
  const dato = Object.values(cfg.datos).filter((x) => !x).length, listo = !!l && !!ent.d && (!veg || cfgD.d !== undefined) && (!veg || !!s.zonas);
  return (
    <><Barra t="Partes"><button className="b2" disabled={!!va || !listo || l === 'mal'} onClick={() => void juntos()}><Ic n="bajar" />{va === 'todo' ? 'Preparando' : 'Todo el mes'}</button>{veg && plan && <button className="b2" onClick={() => ponAjusta(true)}><Ic n="doc" />Datos del contrato</button>}<Meses mes={mes} pon={ponMes} max={mesDe(s.hoy)} /></Barra>
      <div className="zona-l"><Seg nombre="Documento" c="docs-s" v={doc} pon={ponDoc} ops={docs.map((d) => [d, DOCUMENTO[d].nombre.replace(' de plataforma', '').replace('Resumen del día', 'Diario').replace('Informe mensual', 'Informe')] as const)} />
        {l === 'mal' || ent.mal ? <Vacio i="sinred" t="No se ha podido cargar" b="Volver a intentar" haz={otra}>Los documentos necesitan conexión: con datos a medias saldrían incompletos.</Vacio> : !listo ? <HuecoPc /> : <>
          {plan && veg && dato > 0 && doc !== 'limpieza' && doc !== 'diario' && <div className="nota i c p-ambar ancho-a"><Ic n="alerta" /><span>Faltan {dato} datos del contrato. En el documento saldrán en blanco.</span><button className="b2" onClick={() => ponAjusta(true)}>Rellenar</button></div>}
          <section className="apt"><div className="sec"><Tile n={ICONO[doc]} /><h2>{DOCUMENTO[doc].que}</h2><b>{F.length}</b></div><div className="zonas-l">{F.map((f, i) => {
            const e = E.find((x) => x.periodo === f.periodo), tarde = !!e && (!!f.vacio || (doc === 'informe' && (inf.d?.cambiado?.en ?? '') > e.en) || f.trabajos.some((t) => (t.completado?.en ?? '') > e.en)), [c, x] = f.abierto ? ['ambar', 'Sin cerrar'] : e ? (tarde ? ['ambar', 'Cambió después'] : ['verde', 'Entregado']) : f.vacio ? ['gris', 'Sin datos'] : ['azul', doc === 'diario' ? 'Listo' : 'Por entregar'];
            return <div className={`caja parte-f b-${c}`} key={`${f.periodo}-${i}`}><Tile n={ICONO[doc]} c="p" /><strong>{f.t}</strong><span>{f.sub}</span><span>{f.n}</span><Pil c={c!}>{x}</Pil>
              {e ? <button className="b2" onClick={() => ponViejo(e)} aria-label={`Ver el entregado, ${f.t}`}>Ver copia</button> : <i />}<button className="b1" disabled={!!va || (!!f.vacio && !f.abierto)} onClick={() => void prepara(f)} aria-label={`${f.abierto ? 'Abrir' : 'Ver'} ${f.t}`}>{va === f.periodo ? 'Preparando' : f.abierto ? 'Abrir' : 'Ver'}</button></div>;
          })}{!F.length && <p className="nada">{doc === 'rgs03' ? 'No hay comprobación prevista este mes.' : 'No hay ninguno este mes.'}</p>}</div></section>
          {doc === 'informe' && inf.d !== undefined && <TextosInforme key={`${mes}-${inf.d?.version ?? 0}`} mes={mes} inf={inf.d} T={T} />}</>}</div>
      {ver && <VerDocumento a={{ archivo: '', nombre: ver.nombre, tipo: 'application/pdf' }} ya={ver.b} cierra={() => ponVer(null)} otra={doc === 'diario' || !plan ? undefined : { b: 'Marcar entregado', haz: guarda }} />}
      {viejo && <VerDocumento a={{ archivo: viejo.archivo, nombre: `${viejo.titulo}. Lo guardó ${viejo.nombre} el ${enCorto(diaDe(viejo.en))}`, tipo: 'application/pdf' }} dueno={viejo.id} cierra={() => ponViejo(null)} quita={!plan ? undefined : () => void mandaYa('partes/quitar', { id: viejo.id }, 'Quitado de los entregados')} />}
      {ajusta && cfgD.d !== undefined && <Contrato cfg={cfg} cierra={() => ponAjusta(false)} />}
    </>
  );
}
const pdf = () => import('../../../comun/partesPdf.ts');

/** Lo que se escribe a mano. Si una semana se deja vacía, sale el texto de debajo, hecho con los trabajos. */
function TextosInforme({ mes, inf, T }: { mes: string; inf: Informe | null; T: Trabajo[] }) {
  const S = semanasDe(mes), [w, ponW] = useState<Record<string, string>>(inf?.semanas ?? {}), [c, ponC] = useState(inf?.consideraciones ?? ''), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), igual = JSON.stringify(Object.entries(w).filter(([, x]) => x.trim()).sort()) === JSON.stringify(Object.entries(inf?.semanas ?? {}).sort()) && c.trim() === (inf?.consideraciones ?? ''), M = T.filter((t) => t.completado && mesDe(t.completado.dia) === mes);
  const guarda = async () => { ponVa(true); ponMal(await manda('partes/informe', { mes, version: inf?.version ?? 0, semanas: Object.fromEntries(Object.entries(w).map(([k, x]) => [k, x.trim()] as const).filter(([, x]) => x)), consideraciones: c.trim() }, 'Textos guardados')); ponVa(false); };
  return (
    <Apt i="nota" t="Textos del informe">
      {S.map((q) => <Campo key={q.lunes} t={`Semana ${q.n}, del ${enCorto(q.de)} al ${enCorto(q.a)}`} ayuda={w[q.lunes]?.trim() ? undefined : 'Vacío: sale el texto en gris'}>{(id) => <textarea id={id} rows={3} maxLength={3000} value={w[q.lunes] ?? ''} placeholder={textoSemana(M, q.de, q.a)} onFocus={() => { if (!w[q.lunes]) ponW({ ...w, [q.lunes]: textoSemana(M, q.de, q.a) }); }} onBlur={() => { if (w[q.lunes] === textoSemana(M, q.de, q.a)) ponW({ ...w, [q.lunes]: '' }); }} onChange={(e) => ponW({ ...w, [q.lunes]: e.target.value })} />}</Campo>)}
      <Campo t="Consideraciones" ayuda="El cableado del mes se añade solo, con sus fotos">{(id) => <textarea id={id} rows={4} maxLength={6000} value={c} onChange={(e) => ponC(e.target.value)} />}</Campo>
      {mal && <p className="mal" role="alert">{mal}</p>}{puedo('planificar') && <button className="b1" disabled={va || igual} onClick={() => void guarda()}><Ic n="ok" />{igual ? 'Guardado' : 'Guardar textos'}</button>}
    </Apt>
  );
}
function Contrato({ cfg, cierra }: { cfg: CfgPartes; cierra: () => void }) {
  const [d, pon] = useState(cfg.datos), [t, ponT] = useState(cfg.textos), [l, ponL] = useState<Contacto[]>(cfg.contactos), [logo, ponLogo] = useState(cfg.logo), [version] = useState(cfg.version), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), [sal, ponSal] = useState(false), en = useRef<HTMLInputElement>(null), [toca, ponToca] = useState(false);
  const guarda = async () => { ponVa(true); const m = await manda('partes/datos', { version, datos: { datos: d, textos: t, contactos: l.filter((c) => c.nombre.trim()), ...(logo && { logo }) } }, 'Datos guardados'); ponVa(false); if (m) ponMal(m); else cierra(); };
  const cambia = (i: number, c: Partial<Contacto>) => { ponToca(true); ponL(l.map((x, k) => (k === i ? { ...x, ...c } : x))); };
  return (
    <><Hoja t="Datos del contrato" sub="Salen en los registros y en el informe" cierra={() => (toca ? ponSal(true) : cierra())} pie={<button className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button>}>
      {mal && <p className="nota i c p-rojo alto" role="alert"><Ic n="alerta" />{mal}</p>}
      <Apt i="doc" t="Contrato">{(Object.keys(DATO) as (keyof typeof DATO)[]).map((k) => <Campo key={k} t={DATO[k]}>{(id) => <input id={id} value={d[k]} maxLength={k === 'titulo' ? 300 : 160} autoComplete="off" onChange={(e) => { ponToca(true); pon({ ...d, [k]: e.target.value }); }} />}</Campo>)}</Apt>
      <Apt i="imagen" t="Logotipo del cliente"><p className="nada">{logo ? 'Cargado. Sale arriba a la izquierda.' : 'Sin cargar. Sale el nombre del aeropuerto.'}</p><input ref={en} type="file" className="oculto" tabIndex={-1} aria-hidden="true" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; ponVa(true); try { ponLogo((await subeArchivo('logo-partes', f, 'vegetacion', 900)).archivo); ponToca(true); } catch (x) { ponMal((x as Error).message); } ponVa(false); }} /><button className="b2" disabled={va} onClick={() => en.current?.click()}><Ic n="imagen" />{logo ? 'Cambiar' : 'Cargar'}</button></Apt>
      <Apt i="persona" t="Contactos">{l.map((c, i) => <div className="contacto" key={i}>{([['nombre', 'Nombre'], ['cargo', 'Cargo'], ['telefono', 'Teléfono'], ['correo', 'Correo']] as const).map(([k, n]) => <Campo key={k} t={n}>{(id) => <input id={id} value={c[k]} maxLength={120} autoComplete="off" onChange={(e) => cambia(i, { [k]: e.target.value })} />}</Campo>)}<button className="b2" onClick={() => { ponToca(true); ponL(l.filter((_, k) => k !== i)); }}><Ic n="borrar" />Quitar contacto</button></div>)}
        {l.length < 12 && <button className="b2" onClick={() => ponL([...l, { nombre: '', cargo: '', telefono: '', correo: '' }])}><Ic n="mas" />Añadir contacto</button>}</Apt>
      <Apt i="nota" t="Textos fijos">{(Object.keys(TEXTO) as (keyof typeof TEXTO)[]).map((k) => <Campo key={k} t={TEXTO[k]}>{(id) => <textarea id={id} rows={k === 'actuacion' ? 2 : 4} maxLength={6000} value={t[k]} onChange={(e) => { ponToca(true); ponT({ ...t, [k]: e.target.value }); }} />}</Campo>)}</Apt>
    </Hoja>{sal && <Pregunta t="¿Salir sin guardar?" texto="Lo que has escrito se perderá." b="Salir" haz={cierra} cierra={() => ponSal(false)} />}</>
  );
}
