import { useEffect, useRef, useState } from 'react';
import { direccion } from '../../fotos.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { di } from '../../nucleo.ts';
import { Opt, Pantalla, Pregunta, Seg } from '../../piezas.tsx';

export interface Adj { archivo: string; nombre: string; tipo: string }
type De = 'presupuesto' | 'albaran' | 'entrega';
export const icono = (tipo: string): Icono => (tipo.startsWith('image/') ? 'imagen' : 'doc');
export const baja = (b: Blob | string, nombre: string) => {
  const a = document.createElement('a'), u = typeof b === 'string' ? b : URL.createObjectURL(b);
  a.href = u; a.download = nombre; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  if (typeof b !== 'string') setTimeout(() => URL.revokeObjectURL(u), 60_000);
};
const trae = async (dueno: string, a: Adj, de: De) => {
  const u = await direccion(dueno, a.archivo, de), r = u ? await fetch(u).catch(() => null) : null;
  if (!r?.ok) throw new Error('No se ha podido abrir. Comprueba la conexión');
  return r.arrayBuffer();
};

/** Página a página, dibujado aquí: en muchos móviles el navegador no sabe enseñar un PDF. */
function Pdf({ b }: { b: ArrayBuffer }) {
  const caja = useRef<HTMLDivElement>(null), [n, pon] = useState(0), [mal, ponMal] = useState(false), [i, ponI] = useState(1);
  useEffect(() => {
    let vive = true, cierra = () => {};
    void (async () => {
      const [lib, w] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
      lib.GlobalWorkerOptions.workerSrc = w.default;
      const t = lib.getDocument({ data: b.slice(0) }), d = await t.promise;
      cierra = () => void t.destroy();
      if (!vive) return cierra();
      pon(d.numPages);
      for (let k = 1; k <= d.numPages && vive; k++) {
        const p = await d.getPage(k), v0 = p.getViewport({ scale: 1 }), an = Math.min(caja.current!.clientWidth, 900), v = p.getViewport({ scale: (an / v0.width) * Math.min(devicePixelRatio, 2) }), c = document.createElement('canvas');
        c.width = v.width; c.height = v.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Página ${k}`);
        caja.current!.append(c);
        await p.render({ canvas: c, viewport: v }).promise;
      }
    })().catch(() => vive && ponMal(true));
    return () => { vive = false; cierra(); };
  }, [b]);
  if (mal) return <p className="nada">Este PDF no se puede enseñar aquí. Descárgalo para abrirlo.</p>;
  return <><div className="paginas" ref={caja} tabIndex={0} onScroll={(e) => { const x = e.currentTarget, c = [...x.children] as HTMLElement[]; ponI(1 + Math.max(0, c.findLastIndex((k) => k.offsetTop - x.offsetTop <= x.scrollTop + x.clientHeight / 2))); }} />{n > 1 && <span className="cuenta-p">Página {i} de {n}</span>}</>;
}
function Tabla({ b, tipo }: { b: ArrayBuffer; tipo: string }) {
  const [l, pon] = useState<{ nombre: string; filas: string[][] }[] | null>(null), [k, ponK] = useState(0), [mal, ponMal] = useState(false);
  useEffect(() => { let v = true; import('../../hojas.ts').then((m) => m.leeHojas(new Uint8Array(b), tipo)).then((x) => v && (x.length ? pon(x) : ponMal(true)), () => v && ponMal(true)); return () => { v = false; }; }, [b]);
  if (mal) return <p className="nada">Esta hoja no se puede enseñar aquí. Descárgala para abrirla.</p>;
  if (!l) return null;
  return <>{l.length > 1 && <Seg nombre="Hojas" v={String(k)} pon={(x) => ponK(Number(x))} ops={l.map((h, i) => [String(i), h.nombre] as const)} />}
    <div className="hoja-d" tabIndex={0}><table><tbody>{l[k]!.filas.map((f, i) => <tr key={i}>{f.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div></>;
}
/** `ya`: el documento recién hecho, sin pasar por el almacén. `otra`: lo que se puede hacer con él además de descargarlo. */
export function VerDocumento({ a, dueno = '', de = 'entrega', cierra, quita, ya, otra }: { a: Adj; dueno?: string; de?: De; cierra: () => void; quita?: (() => void) | undefined; ya?: Uint8Array | undefined; otra?: { b: string; haz: () => Promise<void> } | undefined }) {
  const [b, pon] = useState<ArrayBuffer | null>(() => (ya ? (ya.slice().buffer as ArrayBuffer) : null)), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), [seguro, ponSeguro] = useState(false);
  useEffect(() => { let v = true; if (!ya) trae(dueno, a, de).then((x) => v && pon(x), (e) => v && ponMal((e as Error).message)); return () => { v = false; }; }, [a.archivo]);
  const img = a.tipo.startsWith('image/'), hoja = /spreadsheet|csv/.test(a.tipo), [url, ponUrl] = useState('');
  useEffect(() => { if (!b || !img) return; const u = URL.createObjectURL(new Blob([b], { type: a.tipo })); ponUrl(u); return () => URL.revokeObjectURL(u); }, [b]);
  return (
    <Pantalla c="camara ver docu" t={a.nombre} cierra={cierra}>{(fuera) => <>
      <p>{a.nombre}</p>
      <div className="visor">{mal ? <p className="nada">{mal}</p> : !b ? <p className="nada">Abriendo</p> : img ? url && <img src={url} alt={a.nombre} /> : a.tipo === 'application/pdf' ? <Pdf b={b} /> : hoja ? <Tabla b={b} tipo={a.tipo} /> : <p className="nada">Este tipo de archivo se abre en su programa. Descárgalo.</p>}</div>
      <div className={`pie-c${quita || otra ? ' p3' : ' p2'}`}><button type="button" onClick={fuera}>Cerrar</button><button disabled={!b} onClick={() => { baja(new Blob([b!], { type: a.tipo }), a.nombre); di('Descargado'); }}>Descargar</button>{quita ? <button onClick={() => ponSeguro(true)}>Quitar</button> : otra ? <button disabled={va} onClick={async () => { ponVa(true); await otra.haz(); ponVa(false); }}>{va ? 'Guardando' : otra.b}</button> : null}</div>
      {seguro && <Pregunta t="¿Quitar el documento?" texto="Dejará de verse. Queda anotado en el historial." b="Quitar" haz={() => { quita!(); fuera(); }} cierra={() => ponSeguro(false)} />}</>}
    </Pantalla>
  );
}
/** Lista de documentos con su botón de añadir. `fijo`: ese no se quita. */
export function Adjuntos({ l, dueno, de, sube, quita, acepta, varios = false, que }: { l: (Adj & { id: string; pie: string; fijo?: boolean })[]; dueno: string; de: De; sube?: (f: File[]) => Promise<void>; quita?: (id: string) => void; acepta?: string; varios?: boolean; que: string }) {
  const [ver, ponVer] = useState<string | null>(null), [va, ponVa] = useState(false), en = useRef<HTMLInputElement>(null), x = l.find((k) => k.id === ver);
  return (
    <>{l.map((d) => <Opt key={d.id} i={icono(d.tipo)} t={d.nombre} s={d.pie} haz={() => ponVer(d.id)} />)}
      {sube && <><input ref={en} type="file" className="oculto" tabIndex={-1} aria-hidden="true" multiple={varios} accept={acepta} onChange={async (e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (!f.length || va) return; ponVa(true); await sube(f); ponVa(false); }} />
        <button type="button" className="b2 ancho-t" disabled={va} onClick={() => en.current?.click()}><Ic n="mas" />{va ? 'Subiendo' : que}</button></>}
      {x && <VerDocumento a={x} dueno={dueno} de={de} cierra={() => ponVer(null)} quita={quita && !x.fijo ? () => quita(x.id) : undefined} />}</>
  );
}
