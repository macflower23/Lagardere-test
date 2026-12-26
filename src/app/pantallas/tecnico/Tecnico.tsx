// El marco del técnico: cabecera, pantalla y barra pegada abajo. En Vigo, cinco huecos; en Ibiza, siete.
import { useEffect, useLayoutEffect, useState } from 'react';
import { Ic, type Icono } from '../../iconos.tsx';
import { llevaFotos } from '../../Mapa.tsx';
import { ficha, puedo, useEstado } from '../../nucleo.ts';
import { Aeropuertos, Logo, recuerda, SitioParcial, sitRed, tope, usaTitulo } from '../../piezas.tsx';
import { CONSULTA, useRuta, ve, vuelveDeConsulta } from '../../ruta.ts';
import { llevaPlanos } from '../../vivo.ts';
import { Revisiones } from '../actuaciones/Revisiones.tsx';
import { FormTrabajo } from '../ficha/FormTrabajo.tsx';
import { Analisis } from '../informes/Analisis.tsx';
import { Informes } from '../informes/Informes.tsx';
import { Creando } from '../marco/Crear.tsx';
import { Prueba } from '../marco/Oficina.tsx';
import { deCampo, puedeAvisar } from '../marco/estructura.ts';
import { avisosDe, Notificaciones } from '../paneles/Notificaciones.tsx';
import { PantallaMapa } from '../plano/Plano.tsx';
import { Buscar } from './Buscar.tsx';
import { Hoy } from './Hoy.tsx';
import { Mas } from './Mas.tsx';
import { Semana } from './Semana.tsx';
import { Red, Titulo } from './Titulo.tsx';

/** Lo de la oficina que se puede consultar. Se abre desde Más, y Más sigue marcado abajo. */
const VER: Record<string, string> = { historico: 'Histórico', partes: 'Partes', documentos: 'Documentos', estadisticas: 'Análisis' };
const sitios = new Map<string, number>();
export function Tecnico() {
  const s = useEstado(), r = useRuta(), mapa = !!ficha(s)?.modulos.includes('vegetacion'), v0 = r[0] || 'hoy', mira = !CONSULTA.includes(v0) ? '' : v0 === 'partes' && !deCampo(ficha(s)) ? 'historico' : v0, v = mira || (['semana', 'buscar', 'mas'].includes(v0) || (mapa && (v0 === 'plano' || v0 === 'revisa')) ? v0 : v0 === 'envios' ? 'mas' : 'hoy'), [crea, ponCrea] = useState(false), [avisos, ponAvisos] = useState(false), avisa = puedeAvisar(s);
  useEffect(() => { if (s.enLinea && s.zonas?.length) { const t = setTimeout(() => void llevaFotos(s.zonas!), 4000); return () => clearTimeout(t); } }, [s.ap, s.enLinea, !!s.zonas?.length]);
  useEffect(() => { if (s.enLinea) void llevaPlanos(s.ap, ficha(s)?.modulos ?? []); }, [s.ap, s.enLinea, ficha(s)?.modulos.join()]);
  // «Ver», en el aviso de lo rechazado: sus envíos son una ventana de Más.
  const aEnvios = () => { recuerda('mas-ventana', 'envios'); ve('mas'); };
  useEffect(() => { if (v0 === 'envios') aEnvios(); }, [v0]);
  const sitio = `${s.ap}|${v}`, pend = s.envios.length, mal = s.envios.some((x) => x.estado === 'rechazado'), red = sitRed(s), nA = avisosDe(s).length;
  useLayoutEffect(() => { scrollTo(0, sitios.get(sitio) ?? 0); const f = () => sitios.set(sitio, scrollY); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, [sitio]);
  const B: (readonly [string, string, Icono])[] = [['hoy', 'Hoy', 'lista'], ['semana', 'Semana', 'plan'], ...(mapa ? [['plano', 'Plano', 'mapa'], ['revisa', 'Revisiones', 'regla']] as const : []), ...(avisa ? [['avisar', 'Avisar', 'mas']] as const : []), ['buscar', 'Buscar', 'buscar'], ['mas', 'Más', 'menu']];
  usaTitulo((mira && VER[mira]) || B.find(([k]) => k === v)?.[1] || '');
  return (
    <><div className={`tec${mira || (v === 'plano' && puedo('planificar', s)) ? ' ancho' : ''}`}><header className="cab"><Logo /><Aeropuertos /><Prueba /><span className="hueco" />
        {(pend > 0 || !s.enLinea) && <button type="button" className={`bdeg mal${mal ? '' : ' suave'}`} aria-label={`Envíos: ${red.t.toLowerCase()}`} onClick={aEnvios}><Ic n={red.i} />{pend > 0 && <span className={`globo${mal ? ' r' : ''}`}>{tope(pend)}</span>}</button>}
        <button type="button" className="bdeg q" aria-label={`Notificaciones, ${nA || 'ninguna'} sin ver`} onClick={() => ponAvisos(true)}><Ic n="campana" />{nA > 0 && <span className="globo">{tope(nA)}</span>}</button></header>
      <main className={`lienzo${v === 'plano' ? ' con-mapa' : ''}`} key={mira ? s.ap : sitio}><Prueba />{mira ? <><Titulo t={VER[mira]!} atras={vuelveDeConsulta} /><Red /><SitioParcial />{mira === 'estadisticas' ? <Analisis /> : <Informes k={mira} />}</> : v === 'plano' ? <><h1 className="sr">Plano</h1><PantallaMapa /></> : v === 'revisa' ? <><Titulo t="Revisiones" /><Red /><Revisiones tecnico /></> : v === 'semana' ? <Semana /> : v === 'buscar' ? <Buscar /> : v === 'mas' ? <Mas /> : <Hoy />}</main></div>
      <nav className="pegada" aria-label="Menú"><div className={B.length > 5 ? 'siete' : ''}>{B.map(([k, t, i]) => <button type="button" key={k} aria-current={v === k || (mira && k === 'mas') ? 'page' : undefined} onClick={() => (k === 'avisar' ? ponCrea(true) : ve(k))}><Ic n={i} />{t}{k === 'mas' && pend > 0 && <i className={`globo${mal ? ' r' : ''}`}>{tope(pend)}</i>}</button>)}</div></nav>
      {avisos && <Notificaciones cierra={() => ponAvisos(false)} />}{crea && <FormTrabajo avisa cierra={() => ponCrea(false)} />}<Creando /></>
  );
}
