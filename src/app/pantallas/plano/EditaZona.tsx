// Dibujar una zona, un tramo o una señal, y cambiar lo que ya está en el plano.
import { where } from 'firebase/firestore';
import { useMemo, useState } from 'react';
import type { Tipo } from '../../../comun/fichas.ts';
import type { Puntos } from '../../../comun/geo.ts';
import { CATEGORIA, CATEGORIAS_Z, CLASE_Z, TRAMAS, type ClaseZ, type Zona } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { Mapa } from '../../Mapa.tsx';
import { di, nuevoId, useEstado, zonas } from '../../nucleo.ts';
import { Apt, Campo, capaCierra, cierraHoja, Hoja, Nota, Pantalla, Pregunta, Seg } from '../../piezas.tsx';
import { manda, useLista } from '../../vivo.ts';

type Paso = 'dibuja' | 'mueve' | 'nombre' | 'datos';
const MIN_P: Record<ClaseZ, number> = { area: 3, vallado: 2, senal: 1 };
const FUERZAS = [10, 25, 40, 60];

export function EditaZona({ z, clase = 'area', cierra: fin }: { z?: Zona; clase?: ClaseZ; cierra: () => void }) {
  const s = useEstado(), cl = z?.clase ?? clase, [paso, ponPaso] = useState<Paso>(z ? 'datos' : 'dibuja'), [p, ponP] = useState<Puntos>(z?.puntos ?? []), [antes, ponAntes] = useState<Puntos>(z?.puntos ?? []), [et, ponEt] = useState(z?.etiqueta ?? ''), [mal, ponMal] = useState<['nombre' | 'todo' | '', string]>(['', '']), [va, ponVa] = useState(false), [baja, ponBaja] = useState(false), [id] = useState(z?.id ?? nuevoId()), [version] = useState(z?.version ?? 0);
  const [ini] = useState({ nombre: z?.nombre ?? '', descripcion: z?.descripcion ?? '', categoria: z?.categoria ?? (cl === 'vallado' ? 'vallado' as const : 'campo' as const), trama: z?.trama ?? 'liso' as const, fuerza: z?.fuerza ?? 25, tramos: z?.tramos ?? [] }), [d, ponD] = useState(ini);
  const tipos = useLista<Tipo>(cl === 'area' ? `r2-${s.ap}` : null, `aeropuertos/${s.ap}/tipos`, where('modulo', '==', 'vegetacion')).d, filas = tipos?.filter((t) => t.activo).flatMap((t) => t.bloques).find((b) => b.modelo === 'rgs02')?.filas ?? [];
  const n = p.length / 2, uno = CLASE_Z[cl].nombre.toLowerCase(), masc = cl === 'vallado', encuadre = useMemo(() => (z ? (z.puntos.length > 2 ? { k: z.id, puntos: z.puntos } : { k: z.id, puntos: [z.puntos[0]! - 0.0012, z.puntos[1]! - 0.0012, z.puntos[0]! + 0.0012, z.puntos[1]! + 0.0012] }) : null), []);
  const pon = (x: Partial<typeof d>) => { ponMal(['', '']); ponD({ ...d, ...x }); };
  const guarda = async () => {
    if (!d.nombre.trim()) { ponMal(['nombre', 'Escribe un nombre']); return document.querySelector<HTMLElement>('.nombre-z input')?.focus(); }
    ponVa(true);
    const m = await manda('zona/guardar', { id, version, zona: { ...d, clase: cl, puntos: p, etiqueta: et } }, z ? 'Cambios guardados' : `${CLASE_Z[cl].nombre} ${masc ? 'guardado' : 'guardada'} en el plano`);
    ponVa(false);
    if (m) ponMal(['todo', m]); else cierraHoja();
  };
  if (paso !== 'datos') {
    const vuelve = () => { ponP(antes); if (z || antes.length) ponPaso('datos'); else fin(); }, sigue = () => { ponAntes(p); ponPaso('datos'); }, puntos = `${n} ${n === 1 ? 'punto' : 'puntos'}`;
    return (
      <Pantalla key={paso === 'nombre' ? 'n' : 'p'} c="plena" t={z ? `Contorno de ${z.nombre}` : `Dibujar ${uno}`} cierra={vuelve} sucia={paso !== 'nombre' && p.join() !== antes.join()} aviso="Lo que has dibujado se pierde.">{(fuera) => <>
        <header><div><h1>{paso === 'nombre' ? 'Sitio del nombre' : z ? `${z.codigo} ${z.nombre}` : `Dibujar ${uno}`}</h1><p aria-live="polite">{paso === 'nombre' ? 'Toca dónde quieres que salga' : paso === 'mueve' ? 'Arrastra puntos. El claro añade otro' : cl === 'senal' ? (n ? 'Toca otra vez para corregirla' : 'Toca dónde está') : n ? `${puntos}. Toca la siguiente esquina` : cl === 'area' ? 'Toca cada esquina de la zona' : 'Toca por dónde va el vallado'}<span className="solo-o" aria-hidden="true">. Con teclado, flechas e Intro</span></p></div><button type="button" className="cierra" aria-label="Cerrar" onClick={fuera}><Ic n="x" /></button></header>
        <Mapa zonas={(zonas(s) ?? []).filter((x) => x.id !== id || paso === 'nombre')} sel={paso === 'nombre' ? id : null} encuadra={encuadre} recuerda={!z} nombre="Dibujo" {...(paso === 'nombre' && { aqui: 'pone el nombre' })} toca={paso === 'nombre' ? (_, q) => { ponEt(`${q.lat.toFixed(6)},${q.lng.toFixed(6)}`); ponPaso('datos'); } : undefined} {...(paso !== 'nombre' && { dibujo: { puntos: p, cerrado: cl === 'area', pon: (x: Puntos) => ponP(cl === 'senal' ? x.slice(-2) : x), mueve: paso === 'mueve' } })} />
        <footer className="tres-b">{paso === 'nombre' ? <button type="button" className="b2" onClick={fuera}>Cancelar</button> : <><button type="button" className="b2" onClick={fuera}>Cancelar</button>{paso === 'mueve' ? <button type="button" className="b2" disabled={p.join() === antes.join()} onClick={() => ponP(antes)}>Restaurar</button> : <button type="button" className="b2" disabled={!n} onClick={() => ponP(p.slice(0, -2))}>Quitar punto</button>}<button type="button" className="b1" disabled={n < MIN_P[cl]} onClick={sigue}><Ic n="ok" />Seguir</button></>}</footer></>}
      </Pantalla>
    );
  }
  const sucia = !va && (!z || JSON.stringify(d) !== JSON.stringify(ini) || p.join() !== z.puntos.join() || et !== z.etiqueta);
  return (
    <><Hoja t={z ? `Editar ${uno}` : `${masc ? 'Nuevo' : 'Nueva'} ${uno}`} sub={z ? `${z.codigo} ${z.nombre}` : 'Falta decir cómo se llama'} cierra={fin} sucia={sucia} pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={va} onClick={() => void guarda()}><Ic n="ok" />Guardar</button></>}>
      <div className="form">{mal[0] === 'todo' && <Nota i="alerta" k="rojo">{mal[1]}</Nota>}
        <div className="nombre-z"><Campo t="Nombre *" mal={mal[0] === 'nombre' ? mal[1] : ''}>{(i) => <input id={i} value={d.nombre} maxLength={80} autoComplete="off" aria-invalid={mal[0] === 'nombre'} onChange={(e) => pon({ nombre: e.target.value })} />}</Campo></div>
        <Campo t="Categoría">{(i) => <select id={i} value={d.categoria} onChange={(e) => pon({ categoria: e.target.value as Zona['categoria'] })}>{CATEGORIAS_Z.map((c) => <option key={c} value={c}>{CATEGORIA[c]}</option>)}</select>}</Campo>
        <Campo t="Descripción">{(i) => <textarea id={i} value={d.descripcion} maxLength={1000} onChange={(e) => pon({ descripcion: e.target.value })} />}</Campo>
        <Apt i="mapa" t="En el plano"><div className={z ? 'dos junto' : 'uno-b'}><button type="button" className="b2" onClick={() => { ponAntes(p); ponPaso(cl === 'senal' ? 'dibuja' : 'mueve'); }}><Ic n={cl === 'senal' ? 'lugar' : 'lapiz'} />{cl === 'senal' ? 'Mover' : 'Contorno'}</button>{z && <button type="button" className="b2" onClick={() => ponPaso('nombre')}><Ic n="nota" />Mover nombre</button>}</div>
          {cl === 'area' && <><div className="campo-f"><span className="rot">Relleno</span><Seg nombre="Relleno" v={d.trama} pon={(trama) => pon({ trama })} ops={Object.entries(TRAMAS) as [Zona['trama'], string][]} /></div><div className="campo-f"><span className="rot">Intensidad</span><Seg nombre="Intensidad" v={String(FUERZAS.reduce((a, b) => (Math.abs(b - d.fuerza) < Math.abs(a - d.fuerza) ? b : a)))} pon={(f) => pon({ fuerza: Number(f) })} ops={FUERZAS.map((f) => [String(f), `${f} %`] as [string, string])} /></div></>}</Apt>
        {filas.length > 0 && <Apt i="lista" t="Filas del RGS02" n={d.tramos.length || undefined}><p>La altura que se anote en estas filas pasa a esta zona.</p><div className="elige filas-z">{filas.map((f) => { const on = d.tramos.includes(f.id); return <button type="button" key={f.id} aria-pressed={on} onClick={() => pon({ tramos: on ? d.tramos.filter((x) => x !== f.id) : [...d.tramos, f.id] })}>{on && <Ic n="ok" />}{f.a}</button>; })}</div></Apt>}
        {z && <button type="button" className="b2 quita" onClick={() => ponBaja(true)}><Ic n="borrar" />Quitar del plano</button>}</div>
    </Hoja>{baja && z && <Pregunta t={`¿Quitar ${z.nombre} del plano?`} texto="Lo que se ha hecho en ella se conserva en el histórico." motivo="Motivo" b="Quitar" haz={async (motivo) => { const m = await manda('zona/baja', { id: z.id, version: z.version, motivo }, `${masc ? 'Quitado' : 'Quitada'} del plano`); if (m) di(m, 'alerta'); else { cierraHoja(); cierraHoja(); } }} cierra={() => ponBaja(false)} />}</>
  );
}
