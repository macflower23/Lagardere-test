// Técnico › Más: consultar lo de la oficina, los envíos y su cuenta.
import { deCampo } from '../marco/estructura.ts';
import { usaSalida } from '../marco/Salida.tsx';
import { ficha, puedo, useEstado } from '../../nucleo.ts';
import { Apt, Opt } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { Tema3 } from '../config/Aspecto.tsx';
import { CopiasDeSeguridad } from '../config/Copias.tsx';
import { Cuenta } from '../config/Cuenta.tsx';
import { ListaEnvios } from '../config/Envios.tsx';
import { PreferenciasAvisos } from '../config/MisAvisos.tsx';
import { UsoGratuito } from '../config/Uso.tsx';

export function Mas() {
  const s = useEstado(), plan = puedo('planificar', s), { boton, dialogo } = usaSalida();
  return (
    <><div className="hoyt"><div><h1>Más</h1><p>{s.aeropuertos[s.ap]?.nombre}</p></div></div>
      {plan ? <Opt i="lista" t="Ir a la oficina" haz={() => ve('')} />
        : <Apt i="libro" t="Consultar" c="suelto"><div className="filas"><Opt i="libro" t="Histórico" haz={() => ve('historico')} /><Opt i="barras" t="Análisis" haz={() => ve('estadisticas')} />{deCampo(ficha(s)) && <Opt i="sello" t="Partes" haz={() => ve('partes')} />}</div></Apt>}
      <Apt i="env" t="Envíos" c="suelto"><ListaEnvios /></Apt>
      <Apt i="campana" t="Notificaciones" c="suelto"><PreferenciasAvisos /></Apt>
      <Apt i="sol" t="Aspecto" c="suelto"><Tema3 /></Apt>
      <Apt i="persona" t="Tu cuenta" c="suelto"><Cuenta sinSalir /></Apt>
      {puedo('personas', s) && <><CopiasDeSeguridad /><UsoGratuito /></>}
      <div className="fin">{boton}</div>{dialogo}</>
  );
}
