// Crear o editar una actuación. El técnico ve solo lo justo para avisar de algo.
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import type { Tipo } from '../../../comun/fichas.ts';
import { enCorto, hoy } from '../../../comun/fechas.ts';
import { aperturaDe, autorDe, EDITABLES, enTexto, nombresDe, NOMBRE_CAMPO, PEDIDO, valorDe, type Editable } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import { fijoDe } from '../../../comun/plan.ts';
import { ubicacion } from '../../../comun/series.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { AVISOS, LABOR, PELIGROS, type Labor } from '../../../comun/vegetacion.ts';
import { db } from '../../firebase.ts';
import { guardaFoto } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { callaToast, conRed, di, diSiNo, ficha, haSalido, lee, nuevoId, opera, puedo, trabajos, useEstado } from '../../nucleo.ts';
import { Apt, Campo, capaCierra, Casilla, cierraHoja, Hoja, llano, Pregunta, Seg, Sugiere, tecnicosDe } from '../../piezas.tsx';
import { useLista } from '../../vivo.ts';
import { estrena } from '../dinero/estrena.ts';
import { creaSerie, reglaRep, Repite, Tecnicos, type Rep } from '../mantenimientos/Repetir.tsx';
import { claveFoto, guardaMedia, leeBorrador, leeMedia, ponBorrador, sueltaMedias } from './borrador.ts';
import { Camara, type FotoHecha } from './Camara.tsx';
import { Mete } from './Fotos.tsx';
import { PonPunto } from './PonPunto.tsx';
import { Grande } from './Visor.tsx';

export const CATEGORIAS = ['Albañilería', 'Carpintería', 'Cerrajería', 'Climatización', 'Electricidad', 'Fontanería', 'Limpieza', 'Pintura', 'Saneamiento', 'Otros'];
export type Clase = Exclude<Labor, 'desbroce' | 'corte' | 'altura'> | 'tipo';
/** Nombre, cómo se titula lo nuevo y qué dice su botón. */
const CLASES_V: Record<Clase, [string, string]> = { aviso: ['Aviso', 'Nuevo aviso'], peligro: ['Peligro', 'Nuevo peligro'], actuacion: ['Actuación', 'Nueva actuación'], extra: ['Extraordinaria', 'Nueva extraordinaria'], tipo: ['Con ficha', 'Nuevo mantenimiento'] };
interface Hecha { id: string; f: FotoHecha; url: string }
/** Lo que se guarda de un formulario a medias. De las fotos, su clave y su tamaño: la imagen va aparte. */
interface Medias { d: Editable; mod: Modulo; clase: Clase; idTipo: string; rep: Rep; mas: boolean; alDia: boolean; fotos: { id: string; ancho: number; alto: number }[] }
/** Lo que cabe en el título, y desde cuántas letras se dice cuántas van. */
const TOPE = 160, CERCA = 130;
/** Lo que no cabe en el título sigue en el detalle, cortado por una palabra entera: de lo escrito, pegado o dictado no se pierde nada. */
function reparte(d: Editable, detalle: string): Editable {
  const x = d.titulo.trim();
  if (x.length <= TOPE) return d;
  const k = x.slice(0, TOPE).lastIndexOf(' '), n = k > TOPE / 2 ? k : TOPE - 1;
  return { ...d, titulo: `${x.slice(0, n).trimEnd()}…`, descripcion: [`…${x.slice(n).trim()}`, detalle.trim()].filter(Boolean).join('\n\n') };
}
const QUITADA = 'Foto quitada', enlace = (b: ArrayBuffer) => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
type Fallo = Partial<Record<'cat' | 'tipo' | 'titulo' | 'todo', string>>;

