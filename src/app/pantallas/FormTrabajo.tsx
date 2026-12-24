import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import type { Tipo } from '../../comun/fichas.ts';
import { ubicacion } from '../../comun/series.ts';
import { db } from '../firebase.ts';
import { useLista } from '../vivo.ts';
import { creaSerie, reglaRep, Repite, Tecnicos, type Rep } from './Series.tsx';
import { EDITABLES, enTexto, NOMBRE_CAMPO, PEDIDO, type Editable } from '../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../comun/permisos.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { guardaFoto } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { di, ficha, nuevoId, opera, puedo, useEstado } from '../nucleo.ts';
import { Apt, Campo, Hoja, Pregunta, Seg, tecnicosDe } from '../piezas.tsx';
import { Camara, type FotoHecha } from './Camara.tsx';

export const CATEGORIAS = ['Albañilería', 'Carpintería', 'Cerrajería', 'Climatización', 'Electricidad', 'Fontanería', 'Limpieza', 'Pintura', 'Saneamiento', 'Otros'];
/** Crear o editar. El técnico ve solo lo justo para avisar de algo. */
export function FormTrabajo({ t, dia, cierra }: { t?: Trabajo; dia?: string; cierra: () => void }) {
  const s = useEstado(), plan = puedo('planificar', s), mods = (ficha(s)?.modulos ?? []).filter((m) => plan || m === 'incidencias' || m === 'vegetacion');
  const [mod, ponMod] = useState<Modulo>(t?.modulo ?? (dia && mods.includes('preventivos') ? 'preventivos' : mods[0]) ?? 'incidencias'), [mal, ponMal] = useState(''), [cam, ponCam] = useState(false), [foto, ponFoto] = useState<{ f: FotoHecha; url: string } | null>(null);
  const [d, ponD] = useState<Editable>(() => ({ titulo: '', descripcion: '', lugar: '', zona: '', categoria: '', previsto: dia ?? s.hoy, hora: '', tecnicos: {}, aviso: '', maximo: false, menor: false, pedido: '', ...(t && Object.fromEntries(EDITABLES.map((k) => [k, t[k]]))) }));
  const [antes, ponAntes] = useState(d), [va, ponVa] = useState(false);
  // Un tipo pone la ficha, el lugar y el nombre; aquí solo se escribe lo que cambie.
  const conTipo = !t && plan && mod !== 'incidencias', tipos = (useLista<Tipo>(conTipo ? `${s.ap}-${mod}` : null, `aeropuertos/${s.ap}/tipos`, where('modulo', '==', mod)).d ?? []).filter((x) => x.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [idTipo, ponIdTipo] = useState(''), [rep, ponRep] = useState<Rep>({ f: '', semana: false }), [ya, ponYa] = useState(''), tipo = conTipo ? tipos.find((x) => x.id === idTipo) : undefined, lugarT = tipo ? (tipo.ciclo ? ubicacion(tipo.ciclo, d.previsto) : tipo.lugar) : '', serie = !!tipo && !!rep.f;
  // Si alguien cambia el trabajo mientras se edita: lo que no he tocado se pone al día solo; en lo que sí, elijo yo.
  const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const ajenos = t ? EDITABLES.filter((k) => !igual(t[k], antes[k])) : [], choques = ajenos.filter((k) => !igual(d[k], antes[k]) && !igual(d[k], t![k]));
  const deT = (l: readonly (keyof Editable)[]) => Object.fromEntries(l.map((k) => [k, t![k]]));
  useEffect(() => {
    const l = ajenos.filter((k) => !choques.includes(k));
    if (l.length) { ponD((x) => ({ ...x, ...deT(l) })); ponAntes((x) => ({ ...x, ...deT(l) })); }
  }, [t?.version]);
  const decide = (mio: boolean) => { if (!mio) ponD((x) => ({ ...x, ...deT(choques) })); ponAntes((x) => ({ ...x, ...deT(choques) })); };
  const pon = (c: Partial<Editable>) => { ponMal(''); ponD({ ...d, ...c }); };
  const guarda = async (aposta = false) => {
    if (!d.titulo.trim() && !tipo) { document.querySelector<HTMLElement>('.ficha [data-titulo]')?.focus(); return ponMal('Escribe qué pasa o qué hay que hacer'); }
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
      return document.querySelector<HTMLElement>('.ficha .red')?.click();
    }
    if (tipo && !aposta) {
      const l = await getDocs(query(collection(db, `aeropuertos/${s.ap}/trabajos`), where('modulo', '==', mod), where('tipo', '==', tipo.id), where('previsto', '==', d.previsto))).catch(() => null), x = l?.docs.map((y) => y.data() as Trabajo).find((y) => !y.baja);
      if (x) { ponVa(false); return ponYa(`${x.numero}, ${tecnicosDe(x) || 'sin asignar'}`); }
    }
    const id = nuevoId();
    if (!(await opera('crear', id, { ...d, modulo: mod, ...(tipo && { titulo: d.titulo.trim() || tipo.nombre, lugar: d.lugar.trim() || lugarT, descripcion: d.descripcion.trim() || tipo.descripcion, categoria: tipo.nombre, tipo: tipo.id, tipoVersion: tipo.version, aposta, ficha: { bloques: tipo.bloques, importante: tipo.importante, herramienta: tipo.herramienta, color: tipo.color, fotoOpcional: tipo.fotoOpcional } }) }))) return ponVa(false);
    if (foto) await guardaFoto(id, foto.f);
    di(s.enLinea ? 'Trabajo creado' : 'Guardado en el móvil. Se enviará solo', s.enLinea ? 'ok' : 'nube');
    document.querySelector<HTMLElement>('.ficha .red')?.click();
  };
  const hazFoto = <div className="dos fotos">{foto && <span className="foto"><img src={foto.url} alt="Foto añadida" /></span>}<button type="button" className="mete" onClick={() => ponCam(true)}><Ic n="foto" />{foto ? 'Cambiar' : 'Añadir foto'}</button></div>;
  return (
    <><Hoja t={t ? 'Editar trabajo' : plan ? 'Nuevo trabajo' : 'Avisar de algo'} sub={t ? (t.serie ? `${t.numero}. Solo cambia este día` : t.numero) : undefined} cierra={cierra} pie={<button className="b1" onClick={() => void guarda()} disabled={va}><Ic n="ok" />{t ? 'Guardar cambios' : serie ? 'Crear la serie' : plan ? 'Crear trabajo' : 'Enviar aviso'}</button>}>
      {!t && mods.length > 1 && <Seg nombre="Módulo" v={mod} pon={(m) => { ponMod(m); ponIdTipo(''); pon({ tecnicos: {} }); }} ops={mods.map((m) => [m, MODULO[m].uno] as const)} />}
      {choques.length > 0 && <Apt i="personas" t="Cambiado mientras editabas"><p className="que" role="alert">{t!.cambiado.nombre} acaba de cambiar lo mismo que tú. Elige qué se queda.</p>
        <dl className="choque">{choques.map((k) => <div key={k}><dt>{NOMBRE_CAMPO[k]}, lo suyo</dt><dd>{enTexto(k, t![k]) || 'Vacío'}</dd><dt>{NOMBRE_CAMPO[k]}, lo tuyo</dt><dd>{enTexto(k, d[k]) || 'Vacío'}</dd></div>)}</dl>
        <div className="dos"><button className="b2" onClick={() => decide(false)}>Dejar lo suyo</button><button className="b1" onClick={() => decide(true)}>Poner lo mío</button></div></Apt>}
      <Apt i="doc" t="Qué">
        {conTipo && <Campo t="Tipo">{(id) => <select id={id} value={idTipo} onChange={(e) => { ponMal(''); ponIdTipo(e.target.value); if (!e.target.value) ponRep({ ...rep, f: '' }); }}><option value="">Sin tipo: solo título y foto</option>{tipos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</Campo>}
        <Campo t={plan ? 'Trabajo' : 'Qué pasa'}>{(id) => <input id={id} placeholder={tipo?.nombre} data-titulo value={d.titulo} maxLength={160} aria-invalid={!!mal} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} />}</Campo>
        {mal && <p className="mal" role="alert">{mal}</p>}
        {plan && mod === 'incidencias' && <Campo t="Nº de aviso">{(id) => <input id={id} value={d.aviso} maxLength={20} inputMode="numeric" autoComplete="off" onChange={(e) => pon({ aviso: e.target.value })} />}</Campo>}
        {!serie && <Campo t={plan ? 'Qué hacer' : 'Más detalle'}>{(id) => <textarea id={id} placeholder={tipo?.descripcion} value={d.descripcion} maxLength={4000} onChange={(e) => pon({ descripcion: e.target.value })} />}</Campo>}
        {plan && mod === 'incidencias' && <Campo t="Categoría">{(id) => <select id={id} value={d.categoria} onChange={(e) => pon({ categoria: e.target.value })}><option value="">Sin categoría</option>{[...new Set([...CATEGORIAS, ...(d.categoria ? [d.categoria] : [])])].map((c) => <option key={c}>{c}</option>)}</select>}</Campo>}
      </Apt>
      {plan && mod === 'incidencias' && <Apt i="caja" t="Tipo y material">
        <div className="elige">{([['maximo', 'MÁXIMO'], ['menor', 'Obra menor']] as const).map(([k, n]) => <button type="button" key={k} aria-pressed={d[k]} onClick={() => pon({ [k]: !d[k] })}><Ic n={d[k] ? 'ok' : k === 'menor' ? 'obra' : 'alerta'} />{n}</button>)}</div>
        <div className="campo"><span className="rot">Pedido de material</span><Seg nombre="Pedido de material" v={d.pedido} pon={(pedido) => pon({ pedido })} ops={Object.entries(PEDIDO) as [Editable['pedido'], string][]} /></div>
      </Apt>}
      <Apt i="lugar" t="Dónde">
        <Campo t="Lugar">{(id) => <input id={id} placeholder={lugarT} disabled={serie && !!tipo.ciclo} value={d.lugar} maxLength={160} autoComplete="off" onChange={(e) => pon({ lugar: e.target.value })} />}</Campo>
        {plan && !serie && <Campo t="Zona">{(id) => <input id={id} value={d.zona} maxLength={120} autoComplete="off" onChange={(e) => pon({ zona: e.target.value })} />}</Campo>}
      </Apt>
      {plan && <Apt i="plan" t="Cuándo y quién">
        <div className="dos"><Campo t={serie ? 'Primer día' : 'Previsto'}>{(id) => <input id={id} type="date" required value={d.previsto} onChange={(e) => e.target.value && pon({ previsto: e.target.value })} />}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>
        {conTipo && (tipo ? <Repite v={rep} desde={d.previsto} una pon={ponRep} /> : <p className="nadie">Para que se repita, elige antes un tipo.</p>)}
        <Tecnicos mod={mod} v={d.tecnicos} pon={(tecnicos) => pon({ tecnicos })} />
      </Apt>}
      {!t && !conTipo && <Apt i="foto" t="Foto">{hazFoto}</Apt>}
    </Hoja>
      {ya && <Pregunta t="Ya hay uno ese día" texto={`${tipo?.nombre}: ${ya}. ¿Crear otro de todas formas?`} b="Crear otro" haz={() => void guarda(true)} cierra={() => ponYa('')} />}
      {cam && <Camara t="Foto del trabajo" cierra={() => ponCam(false)} hecha={(f) => { ponFoto({ f, url: URL.createObjectURL(new Blob([f.bytes], { type: 'image/jpeg' })) }); ponCam(false); }} />}</>
  );
}
