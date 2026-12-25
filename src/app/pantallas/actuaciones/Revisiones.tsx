// Las zonas del plano por lo que les toca. La usan la oficina (Actuaciones › Revisiones) y el técnico, los dos con el botón de medir.
import { useState } from 'react';
import { leeNumero, numero } from '../../../comun/dinero.ts';
import { enCorto } from '../../../comun/fechas.ts';
import { ALTURA, CATEGORIA, CATEGORIAS_Z, cifraZ, LABOR, NIVEL, NIVELES, situa, tituloLabor, type Nivel, type Situa, type Zona } from '../../../comun/vegetacion.ts';
import { ICONO_N } from '../../Mapa.tsx';
import { di, nuevoId, opera, puedo, useEstado, vuelveACargar, zonas } from '../../nucleo.ts';
import { Busca, Chip, cuantos, enPuestos, Fact, Formulario, Hueco, ListaLarga, llano, NoCoincide, Pil, Puestos, Total, useRecuerdo, Vacio, VentanaFiltros, Vis, type FiltroF, type Filtros } from '../../piezas.tsx';
import { LISTA, type EnLista } from '../comun.tsx';
import { cuentaN } from '../plano/Plano.tsx';
import { abreZona } from '../plano/Zonas.tsx';
import { Flujo, type PasoF } from './Flujo.tsx';
import { Caben, Cuando, Tablero, type GrupoT } from './Tablero.tsx';

const G: readonly GrupoT<Nivel>[] = NIVELES.map((k) => [k, NIVEL[k].nombre, NIVEL[k].c]);
const FLUJO: readonly PasoF[] = [
  ['Medida', 'El técnico mide la altura de la hierba en la zona.', 'ambar'], ['Nivel', 'Se compara con su límite y con los días que hace del último desbroce.', 'ambar'], ['Planificación', 'La oficina pone día y técnico a las que tocan antes.', 'azul'],
  ['Desbroce', 'El técnico marca en el plano lo que ha segado.', 'azul'], ['Al día', 'La zona vuelve a empezar a contar.', 'verde'],
];
/** Por qué toca, en pocas palabras: la altura y su límite ya van a la derecha. */
const porque = (x: Situa) => (x.nivel === 'limite' ? `Pasa ${numero(Math.round((x.altura!.cm - x.limite) * 10) / 10)} cm` : x.motivos[0] ?? 'Sin datos');

/** Apuntar la altura media de una zona. Queda en su historial y en el RGS02. */
export function Medir({ z, cierra }: { z: Zona; cierra: () => void }) {
  const s = useEstado(), limite = situa(z, s.hoy, s.cfgVeg).limite;
  const haz = async (v: Record<string, string>) => {
    const cm = leeNumero(v.cm!), id = nuevoId();
    if (cm === null || cm < 0 || cm > 500) return 'La altura no es válida';
    if (v.dia! > s.hoy) return 'No puede ser una fecha futura';
    if (!(await opera('crear', id, { modulo: 'vegetacion', titulo: tituloLabor('altura', z), descripcion: '', lugar: CATEGORIA[z.categoria], zona: z.nombre, categoria: LABOR.altura.nombre, previsto: v.dia!, hora: '', tecnicos: {}, labor: 'altura', zonaId: z.id }))) return 'No se ha podido guardar';
    await opera('responder', id, { bloque: ALTURA, valor: cm, antes: null });
    await opera('completar', id, v.dia === s.hoy ? {} : { dia: v.dia! });
    di(`${z.codigo}: ${numero(cm)} cm`, 'ok', { nombre: 'Deshacer', haz: () => void opera('baja', id, { motivo: 'Deshacer' }) });
    return '';
  };
  return <Formulario t="Altura de la vegetación" i="regla" texto={`${z.codigo} ${z.nombre}. Límite, ${limite} cm.`} b="Guardar" cierra={cierra} campos={[{ k: 'cm', t: 'Altura media, en cm', tipo: 'numero', max: 6 }, { k: 'dia', t: 'Día', tipo: 'fecha', v: s.hoy }]} haz={haz} />;
}
function Carta({ z, cat, mide }: { z: Zona; /** En el Kanban, la categoría va en la tarjeta */ cat?: boolean; mide: (z: Zona) => void }) {
  const s = useEstado(), x = situa(z, s.hoy, s.cfgVeg), va = z.clase === 'vallado', c = NIVEL[x.nivel].c, medir = !va && puedo('trabajar', s), motivo = porque(x);
  return (
    <Fact id={z.id} n={z.codigo} abre={() => abreZona(z.id)} k={c} t={z.nombre} arriba={<><Pil c={c} i={ICONO_N[x.nivel]}>{NIVEL[x.nivel].nombre}</Pil><Cuando que={va ? 'Último corte' : 'Último desbroce'} dia={x.ultimo} no="Nunca" /></>}
      chips={<Caben>{cat && <Chip i="mapa">{CATEGORIA[z.categoria]}</Chip>}<Chip i="info">{motivo}</Chip>{!va && x.m2 > 0 && !motivo.includes('%') && <Chip i="pincel">{Math.round(x.pct)} % hecho</Chip>}</Caben>}
      eur={va ? <span className="medida"><b>{cifraZ(z, z.medida).split(' ')[0]}</b> m</span> : x.altura ? <span className={`medida${x.altura.cm > x.limite ? ' t-rojo' : ''}`} title={`Medida el ${enCorto(x.altura.dia)}`}><b>{numero(x.altura.cm)}</b> de {x.limite} cm</span> : <span className="medida t-mut">Sin medir</span>}
      b={<button type="button" className="b2" aria-label={`${medir ? 'Medir' : 'Ver'} ${z.codigo}`} onClick={() => (medir ? mide(z) : abreZona(z.id))}>{medir ? 'Medir' : va ? 'Ver tramo' : 'Ver zona'}</button>} />
  );
}
const ORDENES = [['', 'Lo urgente'], ['altura', 'Altura'], ['ultimo', 'Último desbroce'], ['codigo', 'Código'], ['nombre', 'Nombre']] as const;
const porCodigo = (a: Zona, b: Zona) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true });

