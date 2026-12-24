import { useEffect, useState } from 'react';
import { EDITABLES, enTexto, NOMBRE_CAMPO, PEDIDO, type Editable } from '../../comun/operaciones.ts';
import { MODULO, puede, type Modulo } from '../../comun/permisos.ts';
import type { Trabajo } from '../../comun/tipos.ts';
import { guardaFoto } from '../fotos.ts';
import { Ic } from '../iconos.tsx';
import { di, ficha, nuevoId, opera, puedo, useEstado } from '../nucleo.ts';
import { Apt, Campo, Hoja, Seg } from '../piezas.tsx';
import { Camara, type FotoHecha } from './Camara.tsx';

export const CATEGORIAS = ['Albañilería', 'Carpintería', 'Cerrajería', 'Climatización', 'Electricidad', 'Fontanería', 'Limpieza', 'Pintura', 'Saneamiento', 'Otros'];
/** Crear o editar. El técnico ve solo lo justo para avisar de algo. */
export function FormTrabajo({ t, cierra }: { t?: Trabajo; cierra: () => void }) {
  const s = useEstado(), plan = puedo('planificar', s), mods = (ficha(s)?.modulos ?? []).filter((m) => plan || m === 'incidencias' || m === 'vegetacion');
  const [mod, ponMod] = useState<Modulo>(t?.modulo ?? mods[0] ?? 'incidencias'), [mal, ponMal] = useState(''), [cam, ponCam] = useState(false), [foto, ponFoto] = useState<{ f: FotoHecha; url: string } | null>(null);
  const [d, ponD] = useState<Editable>(() => ({ titulo: '', descripcion: '', lugar: '', zona: '', categoria: '', previsto: s.hoy, hora: '', tecnicos: {}, aviso: '', maximo: false, menor: false, pedido: '', ...(t && Object.fromEntries(EDITABLES.map((k) => [k, t[k]]))) }));
  const [antes, ponAntes] = useState(d), [va, ponVa] = useState(false);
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
  const gente = s.equipo.filter((p) => p.activo && p.modulos.includes(mod) && puede(p, 'trabajar') && (p.perfil === 'tecnico' || d.tecnicos[p.uid]));
  const guarda = async () => {
    if (!d.titulo.trim()) { document.querySelector<HTMLElement>('.ficha [data-titulo]')?.focus(); return ponMal('Escribe qué pasa o qué hay que hacer'); }
    if (va) return;
    if (choques.length) return document.querySelector('.ficha .choque')?.scrollIntoView({ block: 'center' });
    ponVa(true);
    if (t) {
      const cambios = Object.fromEntries(EDITABLES.filter((k) => JSON.stringify(d[k]) !== JSON.stringify(antes[k])).map((k) => [k, d[k]]));
      if (Object.keys(cambios).length && !(await opera('editar', t.id, { cambios, antes: Object.fromEntries(Object.keys(cambios).map((k) => [k, antes[k as keyof Editable]])) }))) return ponVa(false);
      return cierra();
    }
    const id = nuevoId();
    if (!(await opera('crear', id, { ...d, modulo: mod }))) return ponVa(false);
    if (foto) await guardaFoto(id, foto.f);
    di(s.enLinea ? 'Trabajo creado' : 'Guardado en el móvil. Se enviará solo', s.enLinea ? 'ok' : 'nube');
    document.querySelector<HTMLElement>('.ficha .red')?.click();
  };
  const hazFoto = <div className="dos fotos">{foto && <span className="foto"><img src={foto.url} alt="Foto añadida" /></span>}<button type="button" className="mete" onClick={() => ponCam(true)}><Ic n="foto" />{foto ? 'Cambiar' : 'Añadir foto'}</button></div>;
  return (
    <><Hoja t={t ? 'Editar trabajo' : plan ? 'Nuevo trabajo' : 'Avisar de algo'} sub={t ? t.numero : undefined} cierra={cierra} pie={<button className="b1" onClick={() => void guarda()} disabled={va}><Ic n="ok" />{t ? 'Guardar cambios' : plan ? 'Crear trabajo' : 'Enviar aviso'}</button>}>
      {!t && mods.length > 1 && <Seg nombre="Módulo" v={mod} pon={(m) => { ponMod(m); pon({ tecnicos: {} }); }} ops={mods.map((m) => [m, MODULO[m].uno] as const)} />}
      {choques.length > 0 && <Apt i="personas" t="Cambiado mientras editabas"><p className="que" role="alert">{t!.cambiado.nombre} acaba de cambiar lo mismo que tú. Elige qué se queda.</p>
        <dl className="choque">{choques.map((k) => <div key={k}><dt>{NOMBRE_CAMPO[k]}, lo suyo</dt><dd>{enTexto(k, t![k]) || 'Vacío'}</dd><dt>{NOMBRE_CAMPO[k]}, lo tuyo</dt><dd>{enTexto(k, d[k]) || 'Vacío'}</dd></div>)}</dl>
        <div className="dos"><button className="b2" onClick={() => decide(false)}>Dejar lo suyo</button><button className="b1" onClick={() => decide(true)}>Poner lo mío</button></div></Apt>}
      <Apt i="doc" t="Qué">
        <Campo t={plan ? 'Trabajo' : 'Qué pasa'}>{(id) => <input id={id} data-titulo value={d.titulo} maxLength={160} aria-invalid={!!mal} autoComplete="off" onChange={(e) => pon({ titulo: e.target.value })} />}</Campo>
        {mal && <p className="mal" role="alert">{mal}</p>}
        {plan && mod === 'incidencias' && <Campo t="Nº de aviso">{(id) => <input id={id} value={d.aviso} maxLength={20} inputMode="numeric" autoComplete="off" onChange={(e) => pon({ aviso: e.target.value })} />}</Campo>}
        <Campo t={plan ? 'Qué hacer' : 'Más detalle'}>{(id) => <textarea id={id} value={d.descripcion} maxLength={4000} onChange={(e) => pon({ descripcion: e.target.value })} />}</Campo>
        {plan && mod === 'incidencias' && <Campo t="Categoría">{(id) => <select id={id} value={d.categoria} onChange={(e) => pon({ categoria: e.target.value })}><option value="">Sin categoría</option>{[...new Set([...CATEGORIAS, ...(d.categoria ? [d.categoria] : [])])].map((c) => <option key={c}>{c}</option>)}</select>}</Campo>}
      </Apt>
      {plan && mod === 'incidencias' && <Apt i="caja" t="Tipo y material">
        <div className="elige">{([['maximo', 'MÁXIMO'], ['menor', 'Obra menor']] as const).map(([k, n]) => <button type="button" key={k} aria-pressed={d[k]} onClick={() => pon({ [k]: !d[k] })}><Ic n={d[k] ? 'ok' : k === 'menor' ? 'obra' : 'alerta'} />{n}</button>)}</div>
        <div className="campo"><span className="rot">Pedido de material</span><Seg nombre="Pedido de material" v={d.pedido} pon={(pedido) => pon({ pedido })} ops={Object.entries(PEDIDO) as [Editable['pedido'], string][]} /></div>
      </Apt>}
      <Apt i="lugar" t="Dónde">
        <Campo t="Lugar">{(id) => <input id={id} value={d.lugar} maxLength={160} autoComplete="off" onChange={(e) => pon({ lugar: e.target.value })} />}</Campo>
        {plan && <Campo t="Zona">{(id) => <input id={id} value={d.zona} maxLength={120} autoComplete="off" onChange={(e) => pon({ zona: e.target.value })} />}</Campo>}
      </Apt>
      {plan && <Apt i="plan" t="Cuándo y quién">
        <div className="dos"><Campo t="Previsto">{(id) => <input id={id} type="date" required value={d.previsto} onChange={(e) => e.target.value && pon({ previsto: e.target.value })} />}</Campo><Campo t="Hora">{(id) => <input id={id} type="time" value={d.hora} onChange={(e) => pon({ hora: e.target.value })} />}</Campo></div>
        <div className="campo"><span className="rot">Técnico</span><div className="elige">{gente.map((p) => { const si = !!d.tecnicos[p.uid]; return <button type="button" key={p.uid} aria-pressed={si} onClick={() => { const x = { ...d.tecnicos }; if (si) delete x[p.uid]; else x[p.uid] = p.nombre; pon({ tecnicos: x }); }}><Ic n={si ? 'ok' : 'persona'} />{p.nombre}</button>; })}{!gente.length && <p className="nadie">Nadie tiene acceso a este módulo todavía.</p>}</div></div>
      </Apt>}
      {!t && <Apt i="foto" t="Foto">{hazFoto}</Apt>}
    </Hoja>
      {cam && <Camara t="Foto del trabajo" cierra={() => ponCam(false)} hecha={(f) => { ponFoto({ f, url: URL.createObjectURL(new Blob([f.bytes], { type: 'image/jpeg' })) }); ponCam(false); }} />}</>
  );
}
