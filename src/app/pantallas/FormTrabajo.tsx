import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import type { Tipo } from '../../comun/fichas.ts';
import { enCorto } from '../../comun/fechas.ts';
import { ubicacion } from '../../comun/series.ts';
import { db } from '../firebase.ts';
import { useLista } from '../vivo.ts';
import { creaSerie, reglaRep, Repite, Tecnicos, type Rep } from './Series.tsx';
import { leeSitio, ponSitio } from '../../comun/geo.ts';
import { AVISOS, LABOR, PELIGROS, type Labor } from '../../comun/vegetacion.ts';
import { aperturaDe, EDITABLES, enTexto, valorDe, NOMBRE_CAMPO, PEDIDO, type Editable } from '../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../comun/permisos.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { guardaFoto } from '../fotos.ts';
import { Ic, type Icono } from '../iconos.tsx';
import { Mapa, useSitio } from '../Mapa.tsx';
import { di, ficha, nuevoId, opera, puedo, useEstado, zonas } from '../nucleo.ts';
import { Apt, Campo, cierraHoja, Hoja, Pregunta, Seg, tecnicosDe } from '../piezas.tsx';
import { Camara, type FotoHecha } from './Camara.tsx';

export const CATEGORIAS = ['Albañilería', 'Carpintería', 'Cerrajería', 'Climatización', 'Electricidad', 'Fontanería', 'Limpieza', 'Pintura', 'Saneamiento', 'Otros'];
/** Crear o editar. El técnico ve solo lo justo para avisar de algo. */
export type Clase = Exclude<Labor, 'desbroce' | 'corte' | 'altura'> | 'tipo';
const CLASES_V: Record<Clase, [Icono, string]> = { aviso: ['campana', 'Aviso'], peligro: ['alerta', 'Peligro'], actuacion: ['verde', 'Actuación'], extra: ['sello', 'Extraordinaria'], tipo: ['doc', 'Con ficha'] };
/** Tocar el plano para decir dónde está algo. */
export function PonPunto({ v, pon, cierra }: { v: string; pon: (v: string) => void; cierra: () => void }) {
  const s = useEstado(), [p, ponP] = useState(v ? leeSitio(v) : null), [mira, ponMira] = useState(false), yo = useSitio(mira), caja = useRef<HTMLDivElement>(null);
  useEffect(() => { caja.current?.focus(); }, []);
  useEffect(() => { if (yo.mal) { di(yo.mal, 'alerta'); ponMira(false); } }, [yo.mal]);
  const m = p && 0.0012;
  return (
    <div className="plena" role="dialog" aria-modal="true" aria-label="Marcar el sitio en el plano" tabIndex={-1} ref={caja} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cierra(); } }}>
      <header><div><h1>Marcar el sitio</h1><p>{p ? 'Toca otra vez para corregirlo' : 'Toca dónde está'}</p></div><button className="red" aria-label="Cerrar" onClick={cierra}><Ic n="x" /></button></header>
      <Mapa zonas={zonas(s) ?? []} toca={(_, q) => ponP(q)} yo={yo.v} encuadra={yo.v ? { k: 'yo', puntos: [yo.v.sitio.lat - 0.0015, yo.v.sitio.lng - 0.0015, yo.v.sitio.lat + 0.0015, yo.v.sitio.lng + 0.0015] } : m && v ? { k: 'punto', puntos: [p.lat - m, p.lng - m, p.lat + m, p.lng + m] } : null} pines={p ? [{ id: 'p', sitio: p, i: 'lugar', c: '#fff', t: 'Sitio marcado' }] : []} />
      <footer><div className="dos"><button className="b2" aria-pressed={mira} onClick={() => ponMira(!mira)}><Ic n="mira" />Dónde estoy</button><button className="b1" disabled={!p} onClick={() => { pon(ponSitio(p!)); cierra(); }}><Ic n="ok" />Poner aquí</button></div></footer>
    </div>
  );
}
export function FormTrabajo({ t, dia, con, mod: de, clase: deClase, cierra }: { t?: Trabajo; dia?: string; con?: Partial<Editable>; /** Desde qué apartado se crea */ mod?: Modulo; clase?: Clase; cierra: () => void }) {
  const s = useEstado(), plan = puedo('planificar', s), suyos = ficha(s)?.modulos ?? [], mods = plan && !con ? suyos : suyos.filter((m) => m === 'incidencias' || m === 'vegetacion' || (m === 'limpieza' && !suyos.includes('vegetacion')));
  const [mod, ponMod] = useState<Modulo>(t?.modulo ?? (de && mods.includes(de) ? de : dia && mods.includes('preventivos') ? 'preventivos' : mods[0]) ?? 'incidencias'), [mal, ponMal] = useState(''), [cam, ponCam] = useState(false), [fotos, ponFotos] = useState<{ f: FotoHecha; url: string }[]>([]);
  const [d, ponD] = useState<Editable>(() => ({ titulo: '', descripcion: '', lugar: '', zona: '', categoria: '', previsto: dia ?? s.hoy, hora: '', tecnicos: {}, aviso: '', maximo: false, menor: false, pedido: '', hasta: '', punto: '', correctiva: false, apertura: '', ...con, ...(t && Object.fromEntries(EDITABLES.map((k) => [k, valorDe(t, k)]))) }));
  const [clase, ponClase] = useState<Clase>(deClase ?? (plan && !con && dia ? 'tipo' : 'aviso')), [marca, ponMarca] = useState(false);
  const ibz = mod === 'vegetacion' || mod === 'limpieza', labor: Labor | undefined = t ? t.labor : ibz && clase !== 'tipo' ? clase : undefined, clases = ((mod === 'limpieza' ? ['aviso'] : ['aviso', 'peligro', 'actuacion', ...(plan ? ['extra'] : [])]) as Clase[]).concat(plan ? ['tipo'] : []), cats: readonly string[] = labor === 'peligro' ? PELIGROS : labor === 'aviso' ? AVISOS.filter((k) => suyos.includes(k === 'Limpieza' ? 'limpieza' : 'vegetacion')) : [], cat = cats.includes(d.categoria) ? d.categoria : cats.length === 1 || (labor === 'aviso' && mod === 'limpieza') ? (cats.at(-1) ?? '') : '';
  const [antes, ponAntes] = useState(d), [va, ponVa] = useState(false);
  // Un tipo pone la ficha, el lugar y el nombre; aquí solo se escribe lo que cambie.
  const conTipo = !t && plan && mod !== 'incidencias' && (!ibz || clase === 'tipo'), tipos = (useLista<Tipo>(conTipo ? `${s.ap}-${mod}` : null, `aeropuertos/${s.ap}/tipos`, where('modulo', '==', mod)).d ?? []).filter((x) => x.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [idTipo, ponIdTipo] = useState(''), [rep, ponRep] = useState<Rep>({ f: '', semana: false }), [ya, ponYa] = useState(''), tipo = conTipo ? tipos.find((x) => x.id === idTipo) : undefined, lugarT = tipo ? (tipo.ciclo ? ubicacion(tipo.ciclo, d.previsto) : tipo.lugar) : '', serie = !!tipo && !!rep.f;
  // Si alguien cambia el trabajo mientras se edita: lo que no he tocado se pone al día solo; en lo que sí, elijo yo.
  const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const ajenos = t ? EDITABLES.filter((k) => !igual(valorDe(t, k), antes[k])) : [], choques = ajenos.filter((k) => !igual(d[k], antes[k]) && !igual(d[k], valorDe(t!, k)));
  const deT = (l: readonly (keyof Editable)[]) => Object.fromEntries(l.map((k) => [k, valorDe(t!, k)]));
  useEffect(() => {
    const l = ajenos.filter((k) => !choques.includes(k));
    if (l.length) { ponD((x) => ({ ...x, ...deT(l) })); ponAntes((x) => ({ ...x, ...deT(l) })); }
  }, [t?.version]);
  const decide = (mio: boolean) => { if (!mio) ponD((x) => ({ ...x, ...deT(choques) })); ponAntes((x) => ({ ...x, ...deT(choques) })); };
  const pon = (c: Partial<Editable>) => { ponMal(''); ponD({ ...d, ...c }); };
  const guarda = async (aposta = false) => {
    if (cats.length && !cat) return ponMal(labor === 'peligro' ? 'Elige qué peligro es' : 'Elige de qué es el aviso');
    if (!d.titulo.trim() && !tipo && labor !== 'peligro') { document.querySelector<HTMLElement>('.ficha [data-titulo]')?.focus(); return ponMal('Escribe qué pasa o qué hay que hacer'); }
    if (va) return;
    if (choques.length) return document.querySelector('.ficha .choque')?.scrollIntoView({ block: 'center' });
    ponVa(true);
    if (t) {
      const cambios = Object.fromEntries(EDITABLES.filter((k) => JSON.stringify(d[k]) !== JSON.stringify(antes[k])).map((k) => [k, d[k]]));
      if (Object.keys(cambios).length && !(await opera('editar', t.id, { cambios, antes: Object.fromEntries(Object.keys(cambios).map((k) => [k, antes[k as keyof Editable]])) }))) return ponVa(false);
      return cierra();
    }
    if (serie) {
      const m = await creaSerie({ tipo: tipo.id, titulo: d.titulo, lugar: d.lugar, hora: d.hora, tecnicos: d.tecnicos, regla: reglaRep(rep, d.previsto)!, desde: d.previsto });
      if (m) { ponVa(false); return ponMal(m); }
      return cierraHoja();
    }
    if (tipo && !aposta) {
      const l = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', mod), where('tipo', '==', tipo.id), where('previsto', '==', d.previsto))).catch(() => null), x = l?.docs.map((y) => y.data() as Trabajo).find((y) => !y.baja);
      if (x) { ponVa(false); return ponYa(`${x.numero}, ${tecnicosDe(x) || 'sin asignar'}`); }
    }
    const id = nuevoId();
    if (!(await opera('crear', id, { ...d, modulo: labor === 'aviso' ? (cat === 'Limpieza' ? 'limpieza' : 'vegetacion') : mod, ...(labor && { labor, categoria: cat || LABOR[labor].nombre, titulo: d.titulo.trim() || cat }), ...(tipo && { titulo: d.titulo.trim() || tipo.nombre, lugar: d.lugar.trim() || lugarT, descripcion: d.descripcion.trim() || tipo.descripcion, categoria: tipo.nombre, tipo: tipo.id, tipoVersion: tipo.version, aposta, ficha: { bloques: tipo.bloques, importante: tipo.importante, herramienta: tipo.herramienta, color: tipo.color, fotoOpcional: tipo.fotoOpcional } }) }))) return ponVa(false);
    for (const x of fotos) await guardaFoto(id, x.f);
    di(s.enLinea ? (labor === 'aviso' || labor === 'peligro' ? 'Avisado' : 'Trabajo creado') : 'Guardado en el móvil. Se enviará solo', s.enLinea ? 'ok' : 'nube');
    cierraHoja();
  };
  const hazFoto = <div className="dos fotos">{fotos.map((x, i) => <button type="button" className="foto" key={x.url} aria-label={`Quitar la foto ${i + 1}`} onClick={() => ponFotos(fotos.filter((y) => y !== x))}><img src={x.url} alt={`Foto ${i + 1}`} /><Ic n="x" /></button>)}{fotos.length < 10 && <button type="button" className="mete" onClick={() => ponCam(true)}><Ic n={fotos.length ? 'mas' : 'foto'} />{fotos.length ? 'Otra' : 'Añadir foto'}</button>}</div>;
  return (
    <><Hoja t={t ? 'Editar trabajo' : plan ? 'Nuevo trabajo' : 'Avisar de algo'} sub={t ? (t.serie ? `${t.numero}. Solo cambia este día` : t.numero) : undefined} cierra={cierra} sucia={fotos.length > 0 || EDITABLES.some((k) => !igual(d[k], antes[k]))} pie={<button className="b1" onClick={() => void guarda()} disabled={va}><Ic n="ok" />{t ? 'Guardar cambios' : serie ? 'Crear la serie' : plan ? 'Crear trabajo' : 'Enviar aviso'}</button>}>
      {!t && mods.length > 1 && <Seg nombre="Módulo" v={mod} pon={(m) => { ponMod(m); ponIdTipo(''); if (m === 'limpieza' && clase !== 'tipo') ponClase('aviso'); pon({ tecnicos: {}, categoria: '' }); }} ops={mods.map((m) => [m, MODULO[m].uno] as const)} />}
      {choques.length > 0 && <Apt i="personas" t="Cambiado mientras editabas"><p className="que" role="alert">{t!.cambiado.nombre} acaba de cambiar lo mismo que tú. Elige qué se queda.</p>
        <dl className="choque">{choques.map((k) => <div key={k}><dt>{NOMBRE_CAMPO[k]}, lo suyo</dt><dd>{enTexto(k, t![k]) || 'Vacío'}</dd><dt>{NOMBRE_CAMPO[k]}, lo tuyo</dt><dd>{enTexto(k, d[k]) || 'Vacío'}</dd></div>)}</dl>
        <div className="dos"><button className="b2" onClick={() => decide(false)}>Dejar lo suyo</button><button className="b1" onClick={() => decide(true)}>Poner lo mío</button></div></Apt>}
      {!t && ibz && !con && <Apt i="lista" t="Qué es"><div className={`elige ${clases.length === 3 ? 'tres' : 'ult'}`}>{clases.map((k) => <button type="button" key={k} aria-pressed={clase === k} onClick={() => { ponClase(k); pon({ categoria: '' }); }}>{clases.length !== 3 && <Ic n={CLASES_V[k][0]} />}{CLASES_V[k][1]}</button>)}</div></Apt>}
      {t?.zonaId ? null : <Apt i="doc" t={labor === 'peligro' ? 'Peligro' : 'Qué'}>
        {cats.length > 1 && <div className="campo"><span className="rot">{labor === 'peligro' ? 'Qué peligro' : 'De qué'}</span><div className="elige ult" role="group" aria-label={labor === 'peligro' ? 'Qué peligro' : 'De qué es el aviso'}>{cats.map((k) => <button type="button" key={k} aria-pressed={cat === k} onClick={() => pon({ categoria: k })}>{k}</button>)}</div></div>}
        {conTipo && <Campo t="Tipo">{(id) => <select id={id} value={idTipo} onChange={(e) => { ponMal(''); ponIdTipo(e.target.value); if (!e.target.value) ponRep({ ...rep, f: '' }); }}><option value="">Sin tipo: solo título y foto</option>{tipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</Campo>}
        <Campo t={labor === 'peligro' ? 'Qué has visto, si quieres' : labor === 'aviso' || !plan ? 'Qué pasa' : 'Trabajo'}>{(id) => <input id={id} placeholder={tipo?.nombre ?? (labor === 'peligro' ? cat : undefined)} data-titulo value={d.titulo} maxLength={160} aria-invalid={!!mal} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} />}</Campo>
        {mal && <p className="mal" role="alert">{mal}</p>}
        {plan && mod === 'incidencias' && <Campo t="Nº de aviso">{(id) => <input id={id} value={d.aviso} maxLength={20} inputMode="numeric" autoComplete="off" onChange={(e) => pon({ aviso: e.target.value })} />}</Campo>}
        {!serie && <Campo t={plan && labor !== 'aviso' && labor !== 'peligro' ? 'Qué hacer' : 'Más detalle'}>{(id) => <textarea id={id} placeholder={tipo?.descripcion} value={d.descripcion} maxLength={4000} onChange={(e) => pon({ descripcion: e.target.value })} />}</Campo>}
        {plan && mod === 'incidencias' && <Campo t="Abierta el" ayuda={d.apertura ? undefined : t ? `Vacío: ${enCorto(aperturaDe(t))}, el día en que se apuntó` : 'Vacío: hoy'}>{(id) => <input id={id} type="date" max={s.hoy} value={d.apertura} onChange={(e) => pon({ apertura: e.target.value })} />}</Campo>}
        {plan && mod === 'incidencias' && <Campo t="Categoría">{(id) => <select id={id} value={d.categoria} onChange={(e) => pon({ categoria: e.target.value })}><option value="">Sin categoría</option>{[...new Set([...CATEGORIAS, ...(d.categoria ? [d.categoria] : [])])].map((c) => <option key={c}>{c}</option>)}</select>}</Campo>}
      </Apt>}
      {t?.zonaId && mal && <p className="mal" role="alert">{mal}</p>}
      {plan && mod === 'incidencias' && <Apt i="caja" t="Tipo y material">
        <div className="elige">{([['maximo', 'MÁXIMO'], ['menor', 'Obra menor']] as const).map(([k, n]) => <button type="button" key={k} aria-pressed={d[k]} onClick={() => pon({ [k]: !d[k] })}><Ic n={d[k] ? 'ok' : k === 'menor' ? 'obra' : 'alerta'} />{n}</button>)}</div>
        <div className="campo"><span className="rot">Pedido de material</span><Seg nombre="Pedido de material" v={d.pedido} pon={(pedido) => pon({ pedido })} ops={Object.entries(PEDIDO) as [Editable['pedido'], string][]} /></div>
      </Apt>}
      {!t?.zonaId && <Apt i="lugar" t="Dónde">
        <Campo t="Lugar">{(id) => <input id={id} placeholder={lugarT} disabled={serie && !!tipo.ciclo} value={d.lugar} maxLength={160} autoComplete="off" onChange={(e) => pon({ lugar: e.target.value })} />}</Campo>
        {plan && !serie && <Campo t="Zona">{(id) => <input id={id} value={d.zona} maxLength={120} autoComplete="off" onChange={(e) => pon({ zona: e.target.value })} />}</Campo>}
        {ibz && !serie && suyos.includes('vegetacion') && <button type="button" className="b2" onClick={() => ponMarca(true)}><Ic n={d.punto ? 'ok' : 'mapa'} />{d.punto ? 'Marcado. Cambiar el sitio' : 'Marcar en el plano'}</button>}
      </Apt>}
      {labor && labor !== 'altura' && <Apt i="ok" t="Clase de actuación"><Seg nombre="Clase de actuación" v={d.correctiva ? 'c' : 'p'} pon={(k) => pon({ correctiva: k === 'c' })} ops={[['p', 'Preventiva'], ['c', 'Correctiva']]} /></Apt>}
      {plan && <Apt i="plan" t="Cuándo y quién">
        <div className="dos"><Campo t={serie ? 'Primer día' : 'Previsto'}>{(id) => <input id={id} type="date" required value={d.previsto} onChange={(e) => e.target.value && pon({ previsto: e.target.value })} />}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>
        {ibz && !serie && <Campo t="Último día, si dura varios">{(id) => <input id={id} type="date" min={d.previsto} value={d.hasta} onChange={(e) => pon({ hasta: e.target.value })} />}</Campo>}
        {conTipo && (tipo ? <Repite v={rep} desde={d.previsto} una pon={ponRep} /> : <p className="nadie">Para que se repita, elige antes un tipo.</p>)}
        <Tecnicos mod={labor === 'aviso' && cat === 'Limpieza' ? 'limpieza' : mod} v={d.tecnicos} pon={(tecnicos) => pon({ tecnicos })} />
      </Apt>}
      {!t && !conTipo && <Apt i="foto" t="Fotos">{hazFoto}</Apt>}
    </Hoja>
      {ya && <Pregunta t="Ya hay uno ese día" texto={`${tipo?.nombre}: ${ya}. ¿Crear otro de todas formas?`} b="Crear otro" haz={() => void guarda(true)} cierra={() => ponYa('')} />}
      {marca && <PonPunto v={d.punto ?? ''} pon={(punto) => pon({ punto })} cierra={() => ponMarca(false)} />}
      {cam && <Camara t="Foto del trabajo" cierra={() => ponCam(false)} hecha={(f) => { ponFotos((l) => [...l, { f, url: URL.createObjectURL(new Blob([f.bytes], { type: 'image/jpeg' })) }].slice(0, 10)); ponCam(false); }} />}</>
  );
}
