// Las zonas del plano por lo que les toca. La usan la oficina (Actuaciones › Revisiones) y el técnico, los dos con el botón de medir.
import { useState } from 'react';
import { numero } from '../../../comun/dinero.ts';
import { enCorto } from '../../../comun/fechas.ts';
import { CATEGORIA, CATEGORIAS_Z, cifraZ, NIVEL, NIVELES, situa, type Nivel, type Situa, type Zona } from '../../../comun/vegetacion.ts';
import { ICONO_N } from '../../Mapa.tsx';
import { puedo, useEstado, vuelveACargar, zonas } from '../../nucleo.ts';
import { Busca, Chip, cuantos, enPuestos, Fact, Hueco, ListaLarga, llano, NoCoincide, Pil, Puestos, Total, useRecuerdo, Vacio, VentanaFiltros, Vis, type FiltroF, type Filtros } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { LISTA, type EnLista } from '../comun.tsx';
import { cuentaN } from '../plano/Plano.tsx';
import { abreZona } from '../plano/Zonas.tsx';
import { Flujo, type PasoF } from './Flujo.tsx';
import { Medir } from './Medir.tsx';
import { Caben, Cuando, Tablero, type GrupoT } from './Tablero.tsx';

const G: readonly GrupoT<Nivel>[] = NIVELES.map((k) => [k, NIVEL[k].nombre, NIVEL[k].c]);
const FLUJO: readonly PasoF[] = [
  ['Medida', 'Técnico', 'Mide la altura de la hierba en la zona.', 'Sin medir', 'gris'], ['Nivel', 'La aplicación', 'La compara con su límite y con los días que hace del último desbroce.', 'Toca ya', 'ambar'], ['Planificación', 'Oficina', 'Pone día y técnico a las que tocan antes.', 'Con día', 'viola'],
  ['Desbroce', 'Técnico', 'Marca en el plano lo que ha segado.', 'En curso', 'azul'], ['Cierre', 'La aplicación', 'La zona vuelve a empezar a contar.', 'Al día', 'verde'],
];
/** Por qué toca, en pocas palabras: la altura y su límite ya van a la derecha. */
const porque = (x: Situa) => (x.nivel === 'limite' ? `Pasa ${numero(Math.round((x.altura!.cm - x.limite) * 10) / 10)} cm` : x.motivos[0] ?? 'Sin datos');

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
      {!V.length ? (Z.length ? <NoCoincide quita={() => ponE({ ...LISTA, f: orden })} /> : puedo('planificar', s) ? <Vacio i="mapa" t="El plano está vacío" b="Ir al plano" haz={() => ve('mapa')}>Dibuja las zonas en el plano y saldrán aquí.</Vacio> : <Vacio i="mapa" t="El plano está vacío">Cuando la oficina dibuje las zonas, saldrán aquí.</Vacio>)
        : vista === 'kanban' ? <Tablero clave="revisiones" G={G} l={V} de={(z) => x(z).nivel} vuelve={clavos} ninguna="Ninguna">{(z) => <Carta key={z.id} z={z} cat mide={ponMide} />}</Tablero>
          : CATEGORIAS_Z.map((c) => { const l = V.filter((z) => z.categoria === c); return l.length > 0 && <section key={c} className="cat-z" aria-label={CATEGORIA[c]}><h2 className="tit">{CATEGORIA[c]} <em>{l.length}</em></h2><ListaLarga l={l} clave={clavos + c}>{(z) => <Carta key={z.id} z={z} mide={ponMide} />}</ListaLarga></section>; })}
      {filtra && <VentanaFiltros campos={campos} v={e.f} pon={(f) => ponE({ ...e, f })} cuenta={(f) => Z.filter((z) => pasa(z, f)).length} cierra={() => ponFiltra(false)} />}{mide && <Medir z={mide} cierra={() => ponMide(null)} />}</>
  );
}
