# Ensayo de migración

Copia los datos de las tres apps a la nueva y comprueba que no se pierde nada. El origen solo se lee. Se puede repetir las veces que haga falta: el mismo día y con la misma foto fija, el resultado es idéntico, y se demuestra con su huella.

El informe completo lleva datos reales, así que no está aquí. Se crea en `.local/migracion`, fuera del repositorio.

## Resultado

| | Registros |
|---|---|
| Leídos | 4.841 |
| Migrados | 2.931 |
| Unidos a otro | 224 |
| Descartados | 1.686 |
| Perdidos | 0 |

Totales que coinciden con el origen: incidencias por estado; preventivos por mes previsto y por mes de cierre; las cuatro certificaciones, al céntimo; metros desbrozados por zona y por mes, con un metro de diferencia por redondeo en dos zonas; cortes de vallado, y fotos y documentos.

Los totales de antes se cuentan sobre la copia original y los de después sobre lo que ha quedado en la base, con cálculos separados.

## Qué se descarta y por qué

| Qué | Cuántos | Motivo |
|---|---|---|
| Avisos internos de Incidencias | 810 | Mensajes de la campanilla. La app nueva crea los suyos |
| Preventivos futuros sin tocar | 222 | Los crea la serie nueva. Se comparan las fechas |
| Preventivos posteriores a la copia | 356 | Entre el 13 de agosto y el día del ensayo. En la copia nadie los tocó y no se sabe si se hicieron. Con una copia del mismo día no habrá ninguno |
| Registro de copias antiguas | 271 | Apuntes técnicos, sin trabajo dentro |
| Cuentas | 9 | No se migran contraseñas: cada persona pide acceso |
| Alturas intermedias | 7 | La app anterior guardaba cifras a medio teclear. Manda el RGS02 firmado |
| Líneas de material sin terminar | 5 | Tres sitios sin decir qué se puso, un borrador y una línea en blanco |
| Zonas asignadas que ya no existen | 3 | Apuntaban a zonas borradas |
| Otros | 3 | Un RGS03 y un aviso del día en blanco, y la posición de un técnico |

La lista uno a uno está en `descartados.csv`, junto al informe.

## Decisiones tomadas para no inventar

- Lo que no dice quién lo hizo queda como «App anterior».
- Las incidencias abiertas no tenían fecha prevista: salen «Sin fecha» y no cuentan como atrasadas.
- Lo certificado sin importe queda «Sin importe», nunca 0 €.
- «Espera de condición» no existe en la app nueva: queda pendiente, con un comentario que lo dice.
- Los límites de cloro y pH quedan vacíos hasta que alguien los confirme.
- Los pendientes de abril y mayo de 2026 quedan como «No aplica», con el motivo «Sin registro en la app anterior».
- Los posibles desbroces repetidos se conservan los dos y se listan.

## El calendario de preventivos

En 12 de las 16 series de Vigo las fechas nuevas son las que ya había. En cuatro cambian algunas: Red de distribución localizada, Ruta vial, Separador de grasas y Aparcamiento. La app anterior no tenía día fijo para los mensuales: los ponía en el día con menos trabajo de su semana. La nueva usa una regla, por ejemplo «el primer lunes». Sigue habiendo uno al mes.

El mes del cambio tiene un caso delicado. Si la regla nueva cae antes del cambio y la fecha antigua después, ese mensual no lo crearía nadie: se lleva como pendiente. Si ya se había hecho ese mes, la serie empieza en el siguiente. Se ha simulado el cambio en seis días distintos, sin huecos ni repetidos. En Ibiza, las zonas y avisos puestos para después del cambio siguen por hacer.

## Cómo se repite

```
npm run emuladores
node herramientas/migra.ts                 # foto fija nueva y carga
node herramientas/migra.ts --foto CARPETA  # repite con una foto anterior
node herramientas/migra.ts --sin-cargar    # solo transforma y cuenta
```

Lee las copias de los tres repositorios de origen, que tienen que estar junto a este. Con `COPIA_INCIDENCIAS`, `COPIA_PREVENTIVOS` y `COPIA_VEGETACION` se le dan otras.
