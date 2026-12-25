// Las zonas por lo que les toca. La usan la oficina (Actuaciones › Revisiones) y el técnico.
import { numero } from '../../../comun/dinero.ts';
import { enCorto } from '../../../comun/fechas.ts';
import { CATEGORIA, CATEGORIAS_Z, NIVEL, NIVELES, situa, type Nivel, type Zona } from '../../../comun/vegetacion.ts';
import { ICONO_N } from '../../Mapa.tsx';
import { useEstado, zonas } from '../../nucleo.ts';
import { Busca, Chip, Fact, Fase, HuecoPc, ListaLarga, llano, Nadie, NoCoincide, Pil, Total, useRecuerdo, Vacio, Vis } from '../../piezas.tsx';
import { LISTA, type EnLista } from '../comun.tsx';
import { cuentaN } from '../plano/Plano.tsx';
import { abreZona } from '../plano/Zonas.tsx';

const NOMBRES: Record<Nivel, string> = { limite: 'Sobre el límite', toca: 'Toca ya', pronto: 'Toca pronto', bien: 'Al día' };
export function Revisiones({ tecnico = false }: { tecnico?: boolean }) {
  const s = useEstado(), Z = (zonas(s) ?? []).filter((z) => z.clase !== 'senal'), n = cuentaN(Z, s.hoy, s.cfgVeg), [e, ponE] = useRecuerdo<EnLista>('lista-revisiones', LISTA), [vista, ponVista] = useRecuerdo<'lista' | 'kanban'>('vista-revisiones', 'lista'), [pleg, ponPleg] = useRecuerdo<string[]>('pleg-revisiones', []);
  if (!s.zonas) return <HuecoPc />;
  const f = e.celdas[0] ?? '', V = Z.filter((z) => (!f || situa(z, s.hoy, s.cfgVeg).nivel === f) && (!e.q.trim() || llano(`${z.codigo} ${z.nombre} ${CATEGORIA[z.categoria]}`).includes(llano(e.q.trim())))).sort((a, b) => situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })), cats = CATEGORIAS_Z.filter((c) => V.some((z) => z.categoria === c));
  const Carta = ({ z }: { z: Zona }) => { const x = situa(z, s.hoy, s.cfgVeg), va = z.clase === 'vallado'; return <Fact id={z.id} n={z.codigo} abre={() => abreZona(z.id)} k={NIVEL[x.nivel].c} arriba={<Pil c={NIVEL[x.nivel].c} i={ICONO_N[x.nivel]}>{NOMBRES[x.nivel]}</Pil>} t={z.nombre} chips={<><Chip i="regla">{x.motivos[0] ?? 'Sin datos'}</Chip>{!va && <Chip i="verde">Hecho {Math.round(x.pct)} %</Chip>}</>} eur={<span className="medida">{va ? `${numero(z.medida)} m` : x.altura ? `${numero(x.altura.cm)} de ${x.limite} cm` : 'Sin medir'}</span>} b={<span className="medida t-mut">{x.ultimo ? enCorto(x.ultimo) : 'Nunca'}</span>} />; };
  return (
    <><Total n={Z.length} t="Zonas" m={2} on={(k) => k === f} pon={(k) => ponE({ ...e, celdas: k === f ? [] : [k] })} limpia={() => ponE({ ...e, celdas: [] })} grupos={[{ t: 'Estados', l: NIVELES.map((k) => ({ k, n: n[k], t: NOMBRES[k], c: NIVEL[k].c })) }]} />
      <Busca v={e.q} pon={(q) => ponE({ ...e, q })} que="Buscar zona…" />{!tecnico && <Vis v={vista} pon={ponVista} ops={[['lista', 'Lista', 'lista'], ['kanban', 'Kanban', 'kanban']]} />}
      {!V.length ? (Z.length ? <NoCoincide quita={() => ponE(LISTA)} /> : <Vacio i="mapa" t="El plano está vacío">Cuando la oficina dibuje las zonas, saldrán aquí.</Vacio>)
        : vista === 'kanban' && !tecnico ? NIVELES.map((k, i) => { const l = V.filter((z) => situa(z, s.hoy, s.cfgVeg).nivel === k), ab = !pleg.includes(k); return <section key={k} aria-label={NOMBRES[k]}><Fase i={i + 1} t={NOMBRES[k]} n={l.length} k={NIVEL[k].c} abierta={ab} toca={() => ponPleg(ab ? [...pleg, k] : pleg.filter((x) => x !== k))} />{ab && (l.length ? <ListaLarga l={l} paso={3} mas={60}>{(z) => <Carta key={z.id} z={z} />}</ListaLarga> : <Nadie>Ninguna en este estado</Nadie>)}</section>; })
          : cats.map((c) => { const l = V.filter((z) => z.categoria === c); return <section key={c}><h2 className="tit">{CATEGORIA[c]} <em>{l.length}</em></h2><ListaLarga l={l}>{(z) => <Carta key={z.id} z={z} />}</ListaLarga></section>; })}</>
  );
}