export function Revisiones({ tecnico = false }: { tecnico?: boolean }) {
  const s = useEstado(), Z = (zonas(s) ?? []).filter((z) => z.clase !== 'senal'), [e, ponE] = useRecuerdo<EnLista>('lista-revisiones', LISTA), [vista, ponVista] = useRecuerdo<'lista' | 'kanban'>('vista-revisiones', 'lista'), [filtra, ponFiltra] = useState(false), [mide, ponMide] = useState<Zona | null>(null);
  if (!s.zonas) return s.carga === 'error' || !s.enLinea ? <Vacio mal i="alerta" t="No se han podido cargar" b="Reintentar" haz={vuelveACargar}>Comprueba la conexión. No significa que no haya ninguna.</Vacio> : <Hueco altos={[100, ...(tecnico ? [] : [64]), 68, 58, 118, 118, 118, 118]} />;
  const x = (z: Zona) => situa(z, s.hoy, s.cfgVeg), n = cuentaN(Z, s.hoy, s.cfgVeg), celda = e.celdas[0] ?? '', q = llano(e.q.trim());
  const pasa = (z: Zona, f: Filtros = e.f) => (!celda || x(z).nivel === celda) && (!f.categoria || z.categoria === f.categoria) && (!f.altura || (f.altura === 'si') === !!x(z).altura) && (!f.nunca || !x(z).ultimo) && llano(`${z.codigo} ${z.nombre} ${CATEGORIA[z.categoria]} ${z.descripcion}`).includes(q);
  const compara: Record<string, (a: Zona, b: Zona) => number> = { altura: (a, b) => (x(b).altura?.cm ?? -1) - (x(a).altura?.cm ?? -1), ultimo: (a, b) => (x(a).ultimo ?? '').localeCompare(x(b).ultimo ?? ''), codigo: porCodigo, nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }) };
  const sentido = e.f.sentido ? -1 : 1, por = compara[e.f.orden ?? ''] ?? ((a, b) => x(b).peso - x(a).peso), V = Z.filter((z) => pasa(z)).sort((a, b) => sentido * por(a, b) || porCodigo(a, b));
  const campos: FiltroF[] = [{ k: 'categoria', t: 'Categoría', ops: [['', 'Todas'], ...CATEGORIAS_Z.filter((c) => Z.some((z) => z.categoria === c)).map((c) => [c, CATEGORIA[c]] as const)] }, { k: 'altura', t: 'Altura', ops: [['', 'Todas'], ['si', 'Con medida'], ['no', 'Sin medir']] }, { k: 'nunca', t: 'Solo las nunca desbrozadas' }, { k: 'orden', t: 'Ordenar por', ops: ORDENES, par: true, orden: true }, { k: 'sentido', t: 'Sentido', ops: [['', 'Normal'], ['1', 'Al revés']], par: true, orden: true }];
  const orden = { orden: e.f.orden ?? '', sentido: e.f.sentido ?? '' }, clavos = JSON.stringify(['rev', e, s.ap]);
  return (
    <><Total n={Z.length} t="Zonas" m={2} on={(k) => k === celda} pon={(k) => ponE({ ...e, celdas: k === celda ? [] : [k] })} limpia={() => ponE({ ...e, celdas: [] })} grupos={[{ t: 'Estados', l: G.map(([k, t, c]) => ({ k, n: n[k], t, c })) }]} />
      {!tecnico && <Flujo s="Revisión · de la altura al corte" l={FLUJO} />}
      <Busca v={e.q} pon={(t) => ponE({ ...e, q: t })} que="Buscar zona…" n={cuantos(campos, e.f)} filtros={() => ponFiltra(true)} /><Puestos l={enPuestos(campos, e.f, (f) => ponE({ ...e, f }))} todo={() => ponE({ ...e, f: orden })} />
      <Vis v={vista} pon={ponVista} ops={[['lista', 'Lista', 'lista'], ['kanban', 'Kanban', 'kanban']]} />
      <p className="sr" role="status">{V.length} {V.length === 1 ? 'zona' : 'zonas'}</p>
      {!V.length ? (Z.length ? <NoCoincide quita={() => ponE({ ...LISTA, f: orden })} /> : <Vacio i="mapa" t="El plano está vacío">Cuando la oficina dibuje las zonas, saldrán aquí.</Vacio>)
        : vista === 'kanban' ? <Tablero clave="revisiones" G={G} l={V} de={(z) => x(z).nivel} vuelve={clavos} ninguna="Ninguna">{(z) => <Carta key={z.id} z={z} cat mide={ponMide} />}</Tablero>
          : CATEGORIAS_Z.map((c) => { const l = V.filter((z) => z.categoria === c); return l.length > 0 && <section key={c} className="cat-z" aria-label={CATEGORIA[c]}><h2 className="tit">{CATEGORIA[c]} <em>{l.length}</em></h2><ListaLarga l={l} clave={clavos + c}>{(z) => <Carta key={z.id} z={z} mide={ponMide} />}</ListaLarga></section>; })}
      {filtra && <VentanaFiltros campos={campos} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => Z.filter((z) => pasa(z, f)).length} cierra={() => ponFiltra(false)} />}{mide && <Medir z={mide} cierra={() => ponMide(null)} />}</>
  );
}