export function FormTrabajo({ t, dia, con, mod: de, clase: deClase, obra = false, avisa = false, serie: deSerie = false, hecho, cierra }: { t?: Trabajo; dia?: string; con?: Partial<Editable>; /** Desde qué apartado se crea */ mod?: Modulo; clase?: Clase; /** Para presupuestar: obra menor ya puesta */ obra?: boolean; /** El aviso corto del técnico */ avisa?: boolean; /** Para que se repita: con ficha y cada cuánto, desde el principio */ serie?: boolean; /** Ya creada: para abrirla */ hecho?: (id: string) => void; cierra: () => void }) {
  const s = useEstado(), plan = puedo('planificar', s) && !avisa, suyos = ficha(s)?.modulos ?? [], mods = plan && !con ? suyos : suyos.filter((m) => m === 'incidencias' || m === 'vegetacion' || (m === 'limpieza' && !suyos.includes('vegetacion')));
  // A medias, uno por persona, aeropuerto y sitio desde donde se abre. Editar o venir con algo puesto no deja borrador.
  const [clave] = useState(() => (t || con ? '' : `nuevo|${s.ap}|${[avisa && 'avisa', deSerie && 'serie', obra && 'obra', de, deClase, dia].filter(Boolean).join()}`)), [previo] = useState(() => (clave ? leeBorrador<Medias | null>(clave, null) : null)), ido = useRef(false), suyas = useRef(new Set(previo?.fotos.map((x) => x.id)));
  const [mod, ponMod] = useState<Modulo>(t?.modulo ?? (previo && mods.includes(previo.mod) ? previo.mod : de && mods.includes(de) ? de : dia && mods.includes('preventivos') ? 'preventivos' : mods[0]) ?? 'incidencias'), [mal, ponMal] = useState<Fallo>({}), [mas, ponMas] = useState(previo?.mas ?? false), [cam, ponCam] = useState(false), [fotos, ponFotos] = useState<Hecha[]>([]), [vuelven, ponVuelven] = useState(previo?.fotos ?? []), [ver, ponVer] = useState<number | null>(null);
  const [blanco] = useState<Editable>(() => ({ titulo: '', descripcion: '', lugar: '', zona: '', categoria: '', previsto: dia ?? s.hoy, hora: '', tecnicos: {}, aviso: '', maximo: false, menor: obra, pedido: '', hasta: '', punto: '', correctiva: false, apertura: '', ...con, ...(t && Object.fromEntries(EDITABLES.map((k) => [k, valorDe(t, k)]))) })), [d, ponD] = useState<Editable>({ ...blanco, ...previo?.d });
  const [clase, ponClase] = useState<Clase>(previo?.clase ?? deClase ?? (plan && !con && dia ? 'tipo' : 'aviso')), [marca, ponMarca] = useState(false), alDia = useRef(previo?.alDia ?? (!t && !dia && !con?.previsto));
  const ibz = mod === 'vegetacion' || mod === 'limpieza', labor: Labor | undefined = t ? t.labor : ibz && clase !== 'tipo' ? clase : undefined, veg = suyos.includes('vegetacion'), clases = ((!veg ? ['aviso'] : ['aviso', 'peligro', 'actuacion', ...(plan ? ['extra'] : [])]) as Clase[]).concat(plan ? ['tipo'] : []), cats: readonly string[] = labor === 'peligro' ? PELIGROS : labor === 'aviso' ? AVISOS.filter((k) => suyos.includes(k === 'Limpieza' ? 'limpieza' : 'vegetacion')) : [], cat = cats.includes(d.categoria) ? d.categoria : cats.length === 1 || (labor === 'aviso' && mod === 'limpieza') ? (cats.at(-1) ?? '') : '';
  const [antes, ponAntes] = useState(blanco), [va, ponVa] = useState(false);
  // Abierto al pasar la medianoche: si nadie ha elegido el día, sigue siendo hoy.
  useEffect(() => { if (alDia.current) { ponD((x) => ({ ...x, previsto: s.hoy })); ponAntes((x) => ({ ...x, previsto: s.hoy })); } }, [s.hoy]);
  // Con más de un aeropuerto se dice a cuál va: el selector queda detrás de la ventana.
  const aqui = (s.yo?.aeropuertos.length ?? 0) > 1 ? (s.aeropuertos[s.ap]?.nombre ?? s.ap) : '';
  // Un tipo pone la ficha, el lugar y el nombre; aquí solo se escribe lo que cambie.
  const conTipo = !t && plan && mod !== 'incidencias' && (!ibz || clase === 'tipo'), tipos = (useLista<Tipo>(conTipo ? `${s.ap}-${mod}` : null, `aeropuertos/${s.ap}/tipos`, where('modulo', '==', mod)).d ?? []).filter((x) => x.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [idTipo, ponIdTipo] = useState(previo?.idTipo ?? ''), [rep, ponRep] = useState<Rep>(previo?.rep ?? { f: deSerie ? 'mensual' : '', semana: false }), [ya, ponYa] = useState(''), tipo = conTipo ? tipos.find((x) => x.id === idTipo) : undefined, lugarT = tipo ? (tipo.ciclo ? ubicacion(tipo.ciclo, d.previsto) : tipo.lugar) : '', serie = deSerie || (!!tipo && !!rep.f);
  // Si alguien cambia el trabajo mientras se edita: lo que no he tocado se pone al día solo; en lo que sí, elijo yo.
  const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const ajenos = t ? EDITABLES.filter((k) => !igual(valorDe(t, k), antes[k])) : [], choques = ajenos.filter((k) => !igual(d[k], antes[k]) && !igual(d[k], valorDe(t!, k)));
  const quienes = t ? nombresDe(choques.map((k) => autorDe(t, k).por)) : '';
  const deT = (l: readonly (keyof Editable)[]) => Object.fromEntries(l.map((k) => [k, valorDe(t!, k)]));
  useEffect(() => {
    const l = ajenos.filter((k) => !choques.includes(k));
    if (l.length) { ponD((x) => ({ ...x, ...deT(l) })); ponAntes((x) => ({ ...x, ...deT(l) })); }
  }, [t?.version]);
  const decide = (mio: boolean) => { if (!mio) ponD((x) => ({ ...x, ...deT(choques) })); ponAntes((x) => ({ ...x, ...deT(choques) })); };
  // Lo que lleva se copia según se escribe: si la página se recarga, al volver a abrirlo sigue ahí. Se borra al enviarlo y al descartarlo.
  const sucia = fotos.length + vuelven.length > 0 || !!idTipo || EDITABLES.some((k) => !igual(d[k], antes[k]));
  useEffect(() => { if (clave && !ido.current) ponBorrador<Medias | null>(clave, sucia ? { d, mod, clase, idTipo, rep, mas, alDia: alDia.current, fotos: [...vuelven, ...fotos.map(({ id, f }) => ({ id, ancho: f.ancho, alto: f.alto }))] } : null, null); }, [d, antes, mod, clase, idTipo, rep, mas, fotos, vuelven]);
  useEffect(() => { if (vuelven.length) void Promise.all(vuelven.map(async (x) => ({ x, bytes: await leeMedia(x.id) }))).then((l) => { ponFotos(l.flatMap(({ x: { id, ...m }, bytes }) => (bytes ? [{ id, f: { ...m, bytes }, url: enlace(bytes) }] : []))); ponVuelven([]); }); }, []);
  const suelta = () => { if (!clave) return; ido.current = true; ponBorrador<Medias | null>(clave, null, null); void sueltaMedias(suyas.current); };
  const fijo = t ? fijoDe(t) : '';
  const pon = (c: Partial<Editable>) => { if (c.previsto) alDia.current = false; ponMal({}); ponD({ ...d, ...c }); };
  const nuevo = ibz && clase !== 'tipo' ? CLASES_V[clase][0] : obra ? 'Obra menor' : MODULO[mod].uno;
  const sinTitulo = !d.titulo.trim() && !tipo && labor !== 'peligro', caja = useRef<HTMLDivElement>(null), largo = d.titulo.trim().length, detalle = d.descripcion.trim() || tipo?.descripcion || '', nDetalle = plan && labor !== 'aviso' && labor !== 'peligro' ? 'Instrucciones' : 'Más detalle';
  // Aún no se ha enviado: se quita sin preguntar y se puede deshacer mientras siga abierto el formulario.
  const quitaFoto = (x: Hecha) => { const k = fotos.indexOf(x); ponFotos((l) => l.filter((y) => y !== x)); di(QUITADA, 'borrar', { nombre: 'Deshacer', haz: () => ponFotos((l) => [...l.slice(0, k), x, ...l.slice(k)]) }); };
  useEffect(() => () => { if (lee().toast?.texto === QUITADA) callaToast(); }, []);
  const cambiaMod = (m: Modulo) => { ponMod(m); ponIdTipo(''); pon({ tecnicos: {}, categoria: '' }); };
  // Fuera de los mantenimientos con ficha, el módulo sale de lo que se elige: la limpieza es una clase de aviso.
  const ponQue = (k: Clase) => { ponClase(k); if (k !== 'tipo' && veg && mod !== 'vegetacion') cambiaMod('vegetacion'); else pon({ categoria: '' }); };
  const falla = (m: Fallo) => { ponMal(m); const k = Object.keys(m)[0]; setTimeout(() => { const x = caja.current?.querySelector<HTMLElement>(`[data-campo="${k}"]`); x?.scrollIntoView({ block: 'center' }); (x?.matches('input') ? x : x?.querySelector<HTMLElement>('input,textarea,select,button'))?.focus({ preventScroll: true }); }); };
  const guarda = async (aposta = false) => {
    const m0: Fallo = { ...(cats.length && !cat && { cat: labor === 'peligro' ? 'Elige qué peligro es' : 'Elige de qué es el aviso' }), ...(deSerie && !tipo && { tipo: 'Elige qué ficha se repite' }), ...(sinTitulo && !deSerie && { titulo: 'Escribe qué pasa o qué hay que hacer' }), ...(serie && largo > TOPE && { titulo: `Tiene ${largo} letras y caben ${TOPE}` }) };
    if (Object.keys(m0).length) return falla(m0);
    if (va) return;
    const { ap } = s, aqui = () => lee().ap === ap, previsto = alDia.current ? hoy() : d.previsto, D = reparte(d, detalle);
    if (choques.length) return caja.current?.querySelector('.choque')?.scrollIntoView({ block: 'center' });
    ponVa(true);
    if (t) {
      const cambios = Object.fromEntries(EDITABLES.filter((k) => !igual(D[k], antes[k])).map((k) => [k, D[k]]));
      if (Object.keys(cambios).length && !(await opera('editar', t.id, { cambios, antes: Object.fromEntries(Object.keys(cambios).map((k) => [k, antes[k as keyof Editable]])) }))) return ponVa(false);
      return cierraHoja();
    }
    if (serie && tipo) {
      const m = await creaSerie({ tipo: tipo.id, titulo: d.titulo, lugar: d.lugar, hora: d.hora, tecnicos: d.tecnicos, regla: reglaRep(rep, previsto)!, desde: previsto });
      if (m) { ponVa(false); return falla({ todo: m }); }
      return cierraHoja();
    }
    if (tipo && !aposta) {
      const l = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', mod), where('tipo', '==', tipo.id), where('previsto', '==', previsto))).catch(() => null), x = l?.docs.map((y) => y.data() as Trabajo).find((y) => !y.baja);
      if (x) { ponVa(false); return ponYa(`${x.numero}, ${tecnicosDe(x) || 'sin técnico'}`); }
    }
    const id = nuevoId();
    const op = await opera('crear', id, { ...D, previsto, modulo: labor === 'aviso' ? (cat === 'Limpieza' ? 'limpieza' : 'vegetacion') : mod, ...(labor && { labor, categoria: cat || LABOR[labor].nombre, titulo: D.titulo.trim() || cat }), ...(tipo && { titulo: D.titulo.trim() || tipo.nombre, lugar: d.lugar.trim() || lugarT, descripcion: D.descripcion.trim() || tipo.descripcion, categoria: tipo.nombre, tipo: tipo.id, tipoVersion: tipo.version, aposta, ficha: { bloques: tipo.bloques, importante: tipo.importante, herramienta: tipo.herramienta, color: tipo.color, fotoOpcional: tipo.fotoOpcional } }) }, undefined, ap);
    if (!op) return ponVa(false);
    suelta();
    for (const x of fotos) await guardaFoto(id, x.f);
    if (aqui()) { cierraHoja(); hecho?.(id); }
    if (obra) return estrena(id, ap, op);
    // «Enviado», solo cuando ha llegado: puede haber red y que no pase nada por ella.
    if (!plan && conRed()) di('Enviando el aviso', 'env', undefined, true);
    const sale = plan ? (conRed() ? 'si' : 'no') : await haSalido(op);
    if (sale === 'mal') di('No se ha aceptado. Míralo en Envíos', 'alerta');
    else if (sale === 'no') di('Guardado en este aparato. Se enviará solo', 'nube');
    else di(!plan ? 'Aviso enviado' : ibz ? `${D.titulo.trim() || tipo?.nombre || cat || nuevo}: creado` : `${nuevo} creada`.replace(/o creada/, 'o creado'));
    // Con fotos, la respuesta puede haber llegado antes que «creada».
    if (plan) diSiNo(op);
  };
  const uno = MODULO[mod].uno, titulo = deSerie ? 'Nueva serie' : t ? `Editar ${(t.menor ? 'Obra menor' : t.labor ? LABOR[t.labor].nombre : uno).toLowerCase()}` : !plan ? 'Avisar de algo' : obra ? 'Nuevo presupuesto' : ibz ? CLASES_V[clase][1] : `${mod === 'incidencias' ? 'Nueva' : 'Nuevo'} ${uno.toLowerCase()}`;
  const boton = t ? 'Guardar cambios' : serie ? 'Crear la serie' : !plan ? 'Enviar aviso' : obra ? 'Crear presupuesto' : `Crear ${ibz ? (clase === 'tipo' ? 'mantenimiento' : CLASES_V[clase][0].toLowerCase()) : uno.toLowerCase()}`;
  // Los sitios donde ya se ha trabajado, los que más salen primero.
  const lugares = () => { const n = new Map<string, number>(); for (const x of trabajos(s)) if (x.lugar && (ibz || x.modulo === mod || !plan)) n.set(x.lugar, (n.get(x.lugar) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k); };
  const cabe = serie ? TOPE : TOPE + Math.max(0, 3900 - detalle.length), L = lugares(), fecha = (k: 'previsto' | 'hasta' | 'apertura', o: React.InputHTMLAttributes<HTMLInputElement> = {}) => (id: string) => <input id={id} type="date" value={d[k]} onChange={(e) => (k !== 'previsto' || e.target.value) && pon({ [k]: e.target.value })} {...o} />;
  const F = {
    fotos: !t && !conTipo && <div>{plan && <span className="rot">Fotos</span>}<div className="fotos" role="group" aria-label="Fotos">{fotos.length < 10 && <Mete haz={() => ponCam(true)} t={plan ? 'Añadir' : 'Hacer foto'} />}{fotos.map((x, i) => <button type="button" className="foto" key={x.url} aria-label={`Ver la foto ${i + 1}`} onClick={() => ponVer(i)}><img src={x.url} alt="" /></button>)}</div></div>,
    titulo: !t?.zonaId && <div data-campo="titulo"><Campo t={`${!plan ? 'Qué has visto' : deSerie ? 'Nombre' : mod === 'incidencias' || labor === 'aviso' || labor === 'peligro' ? 'Qué pasa' : 'Trabajo'}${tipo || deSerie || labor === 'peligro' ? '' : ' *'}`} mal={mal.titulo} ayuda={deSerie && !d.titulo ? 'Vacío: el nombre de la ficha' : largo > TOPE && !serie ? `Lo que no cabe en ${TOPE} letras pasa a «${nDetalle}»` : largo >= CERCA ? `${largo} de ${TOPE} letras` : undefined}>{(id) => (plan ? <input id={id} placeholder={deSerie ? tipo?.nombre : tipo?.nombre ?? ((labor === 'peligro' && cat) || 'Escríbelo con pocas palabras')} value={d.titulo} maxLength={cabe} aria-invalid={!!mal.titulo} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} /> : <textarea id={id} placeholder="Escríbelo con pocas palabras" value={d.titulo} maxLength={cabe} aria-invalid={!!mal.titulo} onChange={(e) => pon({ titulo: e.target.value.replace(/\n/g, ' ') })} />)}</Campo></div>,
    lugar: !t?.zonaId && <div data-campo="lugar"><Sugiere t="Dónde" v={d.lugar} lista pon={(lugar) => pon({ lugar })} busca={(v) => L.filter((x) => llano(x).includes(llano(v)) && x !== v)} todas={L} elige={(lugar) => pon({ lugar })} texto={(x) => x} max={6} otros={{ placeholder: lugarT || 'Elige un lugar o escríbelo', disabled: serie && !!tipo?.ciclo }} /></div>,
    punto: !t?.zonaId && ibz && !serie && suyos.includes('vegetacion') && <button type="button" className="b2" onClick={() => ponMarca(true)}><Ic n={d.punto ? 'ok' : 'mapa'} />{d.punto ? 'Marcado. Cambiar el sitio' : 'Marcar en el plano'}</button>,
    detalle: !serie && !t?.zonaId && <Campo t={nDetalle}>{(id) => <textarea id={id} placeholder={tipo?.descripcion || 'Qué hay que saber antes de ir'} value={d.descripcion} maxLength={4000 - Math.max(0, largo - TOPE + 100)} onChange={(e) => pon({ descripcion: e.target.value })} />}</Campo>,
    zona: plan && !serie && !t?.zonaId && <Campo t="Zona">{(id) => <input id={id} placeholder="Planta, edificio o parte" value={d.zona} maxLength={120} autoComplete="off" onChange={(e) => pon({ zona: e.target.value })} />}</Campo>,
    clase: !t && ibz && !con && !deSerie && (clases.length < 4 ? <Seg nombre="Qué es" v={clase} pon={ponQue} ops={clases.map((k) => [k, CLASES_V[k][0]] as const)} />
      : <div className={conTipo && mods.length > 1 ? 'par' : ''}><Campo t="Qué es">{(id) => <select id={id} value={clase} onChange={(e) => ponQue(e.target.value as Clase)}>{clases.map((k) => <option key={k} value={k}>{CLASES_V[k][0]}</option>)}</select>}</Campo>
        {conTipo && mods.length > 1 && <Campo t="Módulo">{(id) => <select id={id} value={mod} onChange={(e) => cambiaMod(e.target.value as Modulo)}>{mods.map((m) => <option key={m} value={m}>{MODULO[m].uno}</option>)}</select>}</Campo>}</div>),
    cats: cats.length > 4 ? <div data-campo="cat"><Campo t="Qué peligro *" mal={mal.cat}>{(id) => <select id={id} value={cat} aria-invalid={!!mal.cat} onChange={(e) => pon({ categoria: e.target.value })}><option value="">Elige uno</option>{cats.map((k) => <option key={k}>{k}</option>)}</select>}</Campo></div>
      : cats.length > 1 && <div data-campo="cat"><span className="rot">{labor === 'peligro' ? 'Qué peligro *' : 'De qué *'}</span><div className="elige e2" role="group" aria-label={labor === 'peligro' ? 'Qué peligro' : 'De qué es el aviso'}>{cats.map((k) => <button type="button" key={k} aria-pressed={cat === k} onClick={() => pon({ categoria: k })}>{cat === k && <Ic n="ok" />}{k}</button>)}</div>{mal.cat && <p className="falla" role="alert"><Ic n="alerta" />{mal.cat}</p>}</div>,
    categoria: mod === 'incidencias' && <Campo t="Categoría">{(id) => <select id={id} value={d.categoria} onChange={(e) => pon({ categoria: e.target.value })}><option value="">Sin categoría</option>{[...new Set([...CATEGORIAS, ...(d.categoria ? [d.categoria] : [])])].map((c) => <option key={c}>{c}</option>)}</select>}</Campo>,
    correctiva: labor && labor !== 'altura' && <div><span className="rot">Clase de actuación</span><Seg nombre="Clase de actuación" v={d.correctiva ? 'c' : 'p'} pon={(k) => pon({ correctiva: k === 'c' })} ops={[['p', 'Preventiva'], ['c', 'Correctiva']]} /></div>,
    ficha: conTipo && <div data-campo="tipo"><Campo t={deSerie ? 'Ficha *' : 'Ficha'} mal={mal.tipo}>{(id) => <select id={id} value={idTipo} aria-invalid={!!mal.tipo} onChange={(e) => { ponMal({}); ponIdTipo(e.target.value); if (!e.target.value && !deSerie) ponRep({ ...rep, f: '' }); }}><option value="">{deSerie ? 'Elige una ficha' : 'Sin ficha: solo título y foto'}</option>{tipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</Campo></div>,
    tecnicos: <Tecnicos mod={labor === 'aviso' && cat === 'Limpieza' ? 'limpieza' : mod} v={d.tecnicos} pon={(tecnicos) => pon({ tecnicos })} />,
    dia: <div className="par"><Campo t={serie ? 'Primer día' : 'Día'} ayuda={fijo && (fijo === 'mes' ? 'El control del mes no cambia de fecha' : 'El parte es de su día: no cambia de fecha')}>{fecha('previsto', { required: true, readOnly: !!fijo })}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>,
    repite: serie && <Repite v={rep} desde={d.previsto} pon={ponRep} />,
  };
  return (
    <><Hoja t={titulo} sub={t ? `${t.numero ?? 'Sin número'}${t.serie ? ' · Solo cambia este día' : ''}` : !plan ? `Lo recibe la oficina${aqui && ` de ${aqui}`}` : obra ? 'Crea la obra y abre su pestaña Económica' : `${aqui && `${aqui} · `}Lo marcado con * hace falta`} cierra={() => { suelta(); cierra(); }} {...(!plan && !ibz && { c: 'auto' })} sucia={sucia}
      pie={plan || t ? <><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" onClick={() => void guarda()} disabled={va || vuelven.length > 0}>{va ? 'Guardando' : boton}</button></> : <button type="button" className="b1" onClick={() => void guarda()} disabled={va || vuelven.length > 0}><Ic n="env" />{boton}</button>}><div className="form" ref={caja}>
      {deSerie && mods.length > 1 && ibz && <Seg nombre="Módulo" v={mod} pon={cambiaMod} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} />}
      {!t && !ibz && mods.length > 1 && !de && <Seg nombre="Módulo" v={mod} pon={cambiaMod} ops={mods.map((m) => [m, MODULO[m].uno] as const)} />}
      {mal.todo && <p className="nota i c p-rojo" role="alert" data-campo="todo"><Ic n="alerta" />{mal.todo}</p>}
      {choques.length > 0 && <Apt i="personas" t="Cambiado mientras editabas"><p role="alert">{quienes} {quienes.includes(' y ') ? 'acaban' : 'acaba'} de cambiar lo mismo que tú. Elige qué se queda.</p>
        <dl className="choque">{choques.map((k) => <div key={k}><dt>{NOMBRE_CAMPO[k]}, lo suyo</dt><dd>{enTexto(k, t![k]) || 'Vacío'}</dd><dt>{NOMBRE_CAMPO[k]}, lo tuyo</dt><dd>{enTexto(k, d[k]) || 'Vacío'}</dd></div>)}</dl>
        <div className="dos"><button type="button" className="b2" onClick={() => decide(false)}>Dejar lo suyo</button><button type="button" className="b1" onClick={() => decide(true)}>Poner lo mío</button></div></Apt>}
      {!plan ? <>{F.clase}{F.fotos}{F.cats}{F.titulo}{F.lugar}{F.punto}
        {mas ? <>{F.detalle}{F.categoria}{F.correctiva}</> : <button type="button" className="enl" aria-expanded={false} onClick={() => ponMas(true)}>Más datos</button>}</>
        : deSerie ? <>{F.ficha}{F.dia}{F.repite}{F.tecnicos}{F.lugar}{F.titulo}</>
        : <>{F.clase}{F.cats}{F.ficha}
          {F.titulo}{F.lugar}{F.punto}
          {mod === 'incidencias' ? <div className="par">{F.categoria}<Campo t="Tipo">{(id) => <select id={id} value={d.menor ? 'm' : ''} onChange={(e) => pon({ menor: !!e.target.value })}><option value="">Avería</option><option value="m">Obra menor</option></select>}</Campo></div> : F.zona}
          {F.tecnicos}{F.dia}
          {ibz && !serie && <Campo t="Último día, si dura varios">{fecha('hasta', { min: d.previsto })}</Campo>}
          {conTipo && <Casilla t="Se repite" s={tipo ? 'Crea los de los próximos doce meses' : 'Elige antes una ficha'} on={!!rep.f} no={!tipo} pon={(x) => ponRep({ ...rep, f: x ? 'mensual' : '' })} />}
          {F.repite}
          {F.correctiva}
          {mod === 'incidencias' && <Casilla t="MÁXIMO" s="Se registra en MÁXIMO" on={d.maximo} pon={(maximo) => pon({ maximo })} />}
          {F.fotos}{F.detalle}{mod === 'incidencias' && F.zona}
          {mod === 'incidencias' && <><div className="par"><Campo t="Nº de aviso">{(id) => <input id={id} value={d.aviso} maxLength={20} inputMode="numeric" autoComplete="off" onChange={(e) => pon({ aviso: e.target.value })} />}</Campo><Campo t="Abierta el" ayuda={d.apertura ? undefined : t ? `Vacío: ${enCorto(aperturaDe(t))}` : 'Vacío: hoy'}>{fecha('apertura', { max: s.hoy })}</Campo></div>
            <div><span className="rot">Pedido de material</span><Seg nombre="Pedido de material" v={d.pedido} pon={(pedido) => pon({ pedido })} ops={Object.entries(PEDIDO) as [Editable['pedido'], string][]} /></div></>}</>}
    </div></Hoja>
      {ya && <Pregunta t="Ya hay uno ese día" texto={`${tipo?.nombre}: ${ya}. ¿Crear otro de todas formas?`} b="Crear otro" haz={() => void guarda(true)} cierra={() => ponYa('')} />}
      {marca && <PonPunto v={d.punto ?? ''} pon={(punto) => pon({ punto })} cierra={() => ponMarca(false)} />}
      {ver !== null && fotos[ver] && <Grande i={ver} n={fotos.length} pie="Sin enviar" url={fotos[ver].url} alt={`Foto ${ver + 1}`} pon={ponVer} quita={(fuera) => { quitaFoto(fotos[ver]!); fuera(); }} cierra={() => ponVer(null)} />}
      {cam && <Camara t="Foto del trabajo" para cierra={() => ponCam(false)} fin={() => ponCam(false)} hecha={(f) => { const id = claveFoto(); if (clave) { suyas.current.add(id); void guardaMedia(id, f.bytes); } ponFotos((l) => [...l, { id, f, url: enlace(f.bytes) }].slice(0, 10)); return true; }} />}</>
  );
}
