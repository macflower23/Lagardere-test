# Fase 1 · Auditoría de las tres apps de mantenimiento

Saidres de Trasdeza · Vigo (VGO) e Ibiza (IBZ) · 24 de diciembre de 2026

Se han revisado las versiones de prueba de **Incidencias** (VGO), **Preventivos** (VGO) y **Vegetación** (IBZ). No se ha cambiado nada en sus repositorios, bases de datos ni webs.

## 1. En cinco minutos

**Estado general.** Las tres apps cubren bien el trabajo que hay que hacer: el inventario tiene 362 funciones y casi todas merecen conservarse. Lo que falla es la base. Hoy se puede perder trabajo ya hecho sin que nadie lo note, hay documentos que dicen cosas que nadie ha registrado y los datos están poco protegidos. Son fallos de cómo guardan y quién puede entrar, así que **la decisión de hacer una app nueva es acertada**: retocar las actuales no los resolvería.

Se han encontrado 98 hallazgos: 17 críticos, 44 altos, 33 medios y 4 bajos.

### Los diez problemas que más importan

| | Problema | Qué supone en el día a día | Detalle |
|---|---|---|---|
| 1 | **Dos partes de AENA de Ibiza dicen lo que nadie registró.** El RGS01 rellena los días sin trabajo con el trabajo de otro día; el RGS02 pone siempre «Correcto». | En agosto hubo registro 5 días y el parte sale con 21, con firmas puestas. El 29 de julio había 12 tramos «Pendiente» y el parte dice «Correcto». | V-A1, V-A2 |
| 2 | **Dos personas a la vez se borran el trabajo.** Pasa en las tres apps. | Un técnico completa con foto; la oficina, con la ficha abierta de antes, cambia otra cosa y guarda: vuelve a pendiente y sin foto. | I-A1, I-A2, P-A6, V-A7 |
| 3 | **Las tres dan por guardado lo que no se ha enviado.** | Sin cobertura parece hecho. Si se cierra el navegador, se pierde. | I-A5, P-A7, V-A9 |
| 4 | **En Preventivos solo guarda el botón «Guardar preventivo».** Marcar completado sin pulsarlo, crear, mover, eliminar y cambiar la recurrencia no llegan a la base. Y después de crear o eliminar, guardar una ficha puede borrar otra. | La oficina no puede planificar y desaparecen trabajos con sus fotos. | P-A1, P-A2 |
| 5 | **La certificación puede dar un total en pantalla y otro en el PDF, y no se puede cerrar.** | Cambiar hoy el fijo o una penalización altera los meses ya emitidos. Un fijo de 0 € se convierte en el importe fijo del contrato. | I-A4, I-A8 |
| 6 | **Se puede entrar sin cuenta.** La solicitud de acceso abre una sesión que en Incidencias lee todo y en Vegetación también cambia y borra. | Con las reglas del repositorio, cualquiera con la dirección de la web ve la certificación de Vigo o vacía las zonas de Ibiza. | I-A17, V-A12 |
| 7 | **Datos privados a la vista.** Las firmas y un informe se descargan sin contraseña; el PIN está en el historial de git; las copias con datos reales, también. | Alguien puede copiar las firmas de los partes o entrar como un técnico. | C-1, C-3, I-A21 |
| 8 | **Los avisos de agua no protegen y dos límites se contradicen.** No saltan al escribir y cortan la coma decimal. | En los datos de Preventivos hay lecturas fuera de límite cerradas como completadas: cloro 1,41 y agua caliente a 29,7 °C. | P-A8, P-A9 |
| 9 | **La planificación de Preventivos se acaba en febrero de 2027** y el contador de atrasados no es real. | La app dice 67 atrasados y hay 505. Cubierta de Edificios no se ha planificado nunca. | P-A3, P-A10, P-A12 |
| 10 | **Empezar a trabajar es difícil.** PIN común, cinco fallos de cualquiera bloquean a todos y en un móvil nuevo Preventivos y Vegetación entran vacías. | Un técnico nuevo no encuentra su nombre o cree que no tiene trabajo, y no se puede demostrar quién hizo qué. | I-A20, P-A4, C-2 |

### Lo que funciona y hay que conservar

- Los cálculos básicos son correctos: superficies y longitudes de Ibiza, certificaciones de un mes completo (salvo abril en el PDF), ciclos de ubicación de Preventivos y contadores mensuales.
- Las reglas de Preventivos son las mejores de las tres: sin cuenta no se lee nada.
- Las fichas recogen bien lo que se hace en campo: 18 tipos de preventivo, 39 puestos de limpieza y 96 ayudas visuales.
- La app es ligera. Los problemas de lentitud vienen de las fotos sin reducir.

### Lo que no debería esperar a la app nueva

1. **Repasar los RGS01 y RGS02** antes de volver a entregar uno sacado de la app, y mirar los ya entregados.
2. **Saber si producción usa este mismo código.** Si es así, los problemas 1 a 7 y 9 afectan a datos reales.
3. **Quitar de la web las firmas y el informe, y cambiar el PIN.**
4. **Recuperar la copia diaria de Incidencias**, parada desde el 12 de agosto.

---

## 2. Hallazgos por gravedad

**Cómo leerlos.** La letra indica la app: **I** Incidencias, **P** Preventivos, **V** Vegetación y **C** común o comprobado en varias. Las rutas son relativas a la raíz de cada repositorio; cuando solo aparece un número de línea, es del archivo citado justo antes.

**Comprobado o sospecha.** Cada hallazgo lo dice en «Cómo comprobado». «COMPROBADO ejecutando» es la app real funcionando en local con las reglas del repositorio y datos inventados. Los recuentos y cálculos se han hecho leyendo la copia de seguridad que ya estaba en cada repositorio. «SOSPECHA» indica qué falta para confirmarlo.

**Límite importante.** Todo lo dicho sobre permisos sale de las reglas del repositorio. Las que están publicadas en Firebase no se han podido consultar (ver C-5). En Vegetación, la última versión publicada con éxito también deja a una sesión sin cuenta leer, cambiar y borrar.

**Datos en este documento.** No contiene nombres de personas, claves ni importes reales de certificación. Los importes van en un anexo aparte que no debe subirse a git.

### Lo que ya sabías: qué se confirma y qué cambia

| Punto | Resultado |
|---|---|
| Vegetación, sesión anónima | Confirmado con las reglas del repositorio |
| Incidencias, sesión anónima, técnico y cuenta antigua | Confirmado. La cuenta antigua se pone administradora en su ficha; eso no le da el rol real, pero algunas funciones de servidor se fían de la ficha |
| Preventivos, `saveD()` rechazado | Confirmado, y es peor: después de fallar, guardar otra ficha puede borrar un preventivo (P-A1) |
| Superadministrador por correo sin verificar | Confirmado en las tres (C-6) |
| Vegetación «usa transacciones en casi todo» | **Corregido:** no evitan la pérdida si dos personas tocan la misma zona o aviso, y faltan en más sitios que señales (V-A7, V-A8) |
| Certificación de varios meses | **Matizado:** la pantalla cuenta solo el mes con más días, pero el PDF suma los materiales de todos (I-A4) |
| Fijo 0 € y penalizaciones sin mes | Confirmado (I-A8) |
| Límites de agua | Confirmado (P-A9). No propongo valor |
| «Hoy» en hora UTC | Confirmado en Incidencias y Preventivos (I-A16, P-A17) |
| Copias de Incidencias paradas | Confirmado (C-4) |
| Archivos privados descargables | Confirmado en Vegetación; en las otras dos, misma configuración sin poder abrir la web (C-1) |
| PIN y bloqueo común | Confirmado, y además el límite se salta con intentos simultáneos: 300 a la vez, 300 evaluados y uno acierta (I-A19, V-A18) |
| Cloudinary firma a anónimos | Confirmado en Incidencias y Vegetación. Preventivos exige rol |
| Código sin pruebas | Confirmado (C-9) |
| Problemas de diseño | Confirmados y medidos (apartado 3) |
| «Ocho atributos de accesibilidad» | **Corregido:** no hay ninguno. Las ocho coincidencias son código sobre el rol de la cuenta |

### Índice

**Críticos (17)**

- **I-A1** Un móvil sin cobertura, al reconectar, deshace el trabajo de los demás y borra incidencias nuevas
- **I-A2** Una ficha abierta en oficina pisa lo que el técnico guardó mientras tanto
- **I-A3** Un navegador antiguo puede sustituir toda la base de datos por su copia vieja
- **I-A4** La certificación en pantalla y el PDF pueden dar totales distintos
- **I-A8** No existe «cerrar» una certificación: los meses ya emitidos cambian
- **I-A17** Cualquiera de internet puede leer todo, y cualquier técnico puede borrar todo
- **P-A1** Al guardar una ficha se puede machacar otro preventivo
- **P-A2** Casi todo lo que no es "Guardar preventivo" parece hecho y no se guarda
- **P-A3** La planificación guardada se acaba el 28-02-2027 y entonces la app se rompe
- **P-A4** En un equipo nuevo, el técnico entra y ve cero preventivos; el superadministrador ve un plan falso
- **V-A1** El RGS01 rellena los días sin trabajo con el trabajo de otro día
- **V-A2** El RGS02 imprime siempre "Correcto", aunque el técnico haya escrito otra cosa
- **V-A7** Dos personas en la misma zona, vallado o aviso: gana la última y se borra lo de la otra
- **V-A12** Sin tener cuenta se puede leer, cambiar y borrar casi todo
- **V-A13** "Eliminar usuario" no le quita el acceso
- **C-1** Las firmas y un informe de obra se descargan sin contraseña
- **C-2** En un móvil nuevo, Vegetación entra vacía

**Altos (44)**

- **I-A5** «Guardado ✓» sale aunque no se haya guardado
- **I-A6** Las fotos subidas se pierden si no se pulsa «Guardar cambios»
- **I-A7** Tras «Salir» y volver a entrar sin recargar, la app se queda congelada con datos viejos
- **I-A9** Albaranes: gana siempre quien guarda el último
- **I-A10** 69 incidencias certificadas no suman nada o no se ven
- **I-A11** Un presupuesto tiene dos estados que se contradicen, y se puede certificar sin aprobación
- **I-A12** El presupuesto no guarda ningún importe
- **I-A13** «Rechazar» borra documentos en un sitio y no rechaza en el otro
- **I-A18** Un dato escrito por un técnico puede ejecutar código en el ordenador de oficina
- **I-A19** El PIN único de los técnicos se puede adivinar y también bloquear a todos
- **I-A20** Un técnico nuevo no puede entrar desde un móvil limpio
- **I-A21** Datos reales visibles sin iniciar sesión
- **I-A22** Una cuenta de solo lectura ve botones de aprobar, y puede enviar un correo falso de «aprobado»
- **I-A23** Las cuentas actuales no tienen rol y pueden no poder guardar la certificación
- **I-A24** El técnico no puede avisar a la oficina
- **I-A25** No hay «mis trabajos de hoy»
- **P-A5** Un técnico puede ejecutar código en la sesión del superadministrador
- **P-A6** Dos personas en la misma ficha: gana la última y se pierde lo de la otra
- **P-A7** Sin cobertura parece guardado, y se pierde al cerrar
- **P-A8** Los avisos de límite no protegen
- **P-A9** Límites de agua contradictorios
- **P-A10** Los contadores no dicen lo que parece
- **P-A11** La recurrencia falla en fin de mes, festivos y cambios
- **P-A12** Preventivos que nadie genera o que se generan dos veces
- **P-A13** Los documentos salen incompletos o con cabeceras equivocadas
- **P-A14** Editar un tipo afecta a todos y puede perder configuración
- **P-A15** Una foto puede acabar en la ficha equivocada
- **V-A3** Firmas, nombres y autores fijos en todos los partes
- **V-A4** El control RGS02 completo de un día que no es "el miércoles" no sale en ningún PDF mensual
- **V-A5** Imputación de semanas y meses distinta en cada documento
- **V-A6** Los metros desbrozados se pueden contar dos veces
- **V-A8** Escrituras sin transacción: lista completa y qué se pierde
- **V-A9** Sin cobertura se pierde trabajo aunque la app diga "guardado"
- **V-A10** Observaciones que se borran solas al tocar el campo
- **V-A11** Borrar o cambiar una zona reescribe los meses ya cerrados
- **V-A14** Botones de GitHub que ejecutan cualquier orden con las claves maestras
- **V-A15** Subida de archivos abierta a cualquiera en la cuenta de fotos compartida
- **V-A16** Un dato manipulado puede ejecutar código en el navegador de la oficina
- **V-A17** La ubicación de los técnicos se guarda sin aviso propio ni plazo de borrado
- **V-A18** Un solo PIN para todos los técnicos y bloqueo que afecta a todos
- **V-A21** "Revisiones" marca todo como urgente
- **C-3** El PIN de los técnicos está escrito en el historial de git
- **C-4** Las copias de Incidencias llevan paradas desde el 12 de agosto, y ninguna app avisa si falla la suya
- **C-5** Las reglas publicadas de Vegetación probablemente no son las del repositorio

**Medios (33)**

- **I-A14** Sin IVA, sin plazos y con posibles céntimos bailando
- **I-A15** Los albaranes no entran en ningún cálculo
- **I-A16** De madrugada, la fecha es la de ayer
- **I-A26** Reabrir una incidencia puede no funcionar, y su fecha antigua se queda
- **I-A27** El historial no sirve como prueba
- **I-A28** Estadísticas que confunden
- **I-A29** Recuperar una copia dejaría a los técnicos sin acceso
- **I-A30** Datos y pantallas pesadas para mala cobertura
- **I-A31** Accesibilidad por debajo de lo pedido
- **I-A32** Automatismos de administración con mucho poder
- **P-A16** El historial no registra lo importante
- **P-A17** "Hoy" se calcula con la hora de Londres
- **P-A18** Las notificaciones funcionan a medias
- **P-A19** PIN único y accesos
- **P-A20** Salir y volver a entrar sin recargar deja la app congelada
- **P-A21** El visor ve botones que no puede usar
- **P-A22** Copia de seguridad: aviso falso y restauración incompleta
- **P-A23** Uso difícil en campo
- **V-A19** Permisos de pantalla que no coinciden con los reales
- **V-A20** Copias con datos reales en el repositorio, incompletas y difíciles de restaurar
- **V-A22** Alturas duplicadas y previsiones absurdas
- **V-A23** El RGS03 pone la fecha de hoy al mirar otro mes, y una X no avisa a nadie
- **V-A24** Asignar, marcar y deshacer no siempre hacen lo que dicen
- **V-A25** Nombres repetidos y textos corruptos en los documentos
- **V-A26** Notificaciones que no llegan
- **V-A27** Fotos mal enganchadas o sin comprobar
- **V-A28** Poco legible en campo y sin apoyo de accesibilidad
- **V-A29** Pantalla y descargas pesadas
- **C-6** Al superadministrador se le reconoce por el correo, sin exigir que esté verificado
- **C-7** Las solicitudes de acceso admiten cualquier contenido y tamaño
- **C-8** En un navegador nuevo, el técnico de Incidencias ve contadores falsos al entrar
- **C-9** Tres apps con el mismo código copiado, sin pruebas
- **C-10** No se puede instalar ni abrir sin cobertura, y las fotos se suben sin reducir

**Bajos (4)**

- **I-A33** Fallos menores
- **P-A24** Funciones a medias o sin uso
- **P-A25** Datos sueltos que habrá que limpiar al migrar
- **V-A30** Detalles que confunden


### Críticos

Se pierde trabajo, un documento oficial no dice la verdad o entra quien no debe.

#### I-A1 · Incidencias · Un móvil sin cobertura, al reconectar, deshace el trabajo de los demás y borra incidencias nuevas

- **Dónde**: `js/03-firebase.js:133-204`; `152` (copia de todo), `164` (relectura), `194` (reescritura total).
- **Qué pasa**: cada guardado, aunque sea de un solo campo, reescribe las 235 incidencias. La «relectura del servidor» no va al servidor: como la app ya está escuchando esa colección, Firebase contesta con lo que tenía en memoria. Sin cobertura, la reescritura completa queda en cola y sale al reconectar con los datos antiguos.
- **Secuencia exacta comprobada**:
  1. El técnico pierde cobertura con la app abierta, completa la nº 1 y ve «Guardado ✓».
  2. La oficina completa la nº 2 con observaciones y crea la nº 5.
  3. El móvil recupera cobertura.
  4. Resultado: la nº 1 queda completada, **la nº 2 vuelve a PENDIENTE sin observaciones y la nº 5 desaparece**. Nadie recibe aviso.
- **Otras secuencias comprobadas con la misma causa**:
  - Dos personas crean incidencias casi en el mismo instante: de 6 altas (3 rondas forzadas a la vez) **se perdieron 2**, con números distintos. El contador evita repetir número, no evita la pérdida.
  - Dos cambios en menos de medio segundo con un cambio ajeno en medio: se pierde el primero (el temporizador de `155` lo descarta).
  - Una incidencia borrada **reaparece** si otro dispositivo desactualizado guarda después. La lista de borrados (`_deletedIds`) solo vive en la memoria de quien borró (`js/10-sheets-detalle.js:198`).
- **Consecuencia**: trabajos hechos que vuelven a pendientes, avisos que desaparecen y borrados que resucitan, sin rastro de quién lo causó.
- **Cómo comprobado**: COMPROBADO ejecutando.
- **Solución en la app nueva**: un registro por incidencia con clave propia, escribir solo los campos cambiados, versión por registro comprobada en el servidor, y cola sin conexión por operación («completar la nº 1»), nunca por colección.

#### I-A2 · Incidencias · Una ficha abierta en oficina pisa lo que el técnico guardó mientras tanto

- **Dónde**: `js/10-sheets-detalle.js:8` (copia al abrir), `187-188` (guarda la copia entera con fecha de ahora).
- **Qué pasa**: 1) la oficina abre la ficha; 2) el técnico la completa con foto y observaciones; 3) la oficina cambia solo la categoría y guarda. La incidencia **vuelve a PENDIENTE, sin foto y sin observaciones**. La protección de `js/03-firebase.js:186` no actúa porque la ficha antigua lleva la hora más reciente. Los comentarios se pisan igual (`js/12-comentarios-nueva-inc.js:64-65`).
- **Consecuencia**: no hace falta mala cobertura; basta con dejar una ficha abierta unos minutos.
- **Cómo comprobado**: COMPROBADO ejecutando.
- **Solución**: guardar solo lo que esa persona ha tocado; avisar «Fulano la ha cambiado a las 10:05» si coincide el mismo campo; comentarios y fotos como elementos sueltos que se añaden.

#### I-A3 · Incidencias · Un navegador antiguo puede sustituir toda la base de datos por su copia vieja

- **Dónde**: `js/03-firebase.js:53-68`; la copia se crea en `161`.
- **Qué pasa**: al entrar, si la copia guardada en ese navegador tiene **más de 3** incidencias «trabajadas» que Firebase (4 o más), sustituye Firebase entero a los 1,5 s. No mezcla, no mira fechas y no pregunta. Basta con que se hayan borrado 4 incidencias (limpieza, duplicados) y que entre alguien con un ordenador que lleva tiempo sin usarse.
- **Comprobado**: con 3 registros actuales y una copia vieja de 8, quedaron los 8 viejos; se perdieron el dato nuevo y la incidencia creada después. El aviso dice «Firebase tenía datos vacíos», que no era cierto.
- **Relacionado**: si la colección estuviera vacía y el navegador no guarda copia con trabajo, el primer usuario que entra la rellena con **90 incidencias escritas dentro del código** (`js/03-firebase.js:113-118`, `js/00-config.js:2`). También comprobado.
- **Solución**: el navegador nunca restaura el servidor. Las restauraciones se hacen desde copias del servidor, por un administrador, con vista previa.

#### I-A4 · Incidencias · La certificación en pantalla y el PDF pueden dar totales distintos

- **Dónde**: pantalla `js/06-certificacion.js:56-80`; PDF `617-636`.
- **Qué pasa**: usan reglas diferentes.
  1. **Incidencias con material**: la pantalla cuenta las que tienen texto en «Material»; el PDF, las que alguna vez estuvieron en «Espera de material».
  2. **Materiales preventivos**: la pantalla suma solo el mes con más días; el PDF, todos los meses que toca el periodo.
- **Casos con la copia real**:

| Periodo | ¿Coinciden pantalla y PDF? | Motivo |
|---|---|---|
| Mayo, junio y julio completos | Sí | |
| Abril completo | **No, el PDF sale por debajo** | La incidencia 150, facturada, no aparece en el PDF |
| 26/06 a 25/07 | **No, el PDF sale por encima** | Repite los materiales de junio |
| 01/06 a 01/07 | **No, el PDF sale por encima** | Suma los materiales de julio por un solo día |
| Abril a julio | **No, y los dos mal** | La pantalla solo cuenta un mes; el PDF, un solo fijo |

- En julio el total cuadra, pero la pantalla lista **40** incidencias con material facturadas y el PDF solo **7**; en junio, 20 frente a 3.
- **Meses de varios**: el fijo se cobra una sola vez aunque el periodo cubra 4 meses. En empate de días gana el primer mes (`45`).
- **Último día del mes**: el PDF calcula mal el final de mes (`628`, un día menos con hora española); si el periodo empieza el último día de un mes, los materiales de ese mes no salen. Comprobado con el 31/07.
- **Consecuencia**: se puede enviar un PDF que no coincide con lo revisado, cobrar de menos (abril) o cobrar dos veces un material.
- **Cómo comprobado**: COMPROBADO ejecutando con la copia y recalculado aparte en céntimos.
- **Solución**: un único cálculo para pantalla, PDF y estadísticas; certificar por mes contractual explícito, no por rango libre; cada línea pertenece a una sola certificación.

#### I-A8 · Incidencias · No existe «cerrar» una certificación: los meses ya emitidos cambian

- **Dónde**: `js/06-certificacion.js:576-761` (el PDF se genera al vuelo y no se guarda nada), `765-800` (fijo y penalizaciones únicos), `803-807` (número de certificación y datos únicos).
- **Qué pasa si se cambia algo después de certificar**:

| Cambio | ¿Altera un mes ya certificado? |
|---|---|
| Precio en el Listado (catálogo) | **No**: cada mes guarda copia de nombre y precio (`1011-1012`). Comprobado |
| Precio o cantidad en la línea de ese mes | **Sí** |
| Importe fijo | **Sí, todos los meses**. No se puede poner 0: se convierte en el importe fijo (`14`, `578`, `768`). Comprobado |
| Penalización | **Sí, todos los meses**. Una de 500 € pensada para julio también resta en junio. Comprobado |
| Importe de obra menor, marca de Obra Menor, mes o casilla «Facturada» | **Sí**. Comprobado los dos primeros |
| Borrar una incidencia facturada | **Sí**, desaparece sin aviso especial |
| Nº de certificación, expediente, empresa, cliente | Reimprimir junio saldría con el número de julio |

- El periodo es **común a todos** (`564`): si otra persona lo cambia, tu pantalla no se refresca (`94-107`) pero tu PDF sale con el periodo nuevo.
- **Consecuencia**: no se puede demostrar qué se envió a AENA cada mes ni saber qué cambió.
- **Cómo comprobado**: COMPROBADO ejecutando y leyendo.
- **Solución**: certificación mensual con estados borrador → emitida → cerrada; al emitir se congelan líneas, precios, datos y PDF. Corregir exige una regularización en el mes siguiente o reabrir con motivo y permiso.

#### I-A17 · Incidencias · Cualquiera de internet puede leer todo, y cualquier técnico puede borrar todo

- **Dónde**: `database.rules.json` (`inc`, `certif`, `albaranes`, `tecs`: basta con tener sesión); sesión anónima usada en `js/15-solicitudes.js:30`; alta de cuentas desde el navegador en `js/13-auth-privada.js:144`.
- **Qué pasa**, comprobado con las reglas del repo:

| Quién | Incidencias, certificación, albaranes | Usuarios | Escritura |
|---|---|---|---|
| Sesión anónima | **Lee todo** | No | Solo solicitudes, con cualquier contenido |
| Cuenta creada por un desconocido | **Lee todo** | No | Solicitudes |
| Técnico (PIN) | Lee todo, incluidos precios y NIF | No | **Puede borrar toda la colección de incidencias**, el contador y los avisos de otros |
| Solo lectura | Lee todo | Lee correos | No |
| Cuenta sin rol asignado | Lee todo | **Da de alta o borra usuarios** y cambia el PIN | Incidencias y albaranes sí, certificación no |
| Administración | Lee todo | **Borra a otros administradores** (salvo al superadministrador) | Todo |

- Un usuario «eliminado» conserva su cuenta y, por tanto, la lectura. Las «secciones visibles» solo esconden pestañas. No hay ninguna validación de contenido.
- **Falta por confirmar**: que el proyecto en la nube tenga activas las sesiones anónimas y el registro. La app los necesita para funcionar, así que es lo esperable.
- **Cómo comprobado**: COMPROBADO ejecutando en emulador.
- **Solución**: permiso por persona, rol y aeropuerto; lectura mínima; validación por campo; altas solo desde el servidor; borrado con papelera.

#### P-A1 · Preventivos · Al guardar una ficha se puede machacar otro preventivo

- **Dónde:** `js/05-ficha.js:1362-1369` (usa como clave la posición en la lista del dispositivo). La lista se desplaza en `js/06-tipos.js:683` (crear añade delante), `js/05-ficha.js:1494` y `1504` (eliminar), `1548` (cambiar recurrencia), `js/02-generador.js:2-41` (limpieza de duplicados) y `js/02-generador.js:254` (plan inventado).
- **Qué pasa:** la ficha se escribe en la casilla número N de la base, siendo N el puesto que ocupa en la pantalla de quien guarda. Si su lista no está exactamente en el mismo orden que la base, cae en la casilla de otro.
- **Cuándo ocurre exactamente:**
  1. Tras **crear** un preventivo que la base rechaza. La lista local queda corrida tantos puestos como ocurrencias creadas. Cada ficha guardada después cae en la casilla siguiente. Probado: al guardar el ACS del 24-12 desapareció el Solar del 24-12 y el ACS quedó dos veces con el mismo id.
  2. Tras **eliminar** uno. Las fichas posteriores caen una casilla antes. Probado: al guardar el Solar del 24-12 desapareció el ACS del 24-12.
  3. Al **abrir y guardar el recién creado**. Cae en la casilla 0 y borra lo que haya. Probado: desapareció el "Aparcamiento" anual del 26-08-2026.
  4. **Superadministrador en un ordenador nuevo**: ve 551 preventivos inventados y todos pendientes. Al guardar cualquiera, borra el real de esa casilla. Probado: desapareció un Solar del 25-09-2026.
  5. Cambiar recurrencia o eliminar recurrencia: mismo mecanismo (quitan filas intermedias).
  6. Dos equipos que guardan fichas **generadas localmente** (posteriores a feb. 2027): ambos usan casillas que la base aún no tiene, y pueden elegir la misma. Por lectura, no probado con dos equipos a la vez.
  - No ocurre si solo se abre, se rellena y se guarda en una sesión recién cargada: ahí el orden coincide.
- **Consecuencia en el trabajo diario:** se pierde un trabajo hecho, con sus fotos y mediciones, sin ningún aviso. Quien guarda no ve nada raro.
- **Cómo comprobado:** COMPROBADO ejecutando (casos 1 a 4). COMPROBADO leyendo (5 y 6).
- **Solución en la app nueva:** cada preventivo con clave propia e inmutable; guardar solo los campos cambiados; el servidor rechaza si la ficha cambió desde que se abrió.

#### P-A2 · Preventivos · Casi todo lo que no es "Guardar preventivo" parece hecho y no se guarda

- **Dónde:** `js/01-firebase.js:166` y `js/06-tipos.js:695` reescriben la lista entera; `database.rules.json` solo permite escribir preventivos uno a uno.
- **Qué pasa:** la base lo rechaza para todos, incluido el superadministrador. **La pantalla se queda como si hubiera ido bien.** El motivo: la app ignora durante unos segundos lo que le devuelve la base (`js/01-firebase.js:9-57`) y ahí se pierde la corrección. Al recargar, todo vuelve a su sitio.

| Acción en pantalla | Función | Qué avisos ve | Qué queda en su pantalla |
|---|---|---|---|
| Tocar Pendiente / Completado / Pend. aprobación / N/A | `js/05-ficha.js:1288` | "Error al guardar — reintenta" (2,5 s) | Queda con el estado nuevo |
| Arrastrar a otro día | `js/06-tipos.js:17` | "Error al guardar — reintenta" | Queda en el día nuevo |
| + Crear preventivo | `js/06-tipos.js:695` | "❌ Error Firebase: PERMISSION_DENIED…" | Aparece creado |
| Eliminar este | `js/05-ficha.js:1496` | "Eliminado" y luego el error | Desaparece |
| Eliminar toda la recurrencia | `js/05-ficha.js:1510` | "Recurrencia eliminada ✓" y luego el error | Desaparecen todos |
| Guardar recurrencia | `js/05-ficha.js:1587` | "Recurrencia actualizada (78 nuevas) ✓" y luego el error | Aparecen las nuevas |
| Cambiar el título de un tipo | `js/05-ficha.js:1739` | "Título actualizado en 25 preventivo(s) ✓" y luego el error | Cambiado. El tipo sí se guarda; los registros no |
| Abrir la app (nadie toca nada) | `js/01-firebase.js:69-100` | "Error al guardar — reintenta" a los 3 s, en cada carga | 312 preventivos que solo existen en ese equipo |

  Automatismos que también dependen de esto: generar los que faltan, quitar mensuales duplicados, reasignar mensuales, plan inicial y las tres normalizaciones de nombre y periodicidad (`js/01-firebase.js:180-222`). `regenerarTodo` también, pero ningún botón la llama.
- **Consecuencia:** un técnico que toca "Completado" y cierra con la X se va convencido de haberlo cerrado, y la oficina lo ve pendiente. La oficina no puede planificar.
- **Matiz:** si después de tocar "Completado" pulsa "Guardar preventivo", sí se guarda (probado).
- **Aviso:** no basta con abrir la regla. `crearPrev` no tiene ninguna protección: un equipo con la lista vacía sustituiría los 929 registros por uno. COMPROBADO leyendo.
- **Cómo comprobado:** COMPROBADO ejecutando, acción por acción, comparando la base antes y después.
- **Solución en la app nueva:** una operación por registro; la pantalla solo da por hecho lo que la base confirma, y distingue "pendiente de enviar" de "guardado".

#### P-A3 · Preventivos · La planificación guardada se acaba el 28-02-2027 y entonces la app se rompe

- **Dónde:** `js/02-generador.js:60-251` (genera hasta 6 meses vista, pero en local) y `js/05-ficha.js:1369`.
- **Qué pasa:** diarios, semanales y los cuatro mensuales automáticos llegan a feb. 2027. En marzo de 2027 quedan 4 registros y después entre 1 y 4 al mes. Cada equipo genera el resto por su cuenta y no puede guardarlo. Si alguien guarda una de esas fichas, se escribe en una casilla más allá del final y deja **huecos**.
- **Consecuencia:** simulado quitando las fechas posteriores al 20-12-2026: tras guardar una sola ficha, en el segundo equipo las fichas situadas después del hueco **no se abren** (error interno, sin mensaje). Los técnicos verán esas fechas en "Próx. 3 semanas" desde la semana del 8-02-2027; la oficina ya puede abrirlas hoy en Histórico.
- **Lo que hay más allá:** Limpieza Plataforma hasta 26-06-2028, Depósito de agua hasta 19-06-2028, Juegos P10 hasta 28-07-2028, Colector y Aparcamiento hasta 28-08-2028. Terminan sin aviso.
- **Cómo comprobado:** COMPROBADO con datos (fechas) y COMPROBADO ejecutando (rotura, simulada).
- **Solución en la app nueva:** la planificación la genera el servidor, una sola vez y para todos, con horizonte continuo y aviso si una serie se queda sin fechas.

#### P-A4 · Preventivos · En un equipo nuevo, el técnico entra y ve cero preventivos; el superadministrador ve un plan falso

- **Dónde:** `js/01-firebase.js:9` (pide los datos antes de tener sesión), `js/07-navegacion.js:24-45` y `js/08-auth.js:12-19` (no los vuelve a pedir al entrar), `js/06-tipos.js:717`.
- **Qué pasa:** la base rechaza la primera petición porque aún no hay sesión, y no hay una segunda. El técnico ve "Sin preventivos en este periodo". El superadministrador ve los 551 inventados del caso 4 anterior.
- **Consecuencia:** el primer día con móvil nuevo parece que no hay trabajo. Se arregla recargando y volviendo a entrar, cosa que nadie explica.
- **Relacionado:** la lista de nombres del acceso sale del código, no de la base (`js/00-config.js:393`). Ofrece 4 nombres y en la base hay 5: solo 3 coinciden. Dos técnicos no se encuentran en un móvil nuevo, y el cuarto nombre recibe siempre "PIN incorrecto" y gasta intentos del bloqueo común.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos.
- **Solución en la app nueva:** cargar datos después de confirmar la sesión, mantener la sesión al recargar y distinguir "no hay trabajo" de "no se ha podido cargar".

#### V-A1 · Vegetación · El RGS01 rellena los días sin trabajo con el trabajo de otro día

- **Dónde:** `js/19-rgs01.js:10-21` y `:27-43`.
- **Qué pasa:** si un día no tiene desbroce ni corte registrado, el parte copia el del último día que sí lo tuvo, buscando hasta 730 días atrás. Lo hace también con festivos y con fechas futuras. Todas las filas salen como "P" (preventiva), con el mismo texto de actuación y con las firmas ya puestas. Un comentario del código indica que es a propósito, para parecerse al PDF habitual de AENA.
- **Consecuencia en el trabajo diario:** se entrega a AENA un registro firmado con trabajos que no se hicieron ese día. Es el mayor riesgo del módulo.

| Mes (copia real) | Laborables | Con registro real | Filas rellenas en el parte |
|---|---|---|---|
| Julio 2026 | 23 | 17 | 23 |
| Agosto 2026 | 21 | 5 | 21 ("TRAMO 1" cada día desde el 10/8) |
| Septiembre 2026 | 22 | 0 | 22 |
| Diciembre 2026 | 23 | 0 | 23 (incluye 24, 25 y 1 de enero) |
| Febrero 2027 (futuro) | 20 | 0 | 20 |

- **Cómo comprobado:** COMPROBADO ejecutando dos veces por separado, con las mismas cifras.
- **Solución en la app nueva:** el parte solo lista trabajo registrado ese día. Un día sin trabajo sale como "Sin actuación" o no sale. No se puede generar un mes futuro ni firmar un parte sin revisarlo.

#### V-A2 · Vegetación · El RGS02 imprime siempre "Correcto", aunque el técnico haya escrito otra cosa

- **Dónde:** `js/17-hoy.js:1059`.
- **Qué pasa:** la columna Estado es un texto fijo. Lo que el técnico escribe se guarda, pero no llega al documento.
- **Consecuencia en el trabajo diario:** el 29/07/2026 el técnico anotó "Pendiente cortar franja de pista" en 12 tramos. El PDF de julio sale con 48 "Correcto" y ningún pendiente, firmado. Si AENA lo inspecciona, el parte contradice el terreno y la propia app.
- **Cómo comprobado:** COMPROBADO con datos y ejecutando la generación del PDF de julio.
- **Solución en la app nueva:** imprimir el estado real. Estado con lista cerrada (Correcto / Pendiente / No revisado) y observación aparte; lo vacío sale vacío y bloquea la firma.

#### V-A7 · Vegetación · Dos personas en la misma zona, vallado o aviso: gana la última y se borra lo de la otra

- **Dónde:** `js/02-firebase-init.js:51-76` (mezcla), usada por `saveAvisos` `js/02-firebase-init.js:216`, `saveZonas` `js/02-firebase-init.js:223`, `saveVallados` `js/02-firebase-init.js:245`; ficha de aviso `js/09-avisos.js:105` y `js/09-avisos.js:165-196`.
- **Qué pasa:** la app compara zona a zona (o aviso a aviso) y guarda la ficha entera, no lo que ha cambiado. En la simulación, dos técnicos pintan 20 cuadros distintos cada uno en la misma zona: queda uno solo, 7.726 m² de 15.452. Un comentario de una persona y un cambio de estado de otra en el mismo aviso: el comentario desaparece. Si tocan avisos distintos no se pierde nada.
- **Consecuencia en el trabajo diario:** se pierde media jornada de desbroce sin ningún mensaje. Con cobertura el riesgo dura alrededor de un segundo; sin cobertura, todos los minutos que se tarde en recuperarla; en la ficha de un aviso, todo el rato que esté abierta.
- **Cómo comprobado:** COMPROBADO ejecutando (dos clientes simulados que aún no han recibido el cambio del otro).
- **Solución en la app nueva:** cada registro, medida, comentario y foto se añade como dato propio. Las fichas se guardan por campo y avisan si otro las cambió.

#### V-A12 · Vegetación · Sin tener cuenta se puede leer, cambiar y borrar casi todo

- **Dónde:** `database.rules.json` (avisos, zonas, vallados, señales, planificacionDiaria, rgs03Mensual, controlVegVinculos y contadores); la puerta es "Solicitar acceso", que abre una sesión anónima (`js/03-auth-roles.js:368-391`).
- **Qué pasa:** las reglas piden "tener sesión y no ser visor". Una sesión anónima cumple las dos cosas. Resultado de evaluar las reglas (L leer, E escribir):

| Datos | Sin sesión | Anónimo | Técnico | Visor | Administrador |
|---|---|---|---|---|---|
| Avisos, zonas, vallados, señales, planificación diaria, RGS03, vínculos, contadores | — | **L E** | L E | L | L E |
| Ubicaciones de técnicos | — | **E** | L (de todos) E | — | L E |
| Notificaciones de otros | — | **E** | E | — | E |
| Lista de técnicos | **L** | L | L | L | L E |
| Usuarios y solicitudes completos | — | — | — | **L** | L y E (cualquier administrador) |
| PIN de técnicos | — | — | — | — | E (cualquier administrador) |

- **Consecuencia:** cualquiera con la dirección de la web puede vaciar zonas y partes o falsear la posición de un técnico.
- **Cómo comprobado:** COMPROBADO ejecutando las expresiones del archivo de reglas del repositorio. Repetido en el emulador de Firebase con el mismo resultado. Las reglas publicadas no se han podido consultar (C-5).
- **Solución en la app nueva:** acceso solo con rol asignado y por aeropuerto, comprobado en servidor. La solicitud de acceso no abre sesión de base de datos.

#### V-A13 · Vegetación · "Eliminar usuario" no le quita el acceso

- **Dónde:** `js/04-usuarios-tecnicos.js:141-153`, `js/03-auth-roles.js:10-31`, y reglas.
- **Qué pasa:** solo se borra su ficha. La cuenta y su rol siguen activos: puede volver a entrar y, si no tiene rol asignado, la app lo trata como administrador. Las reglas le siguen dejando escribir zonas, avisos y partes. Borrar un técnico o cambiar el PIN tampoco cierra las sesiones abiertas.
- **Consecuencia:** alguien que deja la empresa conserva el acceso.
- **Cómo comprobado:** COMPROBADO leyendo.
- **Solución en la app nueva:** la baja desactiva la cuenta y cierra sus sesiones. Sin rol, sin acceso.

#### C-1 · Común · Las firmas y un informe de obra se descargan sin contraseña

- **App:** Vegetación (comprobado). Incidencias y Preventivos tienen la misma configuración.
- **Dónde:** `netlify.toml:2` en las tres apps (`publish = "."`): se publica el repositorio entero, no solo la app.
- **Qué pasa:** en la web de prueba de Vegetación se descargan sin iniciar sesión las dos imágenes de firma, un informe mensual en Word de 44 MB, el archivo de reglas de seguridad, el código de las funciones de servidor y las librerías (hay 4.949 archivos de `node_modules` en git).
- **Consecuencia en el trabajo diario:** cualquiera puede copiar las firmas que se ponen en los partes de AENA.
- **Cómo comprobado:** COMPROBADO pidiendo solo las cabeceras de esos archivos a la web de prueba (responden 200; no se han descargado). La carpeta de copias sí está bloqueada (404). En Incidencias y Preventivos es SOSPECHA: la configuración es igual, pero la red de esta sesión no permite abrir sus webs.
- **Solución en la app nueva:** publicar solo la carpeta compilada. Firmas y documentos, en almacenamiento privado y entregados solo a quien tenga permiso.

#### C-2 · Común · En un móvil nuevo, Vegetación entra vacía

- **App:** Vegetación. En Preventivos ocurre lo mismo (P-A4). Incidencias no tiene este fallo.
- **Dónde:** `js/02-firebase-init.js:113-133`: pide los datos antes de tener sesión, la base lo rechaza y no los vuelve a pedir.
- **Qué pasa:** primera entrada en un navegador limpio: 0 zonas y 0 avisos. Al recargar y volver a entrar aparecen todos.
- **Consecuencia en el trabajo diario:** el técnico cree que hoy no hay trabajo.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** cargar después de confirmar la sesión y distinguir «no hay trabajo» de «no se ha podido cargar».

### Altos

Provoca errores en el trabajo normal o deja una puerta abierta.

#### I-A5 · Incidencias · «Guardado ✓» sale aunque no se haya guardado

- **Dónde**: `js/10-sheets-detalle.js:189`; `js/03-firebase.js:142-150` (bloqueos sin aviso), `194` (sin control de error), `js/17-navegacion.js` → `cleanupListeners` (cancela el guardado pendiente).
- **Qué pasa** (todo comprobado): el mensaje sale antes de escribir, con medio segundo de espera. **Se pierde el cambio** si en ese medio segundo se pulsa «Salir» o se cierra la pestaña; si los datos aún no han cargado (arranque lento); o si la cuenta es de solo lectura. Un rechazo del servidor tampoco se muestra.
- **Consecuencia**: el técnico marca, ve el visto bueno, cierra y se va. El trabajo no consta.
- **Solución**: estado visible por registro: «guardando», «pendiente de cobertura», «guardado» (confirmado por el servidor) o «error, reintentar». Los pendientes sobreviven al cierre de la app.

#### I-A6 · Incidencias · Las fotos subidas se pierden si no se pulsa «Guardar cambios»

- **Dónde**: `js/11-fotos.js:306` (solo en el formulario), `js/10-sheets-detalle.js:117` (tocar fuera cierra sin preguntar). Igual en PDF de presupuesto y pedidos (`373`, `415`, `523`).
- **Qué pasa**: sale «Foto añadida ✓», se toca fuera de la ficha y no queda nada. En presupuestos es peor: **se avisa a todos** de «Pendiente de administración» aunque el PDF no se haya guardado (`419`). Al subir varias, si falla una se descartan todas (`305`).
- **Dato**: 106 de 184 completadas (58 %) no tienen foto. No se puede saber cuántas se deben a esto.
- **Cómo comprobado**: COMPROBADO ejecutando (con la subida simulada) y con datos.
- **Solución**: la foto se guarda sola al hacerla, con cola sin conexión y miniatura con su estado; reducir tamaño antes de subir; botón que abra la cámara.

#### I-A7 · Incidencias · Tras «Salir» y volver a entrar sin recargar, la app se queda congelada con datos viejos

- **Dónde**: `js/03-firebase.js:44-46` (las escuchas se montan una sola vez), `js/17-navegacion.js` → `cleanupListeners`/`logout`.
- **Qué pasa**: incidencias, certificación y albaranes dejan de actualizarse, pero la pantalla sigue diciendo «Sincronizado con la nube». Al tocar cualquier albarán se reescriben los viejos: en la prueba se deshizo el título que había puesto otra persona.
- **Consecuencia**: típico en un ordenador o móvil compartido entre turnos.
- **Cómo comprobado**: COMPROBADO ejecutando.
- **Solución**: suscripciones ligadas a la sesión e indicador real de conexión con hora del último dato.

#### I-A9 · Incidencias · Albaranes: gana siempre quien guarda el último

- **Dónde**: `js/07-albaranes.js:255-277`, en especial `270` (del servidor solo recoge los que faltan, nunca los modificados).
- **Qué pasa**: comprobado: una persona asocia una incidencia y otra, desactualizada, cambia el título; la asociación se pierde. No hay ni la comparación de fechas de las incidencias.
- **Solución**: la misma que I-A1.

#### I-A10 · Incidencias · 69 incidencias certificadas no suman nada o no se ven

- **Dónde**: `js/06-certificacion.js:144-150` (el importe solo se puede escribir en obra menor), `55-58`.
- **Qué pasa**: en «Incidencias con material» no hay casilla de importe. De 69 facturadas que no son obra menor, **68 están sin importe**; la única con importe (nº 150) es la que falta en el PDF. El coste se mete aparte, a mano, como material del mes, sin relación con la incidencia. La nº 87 está facturada sin material ni obra menor: no aparece en ningún capítulo.
- **Consecuencia**: el PDF presenta incidencias a 0,00 € y no se puede justificar en qué incidencia se gastó cada material.
- **Cómo comprobado**: COMPROBADO con datos.
- **Solución**: líneas de material con cantidad y precio dentro de cada incidencia o preventivo, que suban solas a la certificación.

#### I-A11 · Incidencias · Un presupuesto tiene dos estados que se contradicen, y se puede certificar sin aprobación

- **Dónde**: `js/14-notificaciones.js:181-192` (el estado puesto a mano manda sobre el real), `js/08-informe-albaranes.js:93-154` (la pestaña usa el real), `297-333` (salto directo).
- **Qué pasa**:
  - El detalle, la tarjeta y Certificación enseñan un estado; la pestaña Presupuestos, otro. En la copia, 5 fichas tienen estado manual y **3 se contradicen**: 236 («aprobado» en ficha, sin aprobación real), 163 («aprobado AENA» sin PDF ni aprobación) y 115 («pendiente» en ficha, aprobado en pestaña).
  - Desde el selector se marca «Aprobado AENA» **sin PDF, sin margen, sin aprobación interna y sin confirmar**. Comprobado.
  - Obras menores ya certificadas sin aprobación AENA registrada: **236 y 120**; la 163 solo tiene la marca manual.
  - La 82 está certificada en abril con fecha de resolución 26/06.
  - Al revés: la 193 está aprobada por AENA y ejecutada, pero sin importe, sin marcar obra menor y sin certificar.
  - Los avisos de aprobar o rechazar dicen «Project Manager», pero lo puede hacer cualquier cuenta de administración.
- **Consecuencia**: no hay una respuesta fiable a «¿esto está aprobado?».
- **Cómo comprobado**: COMPROBADO ejecutando y con datos.
- **Solución**: un solo estado calculado a partir de hechos (oferta, presupuesto, aprobación interna, aprobación AENA con fecha, persona y documento) y no dejar certificar sin aprobación, salvo excepción justificada.

#### I-A12 · Incidencias · El presupuesto no guarda ningún importe

- **Dónde**: `js/08-informe-albaranes.js:170`, `336-347`. El campo se llama `importePresup`, pero en pantalla es «% Margen».
- **Qué pasa**: es texto libre. En la copia hay «20», «30», «50», «100», «Excel» y «EXCEL». El importe se escribe aparte en Certificación, sin comparación con lo aprobado. Es requisito para avanzar: poner cualquier texto cuenta como margen.
- **Dato**: hay 4 obras menores con importe y sin certificar (importe en el anexo; 75, 80, 89 y 117), todas con aprobación interna y sin la de AENA; otras 12 obras menores no certificadas no tienen importe.
- **Solución**: importe de subcontrata, margen numérico e importe de venta; el importe aprobado pasa solo a la certificación.

#### I-A13 · Incidencias · «Rechazar» borra documentos en un sitio y no rechaza en el otro

- **Dónde**: `js/08-informe-albaranes.js:392-410` frente a `js/11-fotos.js:496` y `582-591`.
- **Qué pasa**: desde la pestaña, rechazar **elimina las ofertas de subcontrata y el margen**, conserva el PDF propio y avisa a todos. Desde la ficha, «No OK — Rechazar» solo retira una aprobación que no existía: el presupuesto sigue igual y no se pide motivo. Comprobado en ambos.
- Varias acciones no anotan la hora del cambio (`js/08-informe-albaranes.js:300-323`, `396-403`, `417-420`; `js/11-fotos.js:585`, `597`), así que la protección contra ediciones simultáneas no las ve.
- **Solución**: una sola acción de rechazo con motivo obligatorio, sin borrar versiones anteriores.

#### I-A18 · Incidencias · Un dato escrito por un técnico puede ejecutar código en el ordenador de oficina

- **Dónde**: fechas pintadas sin proteger: `js/04-utils-render.js:271`; `js/05-estadisticas.js:55,92,165,187,208`; `js/06-certificacion.js:110,117,241`; `js/07-albaranes.js:121`; `js/08-informe-albaranes.js:171,176`; `js/09-exportar-pdf.js:27-28`; `js/10-sheets-detalle.js:121`; `js/11-fotos.js:321,341,437`.
- **Qué pasa**: comprobado: una fecha manipulada desde la sesión de un técnico ejecutó código en la sesión de oficina, con sus permisos. Lo mismo ocurre con el identificador de la incidencia. Textos, ubicaciones y comentarios sí están protegidos.
- **Además**: el visor usa versiones antiguas de lectores de PDF (3.11.174, afectada por CVE-2024-4367: un PDF preparado puede ejecutar código) y de Excel (0.18.5, con CVE-2023-30533 y CVE-2024-22363), `js/11-fotos.js:118,191`. Se abren documentos de terceros. Esto último: COMPROBADO leyendo la versión; no se ha probado un archivo malicioso.
- **Solución**: componentes que protegen el texto por defecto, validación en servidor, librerías al día y política de contenido.

#### I-A19 · Incidencias · El PIN único de los técnicos se puede adivinar y también bloquear a todos

- **Dónde**: `netlify/functions/check-pin.mjs:27-41`, `js/17-navegacion.js:17`.
- **Qué pasa** (comprobado con la función real y base simulada):
  - 200 intentos lanzados a la vez se evaluaron todos y uno acertó: el límite de 5 no frena peticiones simultáneas.
  - 5 fallos de cualquiera bloquean **a todos los técnicos** 5 minutos. Después, **un solo fallo** vuelve a bloquear otros 5, porque la cuenta no se reinicia.
  - Durante el bloqueo la app dice «PIN incorrecto» aunque sea correcto.
  - El PIN es el mismo para todos: cualquiera puede entrar con el nombre de un compañero y el historial deja de ser prueba.
- **Solución**: acceso individual, con PIN propio o dispositivo autorizado, límite por persona y mensaje claro.

#### I-A20 · Incidencias · Un técnico nuevo no puede entrar desde un móvil limpio

- **Dónde**: `js/04-utils-render.js:109`, `js/01-state.js:9`, `js/00-config.js:36`, `js/03-firebase.js:44-46,93`.
- **Qué pasa**: la lista de nombres del acceso sale del código hasta que alguien inicia sesión. En la copia, **2 técnicos dados de alta no aparecen** y 1 dado de baja sí.
- **Consecuencia**: añadir un técnico en Configuración no basta; hoy solo entra si otra persona ha entrado antes en ese navegador.
- **Cómo comprobado**: COMPROBADO ejecutando y con datos.
- **Solución**: identificación propia, sin lista pública de nombres.

#### I-A21 · Incidencias · Datos reales visibles sin iniciar sesión

- **Dónde**: `js/00-config.js:2` y `36`.
- **Qué pasa**: el código que descarga cualquier visitante contiene 90 incidencias reales y los nombres completos de 4 técnicos. Además las copias diarias, con correos de usuarios y datos de facturación, se guardan en el propio repositorio (`netlify/functions/lib/github.mjs:16`). Aunque se conserven solo 20, el historial de git las guarda todas.
- **Cómo comprobado**: COMPROBADO leyendo.
- **Solución**: ningún dato en el código; copias cifradas en almacenamiento privado con caducidad.

#### I-A22 · Incidencias · Una cuenta de solo lectura ve botones de aprobar, y puede enviar un correo falso de «aprobado»

- **Dónde**: `js/08-informe-albaranes.js:201-226`, `349-356`; `js/14-notificaciones.js:7-12`; `js/04-utils-render.js:132`; `js/10-sheets-detalle.js:150`; `js/07-albaranes.js:21`.
- **Qué pasa**: comprobado: el visor pulsa «OK — Aprobar». La base de datos no cambia, pero su pantalla dice «Presupuesto aprobado» y **sale un correo «Presupuesto aprobado por Project Mgr»** a quien tenga activados los correos. También ve el botón de crear, «Guardar cambios» (responde «Guardado ✓») y puede crear albaranes que solo existen en su pantalla.
- **Solución**: permisos comprobados en el servidor y correos enviados solo por el servidor tras guardar.

#### I-A23 · Incidencias · Las cuentas actuales no tienen rol y pueden no poder guardar la certificación

- **Dónde**: `database.rules.json` (`certif`), `js/13-auth-privada.js:15`.
- **Qué pasa**: las 7 fichas de usuario de la copia están sin rol. La app las trata como administración, pero la regla exige el rol real para escribir la certificación. En la prueba, una cuenta así cambia el fijo, lo ve cambiado en pantalla, recibe un error y no se guarda. Una de las fichas ni siquiera tiene correo y conserva permiso de escritura.
- **Cómo comprobado**: COMPROBADO ejecutando; SOSPECHA respecto a las cuentas reales: falta mirar en Firebase si tienen el rol asignado.
- **Solución**: rol obligatorio y sin valor por defecto; revisar las 7 cuentas al migrar.

#### I-A24 · Incidencias · El técnico no puede avisar a la oficina

- **Dónde**: `js/14-notificaciones.js:232-242`, `js/12-comentarios-nueva-inc.js:24-47`; regla de lectura de `users`.
- **Qué pasa**: comprobado: si un técnico pasa una incidencia a Presupuesto o escribe «@oficina», no se crea ningún aviso ni se le informa del fallo. Las reglas no le dejan ver la lista de usuarios. Al revés sí funciona. Los avisos viven solo dentro de la app: no hay aviso en el móvil, y el técnico **no recibe nada cuando se le asigna un trabajo**.
- **Solución**: avisos generados en el servidor y aviso de «te han asignado».

#### I-A25 · Incidencias · No hay «mis trabajos de hoy»

- **Dónde**: `js/04-utils-render.js:180-210`, `226-233`.
- **Qué pasa**: el técnico entra a todas las pendientes de todos, sin filtro por persona, fecha prevista ni prioridad (esos dos datos no existen). Solo tiene contadores de 3 de los 8 estados. Al recargar se vuelve al acceso aunque la sesión siga viva (comprobado): nombre y PIN cada vez. 41 de 184 completadas no tienen técnico.
- **Solución**: pantalla «Hoy» con lo asignado y sesión persistente.

#### P-A5 · Preventivos · Un técnico puede ejecutar código en la sesión del superadministrador

- **Dónde:** `js/05-ficha.js:594-656` (nombres de material, ubicación y unidades sin limpiar); también `js/03-render.js:328-342` (id y fecha) y etiquetas, color y periodicidad de tipos (`js/05-ficha.js:243-448`, `js/02-generador.js:493`).
- **Qué pasa:** el nombre de un material nuevo se pinta como código de la página. Todos los técnicos comparten un PIN y todos pueden añadir materiales.
- **Consecuencia:** quien conozca el PIN puede actuar con permisos de superadministrador en cuanto este abra una Ruta de Aseos.
- **Cómo comprobado:** COMPROBADO ejecutando: material añadido como técnico y código ejecutado en la sesión del superadministrador.
- **Solución en la app nueva:** nunca insertar texto de usuario como HTML; validar formato y longitud en las reglas (hoy no hay ninguna validación); catálogo de materiales gestionado por oficina o con propuesta del técnico.

#### P-A6 · Preventivos · Dos personas en la misma ficha: gana la última y se pierde lo de la otra

- **Dónde:** `js/05-ficha.js:1304-1395` (guarda la ficha entera).
- **Qué pasa:** probado: el técnico guarda 61 °C y Completado; la oficina, con la misma ficha abierta de antes, añade un comentario. Resultado en la base: **Pendiente, sin temperatura**, y el comentario.
- **Consecuencia:** un simple comentario puede deshacer un trabajo cerrado.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** comentarios, fotos y mediciones como datos separados; guardar campo a campo; avisar del conflicto.

#### P-A7 · Preventivos · Sin cobertura parece guardado, y se pierde al cerrar

- **Dónde:** `js/05-ficha.js:1364-1370`; no hay almacenamiento local cuando hay Firebase (`js/01-firebase.js:174`).
- **Qué pasa:** al guardar sin red no sale ningún aviso y la tarjeta queda en verde. La escritura vive solo en la memoria de la pestaña. Tampoco hay mensaje de éxito cuando sí se guarda, así que ambos casos se ven igual.
- **Consecuencia:** el técnico cierra el navegador en una zona sin cobertura y el trabajo desaparece (probado: la base seguía en Pendiente).
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** cola de envío guardada en el móvil, contador visible de pendientes y confirmación al sincronizar, fotos incluidas.

#### P-A8 · Preventivos · Los avisos de límite no protegen

- **Dónde:** `js/05-ficha.js:388-406`, `428-437` y `1233-1275`.
- **Qué pasa:**
  - El aviso solo existe si la ficha ya tenía valor al abrirla. Al teclear por primera vez no aparece nada. Probado con 49,9 °C.
  - La coma decimal se corta: "1,41" se compara como 1, "25,8" como 25 y "15,5" como 15. No avisan.
  - En las tres zonas críticas de vegetación no se actualiza nunca mientras se escribe.
  - Aunque salte, no impide guardar, no avisa a nadie y no sale en ningún documento.
  - Se aceptan valores imposibles.
- **Consecuencia, con registros reales:** ETAP id 208 (24-06-2026): cloro 1,41 y 1,36 con aviso ">1", sin saltar. ACS por debajo de 50 °C: 48,5 (id 131), 46,7 (144), 49,2 (148), 29,7 (287) y 44,5 (297), todas en Completado. AFCH: 16,7 (147) por debajo del texto y 26 (215 y 232) por encima. ACS "571" (229) y "57..58" (222), erratas aceptadas. Red Localizada id 535 con pH "0,7". ETAP id 174 con pH 5,37 en centralita.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos.
- **Solución en la app nueva:** número validado con coma o punto, límite visible junto al campo, aviso inmediato, motivo obligatorio y notificación a oficina. Los límites, en una tabla única por tipo.

#### P-A9 · Preventivos · Límites de agua contradictorios

- **Dónde:** `js/00-config.js:221` frente a `225-226`.
- **Qué pasa:** en Red Distribución Localizada el texto pide cloro 1,0-2,0 mg/L y pH 7,2-7,8, y los campos sugieren 0,2-1,0 y 6,5-9,5. **Confirmado.** La base no modifica este tipo, así que es lo que ve el técnico. Además, no tiene ningún aviso configurado y contradice a la ETAP. Tabla completa en el anexo de Preventivos, D.4.
- **Consecuencia:** una lectura de 0,5 es correcta según el campo e insuficiente según el texto. Hay una real (id 535).
- **Cómo comprobado:** COMPROBADO leyendo y con datos. No propongo cuál es el valor bueno.
- **Solución en la app nueva:** no arrancar este tipo hasta que el responsable confirme los valores (preguntas del apartado 7).

#### P-A10 · Preventivos · Los contadores no dicen lo que parece

- **Dónde:** `js/04-panel-admin.js:3-11`, `52-56`, `89`, `255`, `295`; `js/03-render.js:65-70`.
- **Qué pasa (24-12-2026):**
  - "Atrasados" dice 67. Reales con fecha pasada: **505** (64 de diciembre). Los 3 que faltan hasta 67 son los de hoy, que no están atrasados.
  - "Esta semana (n)" del técnico excluye los de hoy.
  - "Completados" del mes cuenta por la fecha prevista, no por la real. Julio: 86 previstos y hechos, pero 90 cerrados de verdad ese mes.
  - "Pendientes por técnico" suma todas las fechas, futuras incluidas.
  - N/A cuenta como pendiente en Estadísticas, como no completado en Histórico y como "realizado" en el informe por tipo.
  - Histórico se abre siempre en abril de 2026.
  - El calendario de oficina solo llega un mes atrás y uno adelante; el resto está en Histórico, sin filtros.
- **Consecuencia:** la oficina no ve la carga acumulada.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos, recalculado aparte (anexo de Preventivos, E).
- **Solución en la app nueva:** una sola definición de cada estado y de "atrasado", usada en todas partes, y lista de atrasados sin límite de fecha.

#### P-A11 · Preventivos · La recurrencia falla en fin de mes, festivos y cambios

- **Dónde:** `js/06-tipos.js:593-637`, `js/05-ficha.js:1539-1590`, `js/02-generador.js:60-251` y `604-660` de `js/04-panel-admin.js`.
- **Qué pasa:**
  - **Fin de mes:** mensual desde el 31-01-2027 da 01-02, 03-03, 05-04, 03-05…: se salta febrero como "fin de mes" y se queda en el día 3. Trimestral desde el 30-11-2026 pasa al día 2. Semestral desde el 31-08 pasa al 3-03.
  - **Bisiesto:** anual desde el 29-02-2028 pasa a 1 de marzo y no vuelve.
  - **Diaria empezada en sábado:** crea dos el mismo lunes.
  - **Festivos:** no existen. Hay trabajo planificado el 25-12-2026 (5), el 01-01-2027 (5) y el 06-01-2027 (4).
  - **Cambiar la recurrencia de un automático** no detiene el automático: probado, un diario pasado a semanal sigue saliendo todos los días.
  - Al cambiar o eliminar se quitan también los **pendientes pasados** de la serie, y los N/A o los que solo tienen comentarios.
  - Cada copia se lleva comentarios, historial, material y fecha de fin del original.
  - Las series acaban a los dos años sin avisar.
  - Un tipo diario nuevo nace con **191 atrasados**, porque siempre empieza el 1-04-2026.
  - Un preventivo eliminado o movido por la oficina puede volver a generarse, y los mensuales movidos a mano se recolocan solos.
- **Lo que sí está bien:** cambio de año, febrero bisiesto y ausencia de duplicados en los automáticos, probado hasta junio de 2029.
- **Cómo comprobado:** COMPROBADO ejecutando; eliminados y movidos que vuelven, COMPROBADO leyendo.
- **Solución en la app nueva:** una regla de recurrencia guardada como tal (con "último día del mes"), calendario de festivos, y cambios que solo afectan a lo futuro no iniciado.

#### P-A12 · Preventivos · Preventivos que nadie genera o que se generan dos veces

- **Dónde:** `js/02-generador.js:98`, `152-181` y `185-244`.
- **Qué pasa:**
  - **Cubierta Edificios** (semestral, 37 campos) no tiene ningún registro: nunca se ha planificado.
  - **Zona de Juegos P10** (trimestral) tiene dos series a la vez: la automática (02-06, 03-09, 03-12-2026, 01-03-2027) y una manual (28-07, 28-10-2026, 28-01-2027…). Sale 8 veces al año en vez de 4.
  - "DEPÓSITO AGUA POTABLE SUMINISTRO DE AGUA" es casi copia de otro tipo y no tiene registros.
  - "Colector y drenaje" y "Aparcamiento" figuran como mensuales en el tipo, pero sus registros son trimestral y anual.
- **Consecuencia:** un trabajo que puede exigir el contrato no aparece y otro se hace de más.
- **Cómo comprobado:** COMPROBADO con datos.
- **Solución en la app nueva:** plan anual por tipo, visible y editable, con aviso si un tipo activo no tiene fechas.

#### P-A13 · Preventivos · Los documentos salen incompletos o con cabeceras equivocadas

- **Dónde:** `js/05-ficha.js:1632-1686`, `js/10-notificaciones.js:221-463`, `js/04-panel-admin.js:467-602`.
- **Qué pasa:**
  - PDF de ficha ACS y Red Localizada: la ubicación, que es el dato clave, sale "—".
  - PDF de Ruta de Aseos: **no aparece la tabla de ubicaciones y materiales**, y sí tres campos que el técnico nunca ve.
  - PDF de Vegetación: una fila "Plano de zonas vegetales: —".
  - Si solo se rellena "Desde" o solo "Hasta", se ignora el filtro y sale todo el historial, sin avisar. El gráfico de materiales de la misma pantalla sí acepta una sola fecha.
  - Título "INFORME MENSUAL" y pestaña "Diciembre 2026" aunque sea de otro periodo. Fechas en formato 2026-07-01 y códigos internos como "3D_SEMANA".
  - "Pend. aprobación" se imprime como "Pendiente".
  - El informe conjunto sin filtro lleva los 929 registros, la mayoría futuros.
  - Ninguno lleva logotipo, firma, número de página, código AENA ni marca de valor fuera de límite.
- **Cómo comprobado:** COMPROBADO ejecutando los tres documentos con los 18 tipos.
- **Solución en la app nueva:** una plantilla única con los datos que ve el técnico (anexo de Preventivos, F) y filtros que no se ignoren.

#### P-A14 · Preventivos · Editar un tipo afecta a todos y puede perder configuración

- **Dónde:** `js/05-ficha.js:1715-1734`, `js/06-tipos.js:56-78`, `454-521`.
- **Qué pasa:**
  - En la ficha, la oficina cambia descripción, nota y herramienta **del tipo entero**, y se graba en cada pulsación de tecla, sin botón ni deshacer.
  - En un equipo nuevo, abrir y guardar un tipo borra la personalización. Probado con Bombeo: perdió su nombre y el campo "Presión trituradora".
  - Al volver a guardar un tipo con "Selector", las opciones se quedan vacías. Probado.
  - Quitar el día fijo de un semanal no se mantiene tras recargar.
  - Un tipo original editado pasa a mostrar "Eliminar tipo".
  - Cambiar un tipo cambia también cómo se ven e imprimen los trabajos antiguos.
- **Cómo comprobado:** COMPROBADO ejecutando (equipo nuevo y selector); el resto, COMPROBADO leyendo.
- **Solución en la app nueva:** editor aparte, con versiones: el trabajo hecho conserva la plantilla con la que se hizo.

#### P-A15 · Preventivos · Una foto puede acabar en la ficha equivocada

- **Dónde:** `js/05-ficha.js:539-567`.
- **Qué pasa:** la subida tarda y, al terminar, la foto se añade a la ficha que esté abierta en ese momento. Probado: foto de la ficha A dentro de la B. Si no hay ninguna abierta, se pierde. Además no se reduce el tamaño antes de subir y las miniaturas cargan la foto completa.
- **Consecuencia:** evidencias cruzadas ante AENA y esperas largas con mala cobertura.
- **Cómo comprobado:** COMPROBADO ejecutando; tamaño, COMPROBADO leyendo.
- **Solución en la app nueva:** cada foto ligada a su ficha y campo desde que se elige, reducida en el móvil y con cola de subida.

#### V-A3 · Vegetación · Firmas, nombres y autores fijos en todos los partes

- **Dónde:** RGS01 `js/19-rgs01.js:27-75`; RGS02 `js/17-hoy.js:1048-1093`; limpieza `js/17-hoy.js:720-791`; RGS03 `js/18-rgs03.js:289-323`; informe mensual `js/19-rgs01.js:128-207`.
- **Qué pasa:** la firma es siempre la misma imagen, la haya hecho quien la haya hecho. El RGS02 ignora el "Realizado por" que se elige en pantalla. Limpieza y RGS03 ponen un nombre por defecto si no se elige ninguno. El Director del expediente es una persona en RGS01/RGS02 y otra distinta en el informe mensual. Los días vacíos del RGS02 salen firmados.
- **Consecuencia en el trabajo diario:** un parte puede salir firmado por alguien que no estuvo. Cambiar un responsable obliga a tocar el código.
- **Cómo comprobado:** COMPROBADO leyendo y ejecutando la generación.
- **Solución en la app nueva:** responsables del contrato configurables con fecha de vigencia; firma vinculada a la persona que cierra el parte, con fecha y hora; sin autor no hay documento.

#### V-A4 · Vegetación · El control RGS02 completo de un día que no es "el miércoles" no sale en ningún PDF mensual

- **Dónde:** `js/17-hoy.js:838` (regla) y `js/17-hoy.js:1109-1125` (mensual).
- **Qué pasa:** el PDF mensual solo recoge el segundo y el último miércoles. En julio hay tres controles guardados (8, 9 y 29); el del 9, con sus 24 tramos completos, no sale.
- **Consecuencia:** trabajo hecho que no se entrega; y si el miércoles está vacío, se entrega la hoja vacía y firmada.
- **Cómo comprobado:** COMPROBADO con datos.
- **Solución en la app nueva:** el documento sale de los controles realizados; los miércoles son solo el recordatorio.

#### V-A5 · Vegetación · Imputación de semanas y meses distinta en cada documento

- **Dónde:** `js/19-rgs01.js:93-113` (RGS01), `js/19-rgs01.js:128-391` (informe mensual), `js/17-hoy.js:97-135` (vista semana).
- **Qué pasa:**
  - El RGS01 lleva la semana entera al mes de su lunes: el 1, 2 y 3 de julio salen en el PDF de junio.
  - El informe mensual incluye completas todas las semanas que toquen el mes: julio lleva del 29 de junio al 2 de agosto, y las semanas 27 y 31 se repiten en dos informes.
  - Las actuaciones puntuales, en cambio, solo se leen dentro del mes.
  - El RGS01 semanal lleva 6 días (lunes a sábado) y el mensual 5 (sábados fuera).
  - Un aviso de limpieza sale en la semana en que se creó y otra vez en la que se resolvió.
- **Consecuencia:** los documentos del mismo mes no cuadran entre sí, y el mismo trabajo puede ir en dos informes.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos (avisos creados el 28/7 y resueltos el 21-22/7 aparecen en las semanas 30 y 31).
- **Solución en la app nueva:** una sola regla para todos los documentos, basada en la fecha real del trabajo (pregunta V-G3).

#### V-A6 · Vegetación · Los metros desbrozados se pueden contar dos veces

- **Dónde:** `js/08-mapa.js:1665-1735` (bloqueo de 2 días), `js/08-mapa.js:1816-1899` (guardar), `js/08-mapa.js:1900-1930` (corregir), `js/08-mapa.js:1539` y `js/08-mapa.js:1472` (porcentaje y malla), `js/16-estadisticas.js:15-91`.
- **Qué pasa y pruebas** (todo COMPROBADO ejecutando salvo lo indicado):

| Situación normal | Resultado de la app | Real |
|---|---|---|
| Media zona el día 1 y "Pintar todo" 3 días después | 30.842 m² | 19.253 m² (11.589 contados dos veces) |
| Lo mismo a los 2 días | 19.253 m² | 19.253 m² (bien) |
| Dos registros el mismo día y abrir uno para "corregir" sin cambiar nada | 23.178 m² | 15.452 m² |
| Borrar uno de esos dos registros | El historial dice 7.726 m², el mapa 0 | 7.726 m² |
| Ampliar un 25 % una zona ya terminada | Pasa a "83 %" y a 20.015 m² hechos | 19.253 m², sin tocar nada |

  - **En los datos reales:** la zona 47 tiene dos registros de 2.400 m² el mismo 16/07/2026 (posible duplicado). La zona 52 tiene tres registros de 2.854 m² en julio, es decir 8.562 m² sobre una zona de 2.854; Estadísticas lo recorta a 2.854. La zona 61 tiene 50 de 205 cuadros que ya no existen en su malla. La zona 2 tiene un registro de "100 %, 33.242 m²" con 28.914 m² pintados.
  - Estadísticas recorta a la superficie de la zona **dentro de un mes**, pero no entre meses.
  - La malla se calcula descontando zonas vecinas, así que cambiar una zona altera los metros de otra: la zona 47 guarda superficies totales de 115.403 y de 112.540 m².
- **Consecuencia en el trabajo diario:** la cifra del mes no sirve para justificar producción sin repasarla a mano.
- **Solución en la app nueva:** cada pasada es un registro propio con su geometría y sus m² congelados. Dos cifras separadas: "superficie cubierta" (una sola vez) y "superficie trabajada" (suma de pasadas). Aviso de posible duplicado al guardar. Rehacer una zona crea una versión nueva; no reescribe el pasado.

#### V-A8 · Vegetación · Escrituras sin transacción: lista completa y qué se pierde

- **Dónde y qué se pierde:**

| Dato | Dónde | Qué se pierde si coinciden dos |
|---|---|---|
| Señales (lista entera) | `js/02-firebase-init.js:259-265` | La señal del primero. Uno crea la 2 y otro la 3: queda [1, 3] |
| Técnicos (lista entera) | `js/02-firebase-init.js:266` | El alta o la baja del primero |
| Vínculos tramo-zona del RGS02 (lista por tramo) | `js/17-hoy.js:907-945` | Los vínculos del primero en ese tramo |
| Papeleras: hecho y fotos | `js/17-hoy.js:378`, `393`, `405` | Fotos del primero |
| Parte de limpieza (por campo) | `js/17-hoy.js:587`, `624`, `675`, `695` | Solo si tocan el mismo campo de la misma fila |
| RGS02 (por campo) | `js/17-hoy.js:993`, `1040` | Igual |
| RGS03 (por campo) | `js/18-rgs03.js:258`, `280` | Igual |
| Banner extraordinario | `js/20-vallados-planificacion.js:172` | El texto entero del primero |
| Zonas y tramos asignados al día | `js/08-mapa.js:1861`, `js/19-rgs01.js:472`, `js/19-rgs01.js:513`, `js/20-vallados-planificacion.js:42`, `js/20-vallados-planificacion.js:76` | Poco riesgo: una marca por elemento |
| Ubicación e historial del técnico | `js/03-auth-roles.js:181` | Dos móviles con el mismo nombre se pisan |
| Usuarios, solicitudes, PIN, preferencias, notificaciones, historial de copias | `04`, `05`, `js/03-auth-roles.js:368` | El último cambio gana |

- **Cómo comprobado:** señales COMPROBADO ejecutando; el resto COMPROBADO leyendo. En la copia no hay ninguna señal creada, así que hoy no ha hecho daño.
- **Solución en la app nueva:** igual que V-A7.

#### V-A9 · Vegetación · Sin cobertura se pierde trabajo aunque la app diga "guardado"

- **Dónde:** `js/02-firebase-init.js:94-107`, `js/02-firebase-init.js:216-265` y los avisos "✓" de `08`, `09`, `12`, `13`; `js/01-config.js:44` (fotos).
- **Qué pasa:** lo pendiente solo vive en la memoria de la pestaña. El mensaje de guardado sale antes de que el servidor confirme. Si el móvil cierra la pestaña, se pierde. Crear un aviso, zona o actuación sin conexión no hace nada y no lo dice. Las fotos sin conexión fallan. Al recargar hay que volver a iniciar sesión, y eso exige cobertura. Pulsar dos veces "Crear" en una red lenta puede duplicar.
- **Consecuencia:** en campo es el caso normal, no la excepción.
- **Cómo comprobado:** COMPROBADO leyendo (no hay service worker, ni almacenamiento local de cambios, ni recuperación de sesión). La duplicación por doble toque es SOSPECHA: faltaría probarla en un móvil.
- **Solución en la app nueva:** cola de cambios y fotos en el móvil, con estado visible "pendiente / enviado", y sesión que se mantiene.

#### V-A10 · Vegetación · Observaciones que se borran solas al tocar el campo

- **Dónde:** limpieza `js/17-hoy.js:562-590` (línea 569), RGS03 `js/18-rgs03.js:227-260` (233), canaletas `js/17-hoy.js:679-700` (683).
- **Qué pasa:** la app trata el texto igual que los botones B/R/M: si el valor es el mismo que ya había, lo quita. Entrar en la observación y salir sin cambiarla la borra.
- **Consecuencia:** se pierden incidencias escritas, sin aviso.
- **Cómo comprobado:** limpieza y RGS03 COMPROBADO ejecutando; canaletas COMPROBADO leyendo. El RGS02 no tiene este fallo.
- **Solución en la app nueva:** los textos solo se borran si el usuario los vacía.

#### V-A11 · Vegetación · Borrar o cambiar una zona reescribe los meses ya cerrados

- **Dónde:** `js/12-zonas.js:461`, `js/13-vallados.js:383`, `js/16-estadisticas.js:15`, `js/19-rgs01.js:432`, `js/14-fotos-registro.js:108`, `js/17-hoy.js:204-265`.
- **Qué pasa:** el historial vive dentro de la zona. Al borrar la zona 47, "Expropiadas" de julio pasa de 53.025 m² a "sin datos". Los nombres y categorías actuales se aplican a los partes antiguos. Un aviso que se completa desaparece de los días anteriores en los que estuvo pendiente. No hay papelera ni cierre de mes.
- **Consecuencia:** reimprimir un parte de julio en diciembre puede dar un documento distinto del entregado.
- **Cómo comprobado:** COMPROBADO ejecutando (borrado); resto COMPROBADO leyendo. En la copia hay 4 referencias a zonas que ya no existen (días 17/07, 27/07 y 03/08, y un vínculo del RGS02).
- **Solución en la app nueva:** dar de baja en vez de borrar; cierre mensual que congela los datos y guarda el PDF emitido.

#### V-A14 · Vegetación · Botones de GitHub que ejecutan cualquier orden con las claves maestras

- **Dónde:** `.github/workflows/cloudinary-admin.yml`, `netlify-admin.yml`, `github-admin.yml`; también `debug-endpoint.yml` y `firebase-deploy.yml`.
- **Qué pasa:** quien pueda escribir en el repositorio puede lanzar consultas, cambios y borrados arbitrarios en Cloudinary, Netlify y GitHub. El ejemplo de `github-admin.yml` apunta al repositorio de producción. `firebase-deploy.yml` publica las reglas solo con subir a la rama principal.
- **Consecuencia:** un error o una cuenta robada alcanza a las tres apps y a producción, porque la cuenta de Cloudinary es compartida.
- **Cómo comprobado:** COMPROBADO leyendo. No se han ejecutado.
- **Solución en la app nueva:** no trasladarlos. Claves propias del entorno de prueba y con permiso mínimo. Valorar retirarlos de los repositorios actuales cuanto antes.

#### V-A15 · Vegetación · Subida de archivos abierta a cualquiera en la cuenta de fotos compartida

- **Dónde:** `netlify/functions/cloudinary-sign.js:20-37`.
- **Qué pasa:** firma para sesiones anónimas y sin fijar carpeta, tipo ni tamaño. Borrar una foto en la app no la borra de Cloudinary (`js/10-fotos-cloudinary.js:346`).
- **Consecuencia:** un tercero puede llenar o ensuciar la cuenta que usan las tres apps.
- **Cómo comprobado:** COMPROBADO leyendo.
- **Solución en la app nueva:** firmar solo a usuarios con rol, con carpeta por aeropuerto, tipo y tamaño limitados.

#### V-A16 · Vegetación · Un dato manipulado puede ejecutar código en el navegador de la oficina

- **Dónde:** `js/02-firebase-init.js:125-189` (filtro de identificadores), `js/05-notificaciones.js:142` y `js/05-notificaciones.js:177`, `js/08-mapa.js:1130`, `js/17-hoy.js:896`, `js/20-vallados-planificacion.js:649`, `js/03-auth-roles.js:205`, `js/06-config-panel.js:42`.
- **Qué pasa:** identificadores, colores y nombres se meten en los botones sin limpiar. Un identificador preparado pasa el filtro.
- **Consecuencia:** unido a V-A12, un desconocido puede actuar con la sesión de un administrador.
- **Cómo comprobado:** el paso del filtro COMPROBADO ejecutando; que acaba en el botón, COMPROBADO leyendo. COMPROBADO además en navegador, con las reglas del repositorio: un identificador manipulado en zonas y vallados ejecuta código en la sesión de un administrador.
- **Solución en la app nueva:** pantallas que nunca construyen código a partir de datos, y validación en el servidor.

#### V-A17 · Vegetación · La ubicación de los técnicos se guarda sin aviso propio ni plazo de borrado

- **Dónde:** `js/03-auth-roles.js:137-339`, `netlify/functions/backup.mjs`.
- **Qué pasa:**
  - *Qué:* nombre, posición, hora y las 5 últimas posiciones.
  - *Cada cuánto:* 30 segundos con la app abierta. Empieza sola al entrar.
  - *Consentimiento:* solo el permiso del navegador; no hay pantalla que explique para qué se usa.
  - *Quién la ve:* en pantalla, los administradores (el técnico, solo la suya). Las reglas dejan leer la de todos a cualquier técnico.
  - *Cuándo se borra:* solo si el técnico pulsa "Salir". Si cierra la app, se queda.
  - *Copias:* pasa cada noche a GitHub y queda en su historial.
- **Consecuencia:** la posición de un trabajador registrada el 07/08/2026 a las 23:46 sigue guardada 4,5 meses después. Es un dato personal laboral.
- **Cómo comprobado:** COMPROBADO leyendo y con datos.
- **Solución en la app nueva:** decidir si hace falta (pregunta 7). Si se queda: aviso previo, interruptor visible, solo en jornada, borrado automático y fuera de las copias.

#### V-A18 · Vegetación · Un solo PIN para todos los técnicos y bloqueo que afecta a todos

- **Dónde:** `netlify/functions/tecnico-login.js`, `js/04-usuarios-tecnicos.js:195`, `js/03-auth-roles.js:86`.
- **Qué pasa:** el nombre se elige de una lista pública y el PIN es común, guardado sin cifrar. Cinco fallos bloquean a todos los técnicos durante 5 minutos, así que cualquiera puede dejarlos fuera. El recuento de fallos se puede esquivar con intentos simultáneos.
- **Consecuencia:** no se puede demostrar quién firmó un trabajo.
- **Cómo comprobado:** COMPROBADO leyendo; el recuento simultáneo, COMPROBADO ejecutando la función real contra una base local: 300 intentos a la vez, los 300 evaluados y uno acertó.
- **Solución en la app nueva:** acceso individual, bloqueo por persona, revocable.

#### V-A21 · Vegetación · "Revisiones" marca todo como urgente

- **Dónde:** `js/15-planificacion.js:44-119`.
- **Qué pasa:** manda la última altura aunque después se haya desbrozado. Una zona medida a 35 cm el 20 de agosto y desbrozada al 100 % el 4 de septiembre sigue saliendo urgente. Y si una zona tiene dos alturas y al menos el 50 % hecho, deja de avisar por caducidad.
- **Consecuencia:** con la copia a fecha de hoy salen urgentes 72 de 72 (57 zonas y 15 vallados). La lista no ayuda a decidir. Parte se debe a que no hay trabajo registrado desde agosto.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** el desbroce posterior anula la altura anterior; orden por riesgo real y motivo visible.

#### C-3 · Común · El PIN de los técnicos está escrito en el historial de git

- **App:** Preventivos (5 copias antiguas) y Vegetación (3). Todas de los días 8 a 10 de agosto de 2026.
- **Dónde:** historial de las carpetas de copias. Las copias actuales ya no lo llevan.
- **Consecuencia en el trabajo diario:** quien tenga o consiga el repositorio puede entrar como cualquier técnico, si el PIN no se ha cambiado desde entonces.
- **Cómo comprobado:** COMPROBADO recorriendo todo el historial. No se han encontrado claves privadas ni contraseñas de servicio (búsqueda por patrones). No se sabe si el PIN sigue en uso.
- **Solución:** cambiar el PIN en las tres apps. En la app nueva, ninguna copia va a git.

#### C-4 · Común · Las copias de Incidencias llevan paradas desde el 12 de agosto, y ninguna app avisa si falla la suya

- **App:** las tres.
- **Dónde:** `netlify/functions/scheduled-backup.mjs` y `netlify/functions/backup.mjs`.
- **Qué pasa:** en Incidencias solo hay dos copias, ambas del 12-08-2026. En las otras dos se hacen cada noche, se suben a git con datos reales y se conservan 20. Ninguna incluye los contadores de numeración: al restaurar, podrían repetirse números. En Vegetación, si falla la lectura de un apartado, la copia sale sin él y no lo dice. Las fotos no se copian en ninguna.
- **Consecuencia en el trabajo diario:** si hoy se perdieran los datos de Incidencias, se volvería a agosto.
- **Cómo comprobado:** COMPROBADO con los archivos y el código. La causa de la parada no se conoce: hace falta entrar en Netlify. La repetición de números es SOSPECHA; falta un ensayo de restauración.
- **Solución en la app nueva:** copias cifradas fuera de git, con aviso el mismo día si falta una y restauración ensayada.

#### C-5 · Común · Las reglas publicadas de Vegetación probablemente no son las del repositorio

- **App:** Vegetación.
- **Dónde:** `.github/workflows/firebase-deploy.yml`.
- **Qué pasa:** los dos últimos intentos de publicar reglas (31-08-2026) fallaron. Lo último publicado con éxito es del 13-08-2026 y es distinto: el visor no puede leer usuarios y, según el propio repositorio, no podía ni entrar. En Incidencias y Preventivos el último despliegue salió bien y coincide con el repositorio.
- **Consecuencia en el trabajo diario:** se creyó corregido algo que seguramente sigue igual.
- **Cómo comprobado:** COMPROBADO en el registro de despliegues. Que no se hayan cambiado a mano en Firebase es SOSPECHA; hay que mirar la consola.
- **Solución en la app nueva:** las reglas se prueban antes de publicarse y un despliegue fallido se avisa.

### Medios

Molesta, confunde o complica el mantenimiento.

#### I-A14 · Incidencias · Sin IVA, sin plazos y con posibles céntimos bailando

- **Dónde**: `js/06-certificacion.js:636`, `740`; formato `590`, `js/04-utils-render.js:53`.
- **Qué pasa**: no hay IVA, gastos generales, beneficio industrial, retenciones ni límites; el PDF **no dice si el total lleva IVA**. Tampoco hay horas ni desplazamientos valorados. Los importes se suman con decimales y se redondean al final: dos líneas de 1,005 € salen como 1,01 + 1,01 = **2,01 €**. En los datos actuales no ocurre porque las cantidades son enteras. Un importe o penalización negativos se aceptan.
- **Cómo comprobado**: COMPROBADO ejecutando.
- **Solución**: céntimos enteros, redondeo por línea y texto explícito sobre el IVA.

#### I-A15 · Incidencias · Los albaranes no entran en ningún cálculo

- **Dónde**: `js/07-albaranes.js:184`, `js/08-informe-albaranes.js:40-55`.
- **Qué pasa**: un albarán es título, adjuntos e incidencias. No tiene proveedor, número, importe ni mes. **La fecha es la del día en que se crea y no se puede cambiar**, así que el informe por fechas agrupa por el día en que se subió: 8 de los 16 se dieron de alta el mismo día. 10 de 16 no están ligados a ninguna incidencia. El código ALB son las 4 últimas cifras de la hora de creación: no sigue orden y puede repetirse.
- **Solución**: fecha real, proveedor, número, importe opcional y vínculo con incidencia y mes.

#### I-A16 · Incidencias · De madrugada, la fecha es la de ayer

- **Dónde**: `js/03-firebase.js:227`; `js/04-utils-render.js:57`; `js/06-certificacion.js:35,133,135,628,817`; `js/10-sheets-detalle.js:161,175`; `js/12-comentarios-nueva-inc.js:81,105`; nombre de las copias en `lib/github.mjs:15`.
- **Qué pasa**: comprobado con el reloj a 01/08 01:30: resuelta el **31/07** y facturada en **julio**, mientras que el albarán creado en ese momento lleva 01/08. Afecta de 00:00 a 02:00 en verano y hasta la 01:00 en invierno. En el cambio de mes altera la certificación. Importa porque hay trabajo nocturno.
- También se mezclan formatos: `2026-07-28`, `2026-07` y `28/7/2026`. Hay una fecha de resolución del año **0026** (nº 62) y 3 resueltas antes de abrirse (62, 78 y 211).
- **Solución**: fechas en `Europe/Madrid`, un solo formato y validación de rango.

#### I-A26 · Incidencias · Reabrir una incidencia puede no funcionar, y su fecha antigua se queda

- **Dónde**: `js/03-firebase.js:129-132,180` y `227`.
- **Qué pasa**: comprobado: una incidencia sin historial ni otros datos que se devuelve a PENDIENTE desde la tarjeta vuelve sola al estado anterior, pese a decir «Estado: Pendiente». Al reabrir una completada se conserva la fecha de resolución; si se completa otra vez, queda la primera. En la copia hay 5 no completadas con fecha de resolución.
- **Solución**: transiciones explícitas, con motivo al reabrir.

#### I-A27 · Incidencias · El historial no sirve como prueba

- **Dónde**: `js/10-sheets-detalle.js:174-186`, `205-210`; `js/03-firebase.js:221-233`.
- **Qué pasa**: cambiar estado o categoría desde la tarjeta, aprobar, certificar o borrar una foto **no deja rastro**; guardar sin tocar nada **sí** añade una entrada (comprobado). Toda la oficina firma como «Admin». Solo se ven las 4 últimas entradas con 2 campos cada una, y cualquiera de administración puede borrarlo entero. Ocupa el **79 %** de los datos.
- **Solución**: registro de actividad en servidor, legible, con autor real y sin borrado.

#### I-A28 · Incidencias · Estadísticas que confunden

- **Dónde**: `js/05-estadisticas.js:14-24`, `62-73`, `103-110`, `123`; `js/09-exportar-pdf.js:80`.
- **Qué pasa**: «Pendientes» del mes son las abiertas ese mes que siguen sin completar, **incluidas N/A**; «Total» suma eso a las resueltas ese mes, que son grupos distintos. «En curso» es siempre 0 porque ese estado ya no existe (también en `js/12-comentarios-nueva-inc.js:139`). El filtro «por fecha de resolución» usa la fecha de apertura en las no completadas. La nº 62 (año 0026) no sale en ningún mes accesible. No hay ningún dato económico ni de tiempos, aunque hay horas en 180 fichas.
- **Cómo comprobado**: COMPROBADO ejecutando con la copia; las completadas por mes sí cuadran.
- **Solución**: definir cada indicador; abiertas, cerradas y saldo por separado.

#### I-A29 · Incidencias · Recuperar una copia dejaría a los técnicos sin acceso

- **Dónde**: `js/16-config-panel.js:123`; `netlify/functions/scheduled-backup.mjs:11`; `js/17-navegacion.js:48`.
- **Qué pasa**: la app indica importar el archivo en la raíz de Firebase. Eso reemplaza todo, y la copia **no incluye** el PIN, el contador de números ni el historial de copias. Las fotos y PDF tampoco se copian. La copia automática no avisa a nadie si falla.
- **Cómo comprobado**: COMPROBADO leyendo y con datos (la copia no trae esos nodos). SOSPECHA en el resultado de la importación: no se ha ejecutado en la consola.
- **Solución**: restauración probada, por registro o completa, y aviso si falta la copia diaria.

#### I-A30 · Incidencias · Datos y pantallas pesadas para mala cobertura

- **Dónde**: `js/03-firebase.js:47,194`; `js/07-albaranes.js:68,103`; `js/11-fotos.js:7,305`.
- **Qué pasa**: cada guardado sube unos **0,9 MB** (todas las incidencias), aunque cambie una palabra. La pestaña Albaranes crea 15.491 elementos y 2,4 MB de página con solo 16 albaranes, porque repite las 235 incidencias en cada uno. Las miniaturas cargan la foto original. Las fotos se suben sin reducir. La pestaña se redibuja con cada cambio ajeno: en albaranes, presupuestos y certificación puede perderse lo que se estaba escribiendo (`js/03-firebase.js:77,111`; esto último, SOSPECHA por lectura).
- **Solución**: carga por partes, miniaturas y guardado por campo.

#### I-A31 · Incidencias · Accesibilidad por debajo de lo pedido

- **Dónde**: `index.html:5` (zoom bloqueado), estilos en línea de todo `js/`.
- **Qué pasa**, medido en 5 pantallas con datos inventados (aproximado por transparencias): entre el 45 % y el 60 % de los textos no llega a contraste 4,5:1 en oscuro, y más en claro; en Incidencias más de la mitad de los textos mide menos de 12 px (hay de 9 px); en Certificación a 390 px, **todos** los controles miden menos de 48 px. Aspa de borrar foto de 22 px. Muchos controles no son botones, no se pueden usar con teclado y no tienen nombre. La tecla Escape no cierra las fichas. En 1440 px la ficha es una columna de 520 px.
- **Solución**: la de los requisitos de diseño del proyecto.

#### I-A32 · Incidencias · Automatismos de administración con mucho poder

- **Dónde**: `.github/workflows/firebase-admin.yml`, `netlify-admin.yml`, `github-admin.yml`, `cloudinary-admin.yml`.
- **Qué pasa**: quien pueda lanzar acciones en el repo puede leer o escribir cualquier dato, y la respuesta queda en el registro de la ejecución. El freno para no leer el PIN solo mira si la ruta contiene «techPin»: una lectura de la raíz lo incluiría. Las reglas se publican solas al cambiar el archivo en la rama principal.
- El servicio de fotos es el mismo en las tres apps, y cualquiera con sesión, incluso anónima, obtiene permiso de subida (`cloudinary-sign.mjs:13-16`). Las fotos y documentos son públicos para quien tenga el enlace, y borrarlos en la app no los elimina.
- **Cómo comprobado**: COMPROBADO leyendo; el bypass no se ha ejecutado.
- **Solución**: no replicar estos automatismos; archivos con acceso controlado y cuenta separada para pruebas.

#### P-A16 · Preventivos · El historial no registra lo importante

- **Dónde:** `js/05-ficha.js:1287` y `1319-1332`.
- **Qué pasa:** al tocar "Completado" se modifica también el original, y al comparar no hay diferencias. Probado: completar, poner 55 °C y guardar deja el historial **vacío**. En los 929 registros, ninguna entrada recoge un cambio de estado. La oficina firma siempre "Admin", sin decir quién. Cualquier administrador puede borrar el historial.
- **Consecuencia:** no se puede demostrar quién cerró qué.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos.
- **Solución en la app nueva:** registro de cambios del servidor, con persona y hora, que no se borra.

#### P-A17 · Preventivos · "Hoy" se calcula con la hora de Londres

- **Dónde:** `js/02-generador.js:500`; `js/03-render.js:63-64`, `97-106`, `331`, `355-358`; `js/04-panel-admin.js:8`; `js/05-ficha.js:295`, `306`, `308`; `js/06-tipos.js:540`, `559`.
- **Qué pasa:** entre las 00:00 y la 01:00 (02:00 en verano) la app cree que es ayer. Probado el 15-07 a las 00:30: "Hoy" cuenta los del 14 y resalta el martes 14. Un preventivo creado a esa hora nace con fecha de ayer.
- **Otro efecto, a cualquier hora:** una semana que solo tenga trabajo en viernes **no se dibuja** en la vista del técnico (probado). Con los datos actuales no ocurre, porque siempre hay diarios.
- **Consecuencia:** baja para el turno de día, real para el de noche.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** todas las fechas en `Europe/Madrid`, con pruebas alrededor de medianoche y cambio de hora.

#### P-A18 · Preventivos · Las notificaciones funcionan a medias

- **Dónde:** `js/05-ficha.js:1397-1424`, `js/10-notificaciones.js:67-215`, `database.rules.json` (notifications).
- **Qué pasa:**
  - Oficina a técnico: llega (probado).
  - Técnico a oficina o a otro técnico: **nunca llega** (probado), porque el técnico no puede leer las preferencias del destinatario. No se le avisa.
  - "Nuevo preventivo" no se envía nunca, porque crear falla.
  - La mención busca trozos de nombre: un nombre de pila repetido avisa a varios.
  - Al tocar una notificación no se abre el preventivo.
  - Abrir la campana marca todo como leído.
  - Un técnico puede escribir o borrar las notificaciones de todos (probado en las reglas). El visor no puede marcar las suyas como leídas.
  - No hay avisos al móvil con la app cerrada, ni avisos de atrasos.
- **Cómo comprobado:** COMPROBADO ejecutando y leyendo.
- **Solución en la app nueva:** avisos creados por el servidor, con enlace a la ficha y selección de persona de una lista.

#### P-A19 · Preventivos · PIN único y accesos

- **Dónde:** `netlify/functions/check-pin.mjs`, `js/07-navegacion.js:24-45`, `js/08-auth.js:12` y `22`, `js/09-config-panel.js:275-393`.
- **Qué pasa:**
  - Un PIN común: cualquiera puede entrar con el nombre de otro.
  - 5 fallos bloquean a **todos** los técnicos 5 minutos, y en pantalla solo se lee "PIN incorrecto". Cualquiera desde internet puede provocarlo.
  - El PIN se guarda sin cifrar.
  - Al recargar hay que volver a entrar.
  - A un usuario eliminado no se le puede aprobar otra vez: su correo ya existe. "Crear / Activar usuario" solo sirve si se sabe su contraseña anterior.
  - Una cuenta sin rol se ve como administrador y luego todo le falla.
  - El correo del superadministrador está escrito en el código y en las reglas, y distingue mayúsculas al entrar.
  - Los nombres de los técnicos son visibles sin entrar.
- **Cómo comprobado:** COMPROBADO leyendo; sesión perdida al recargar, COMPROBADO ejecutando.
- **Solución en la app nueva:** identidad por persona, bloqueo por persona o dispositivo con mensaje claro, y roles solo en el servidor.

#### P-A20 · Preventivos · Salir y volver a entrar sin recargar deja la app congelada

- **Dónde:** `js/07-navegacion.js:46`, `js/01-firebase.js:9`.
- **Qué pasa:** probado: al salir y entrar en la misma pestaña siguen los datos viejos en pantalla y ya no llegan los cambios de los demás. Además, los datos del anterior quedan en memoria.
- **Consecuencia:** en un móvil compartido por turnos, el segundo técnico trabaja con información vieja.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** al salir se borra todo; al entrar se vuelve a cargar.

#### P-A21 · Preventivos · El visor ve botones que no puede usar

- **Dónde:** `js/04-panel-admin.js:72`, `js/05-ficha.js:96-106`, `152`, `js/09-config-panel.js:101-135`, `223-230`.
- **Qué pasa:** ve "+", estados, Sí/No, "Guardar preventivo", Técnicos y Tipos. Probado: al tocar "Completado" lee "Cuenta de solo lectura" pero queda en verde en su pantalla. Al eliminar un técnico lee "Técnico eliminado", y no es cierto. **La base sí está protegida**: no pudo escribir nada.
- **Cómo comprobado:** COMPROBADO ejecutando.
- **Solución en la app nueva:** una matriz de permisos única que decide qué se dibuja y qué se permite.

#### P-A22 · Preventivos · Copia de seguridad: aviso falso y restauración incompleta

- **Dónde:** `js/09-config-panel.js:2-6`, `196-204`, `403`.
- **Qué pasa:** el punto rojo de la tuerca está siempre encendido: mira un dato que ya nadie escribe. Las instrucciones dicen restaurar importando el archivo en la raíz de la base; el archivo no incluye el PIN, así que lo borraría y ningún técnico podría entrar. Las copias se guardan en el repositorio con datos reales y solo se conservan 20 noches.
- **Cómo comprobado:** COMPROBADO ejecutando (punto rojo) y con datos (contenido del archivo). El borrado del PIN al importar es SOSPECHA: habría que hacer un ensayo de restauración.
- **Solución en la app nueva:** copias fuera de git, con restauración ensayada y aviso real si falla una noche.

#### P-A23 · Preventivos · Uso difícil en campo

- **Dónde:** `index.html:6`, `css/`, `js/03-render.js:229-342`, `js/06-tipos.js:3-36`.
- **Qué pasa, a 390 px:**
  - La semana mide 600 px en una pantalla de 358: jueves y viernes quedan fuera y no se empieza por hoy.
  - El zoom está bloqueado.
  - Casi todos los textos de la ficha son de 9 a 12 px. Contraste desde 2,0:1 en tema claro (mínimo pedido, 4,5:1).
  - 13 de los 36 controles de la ficha miden menos de 44 px.
  - 19 elementos por pantalla no son botones, así que no funcionan con teclado.
  - Mover de día solo se puede arrastrando con ratón; en la ficha no hay campo de fecha.
  - Para cerrar un trabajo hay que tocar tarjeta, estado, bajar hasta el final y guardar.
- **Cómo comprobado:** COMPROBADO ejecutando y midiendo.
- **Solución en la app nueva:** empezar por "Hoy", una columna, botón de cierre fijo abajo y cambio de fecha con campo.

#### V-A19 · Vegetación · Permisos de pantalla que no coinciden con los reales

- **Dónde:** `js/08-mapa.js:1124-1142` (el visor ve Editar y Borrar señal), `js/04-usuarios-tecnicos.js:62`, `js/04-usuarios-tecnicos.js:129`, `js/04-usuarios-tecnicos.js:195` frente a reglas de `users` y `techPin`; secciones ocultas solo en pantalla (`js/00-helpers.js:14`).
- **Consecuencia:** cualquier administrador puede cambiar roles y PIN aunque la pantalla lo reserve al superadministrador; ocultar una sección no protege sus datos.
- **Cómo comprobado:** COMPROBADO leyendo y evaluando reglas.
- **Solución en la app nueva:** una única tabla de permisos usada por pantalla y servidor.

#### V-A20 · Vegetación · Copias con datos reales en el repositorio, incompletas y difíciles de restaurar

- **Dónde:** carpeta `backup/`, `netlify/functions/backup.mjs`, `js/06-config-panel.js:118`, `netlify.toml` (`publish = "."`).
- **Qué pasa:** 20 copias en git, más las que quedan en el historial. Excluyen el PIN y los contadores: restaurar como indica la pantalla (importar en la raíz) los borraría. Si falla un apartado, la copia sigue sin él y sin avisar. Al publicarse la raíz, también quedan accesibles plantillas, el Word mensual y las imágenes de firma; solo se bloquean las carpetas de copias.
- **Cómo comprobado:** COMPROBADO leyendo; el acceso público a los archivos, COMPROBADO en la web de prueba (C-1).
- **Solución en la app nueva:** copias fuera de git, cifradas, con prueba de restauración; publicar solo la carpeta de la app; firmas fuera de la web pública.

#### V-A22 · Vegetación · Alturas duplicadas y previsiones absurdas

- **Dónde:** `js/17-hoy.js:978-1000`, `js/15-planificacion.js:22-42`, `js/12-zonas.js:328-430`.
- **Qué pasa:** cada vez que se sale del campo de altura del RGS02 se añade una medida a las zonas vinculadas. Corregir 44 por 4 deja las dos (44 y 4), y volver a pasar por el campo añade otra. En la copia, el 29/07 hay 44 y 4 cm el mismo día en las zonas 4 y 13; 10 y 4 en las 29, 30, 32 y 33; 8 y 4 en la 1. La previsión de la zona 51 sale de dos medidas separadas 19 horas: "límite en 8 días".
- **Consecuencia:** medias, crecimiento y previsiones poco fiables.
- **Cómo comprobado:** COMPROBADO ejecutando y con datos.
- **Solución en la app nueva:** una medida por zona y control, que se corrige; previsión solo con separación mínima (propongo 7 días).

#### V-A23 · Vegetación · El RGS03 pone la fecha de hoy al mirar otro mes, y una X no avisa a nadie

- **Dónde:** `js/18-rgs03.js:241-251`, `js/18-rgs03.js:15`.
- **Qué pasa:** al marcar OK, X o cualquier estado se escribe "Revisado" con la fecha de hoy, aunque se esté rellenando otro mes. Un letrero tapado (X) no crea aviso, ni sale en Revisiones ni en el informe mensual.
- **Consecuencia:** una luz o letrero tapado, que afecta a la seguridad, puede quedar solo en un papel.
- **Cómo comprobado:** COMPROBADO ejecutando. El RGS03 mensual no se ha usado nunca en los datos de la copia.
- **Solución en la app nueva:** una X crea un aviso con foto y responsable; fecha real de la revisión.

#### V-A24 · Vegetación · Asignar, marcar y deshacer no siempre hacen lo que dicen

- **Dónde:** `js/19-rgs01.js:501-515`, `js/20-vallados-planificacion.js:67-80`, `js/08-mapa.js:1570`, `js/13-vallados.js:148`, `js/13-vallados.js:196-233`, `js/13-vallados.js:284`, `js/14-fotos-registro.js:108`, `js/09-avisos.js:134`.
- **Qué pasa:**
  - Al tocar una zona o tramo en el mapa se asigna antes de preguntar; cancelar la deja asignada.
  - Marcar un desbroce desde un día pasado propone la fecha de hoy; en vallados propone la del día que se ve.
  - Marcar un corte desde la ficha no lo añade a la planificación del día; un desbroce sí.
  - "No cortado" borra el estado sin dejar rastro de quién ni cuándo. A los 60 días se borra solo.
  - Cambiar la fecha de un registro no cambia el día en que estaba planificado, y admite fechas futuras. La fecha de resolución de un aviso también.
- **Consecuencia:** el plan, la ficha y los partes cuentan historias distintas. En julio, 3 desbroces del día 28 no están en su plan.
- **Cómo comprobado:** COMPROBADO leyendo; los desbroces del 28/07, COMPROBADO con datos.
- **Solución en la app nueva:** un único registro de trabajo del que salen plan, ficha y partes; sin fechas futuras; quién y cuándo en cada cambio.

#### V-A25 · Vegetación · Nombres repetidos y textos corruptos en los documentos

- **Dónde:** datos de `zonas`; se imprimen en `js/19-rgs01.js:43` y `js/19-rgs01.js:128`.
- **Qué pasa:** 16 nombres de zona están repetidos, normalmente el mismo tramo en Pista y en Tango o Campo de vuelo. En el parte sale "CAMPO 24 + CAMPO 24". Seis zonas (ids 1, 19, 21, 48, 50 y 51) tienen acentos corruptos.
- **Consecuencia:** AENA no puede saber de qué zona se habla.
- **Cómo comprobado:** COMPROBADO con datos y ejecutando.
- **Solución en la app nueva:** código único por zona y categoría visible; arreglar los textos en la migración.

#### V-A26 · Vegetación · Notificaciones que no llegan

- **Dónde:** `js/05-notificaciones.js:92`, `js/11-comentarios.js:32-54`, `js/05-notificaciones.js:3-32`, `js/11-comentarios.js:46`, `js/17-hoy.js:1120`, `js/20-vallados-planificacion.js:888`.
- **Qué pasa:** se puede mencionar a un técnico, pero nadie le envía nada. Un aviso creado por un técnico no notifica a la oficina, porque el técnico no puede leer la lista de usuarios. Algunos mensajes muestran códigos como `&oacute;`.
- **Consecuencia:** la oficina cree haber avisado y no es así.
- **Cómo comprobado:** COMPROBADO leyendo.
- **Solución en la app nueva:** notificación enviada desde el servidor y con acuse.

#### V-A27 · Vegetación · Fotos mal enganchadas o sin comprobar

- **Dónde:** `js/08-mapa.js:1945`, `js/13-vallados.js:254`, `js/14-fotos-registro.js:59`, `js/10-fotos-cloudinary.js:22`, `js/10-fotos-cloudinary.js:346`, `js/09-avisos.js:153`.
- **Qué pasa:** la foto se añade "al registro número N" del historial; si entra otro registro mientras sube, puede ir al equivocado. Se exige foto para completar un aviso, pero después se puede borrar y el aviso sigue completado. El máximo de 5 fotos no se aplica en todas las entradas.
- **Cómo comprobado:** COMPROBADO leyendo; el enganche equivocado es SOSPECHA (faltaría provocarlo con dos móviles).
- **Solución en la app nueva:** foto ligada al identificador del registro; regla de foto obligatoria comprobada también al borrar.

#### V-A28 · Vegetación · Poco legible en campo y sin apoyo de accesibilidad

- **Dónde:** `css/tokens.css`, `css/components.css`, `index.html:5`, estilos dentro de `js/`.
- **Qué pasa:** contraste medido (mínimo 4,5): verde sobre blanco 2,54, naranja sobre crema 1,99, texto tenue 2,63 en claro y 2,81 en oscuro. Hay 229 textos definidos a 11 px o menos (109 a 11, 66 a 10, 44 a 9 y 10 a 8). Zoom del móvil bloqueado. Botones de 30 px. Casi nada etiquetado para lectores de pantalla ni teclado.
- **Consecuencia:** a pleno sol o con guantes cuesta leer y acertar.
- **Cómo comprobado:** COMPROBADO calculando contrastes y leyendo estilos; no visto en un móvil real.
- **Solución en la app nueva:** los mínimos ya fijados por el proyecto (16 px, 4,5:1, 48 px, zoom).

#### V-A29 · Vegetación · Pantalla y descargas pesadas

- **Dónde:** `js/02-firebase-init.js:36`, `js/17-hoy.js:47`, `js/20-vallados-planificacion.js:592`, `js/20-vallados-planificacion.js:904`, `js/00-helpers.js:42-101`.
- **Qué pasa:** cualquier cambio de cualquiera vuelve a dibujar la pantalla entera, con riesgo de perder el sitio o lo que se está escribiendo. Se descargan todas las zonas con todo su historial. El PDF mensual de partes diarios pide 41 imágenes de satélite a un servicio gratuito externo. Las librerías vienen de terceros.
- **Cómo comprobado:** COMPROBADO leyendo y ejecutando la generación de julio; no se han medido tiempos en un móvil.
- **Solución en la app nueva:** cargar por día y aeropuerto, actualizar solo lo que cambia, imagen base propia para los documentos.

#### C-6 · Común · Al superadministrador se le reconoce por el correo, sin exigir que esté verificado

- **App:** las tres.
- **Dónde:** `database.rules.json` (en casi todas las reglas de escritura).
- **Qué pasa:** una sesión con ese correo sin verificar tiene todos los permisos. Mientras la cuenta exista, nadie más puede registrarla; el riesgo aparece si se borra o si cambia el correo.
- **Cómo comprobado:** COMPROBADO en el emulador.
- **Solución en la app nueva:** el rol se asigna en el servidor a una persona concreta, nunca por el texto del correo.

#### C-7 · Común · Las solicitudes de acceso admiten cualquier contenido y tamaño

- **App:** las tres.
- **Dónde:** `database.rules.json`, apartado `solicitudes`.
- **Qué pasa:** sin tener cuenta se puede escribir una solicitud de 1 MB. No hay límite de tamaño ni de número.
- **Cómo comprobado:** COMPROBADO en el emulador.
- **Solución en la app nueva:** formulario que pasa por el servidor, con límite de tamaño y de intentos.

#### C-8 · Común · En un navegador nuevo, el técnico de Incidencias ve contadores falsos al entrar

- **App:** Incidencias.
- **Dónde:** `js/01-state.js:8` y `js/00-config.js:2`.
- **Qué pasa:** nada más entrar sale «88 pendientes, 90 en total» cuando hay 6 y 60. Son las 90 incidencias escritas en el código. No se corrige hasta que algo repinta la pantalla.
- **Cómo comprobado:** COMPROBADO ejecutando con datos inventados.
- **Solución en la app nueva:** ningún dato en el código y estado de carga visible.

#### C-9 · Común · Tres apps con el mismo código copiado, sin pruebas

- **App:** las tres.
- **Dónde:** `js/` completo.
- **Qué pasa:** 19.752 líneas de JavaScript con variables globales y ninguna prueba automática. Acceso, usuarios, notificaciones, visor de fotos y copias están copiados y ya se comportan distinto: por ejemplo, quién puede subir fotos cambia en cada app. Hay 537 acciones escritas dentro del HTML, 246 inserciones directas de HTML y más de 2.500 estilos sueltos.
- **Consecuencia en el trabajo diario:** cada arreglo hay que hacerlo tres veces, y cualquier cambio puede romper otra pantalla sin que nadie lo note.
- **Cómo comprobado:** COMPROBADO contando.
- **Solución en la app nueva:** un código común con pruebas de permisos, importes, fechas y recurrencias.

#### C-10 · Común · No se puede instalar ni abrir sin cobertura, y las fotos se suben sin reducir

- **App:** las tres.
- **Dónde:** `index.html`; subida de fotos en `js/11-fotos.js` (Incidencias), `js/05-ficha.js:539` (Preventivos) y `js/10-fotos-cloudinary.js` (Vegetación).
- **Qué pasa:** no hay instalación en el móvil ni arranque sin red. La foto se envía tal como sale de la cámara. Al recargar la página hay que volver a identificarse, también con cobertura.
- **Dato a favor:** la app en sí es ligera (entre 93 y 159 KB propios comprimidos) y se repinta rápido; el problema son las fotos y la cobertura, no la velocidad.
- **Cómo comprobado:** COMPROBADO leyendo, midiendo y recargando.
- **Solución en la app nueva:** app instalable, sesión que se mantiene, fotos reducidas en el móvil y cola de envío visible.

### Bajos

Detalles.

#### I-A33 · Incidencias · Fallos menores

- Los avisos de borrado muestran código: «`&#xBF;Eliminar incidencia #003?`» y «##003» (`js/10-sheets-detalle.js:195-196,206`; `js/11-fotos.js:614`). Comprobado.
- Si te cambian el rol con la app abierta, salta un error interno (`renderApp` no existe, `js/13-auth-privada.js:35`) y la pantalla no se actualiza. Comprobado.
- La campana marca todo como leído antes de pintar: nunca se ve qué avisos eran nuevos (`js/14-notificaciones.js:97`). Comprobado. Tocar un aviso de una incidencia borrada no hace nada (13 casos en la copia). Los avisos no caducan: 808 acumulados, 633 sin leer. Quien hace la acción también se avisa a sí mismo.
- Los nombres del Listado se alteran al guardar: `1/2"` pasa a `1_2"` y los puntos a `_` (`js/06-certificacion.js:920`). Al renombrar «Pila CR-P2» (guardada con otra codificación) se pierde el precio y queda duplicada. Comprobado. Borrar del Listado no pide confirmación (`935`).
- La insignia «Pend. aprobación» sale aunque falte el margen, mientras el contador lo cuenta en «Pendiente Project Mgr» (`js/08-informe-albaranes.js:167` y `99`).
- El límite de correos (10 por minuto por navegador) descarta el resto sin avisar (`js/18-emailjs.js:29`). Los correos los envía el navegador con claves visibles.
- Al aprobar una solicitud, si falla el correo de contraseña se dice igualmente que se ha enviado (`js/15-solicitudes.js:126,138`).
- 4 referencias de aviso están repetidas en más de una incidencia y 6 incidencias no tienen; la app no lo comprueba.
- La barra superior dice «Sincronizado con la nube» siempre que arranca Firebase, haya conexión o no (`js/04-utils-render.js:162`).

#### P-A24 · Preventivos · Funciones a medias o sin uso

- **Dónde y qué:** visor de PDF, Excel y Office completo pero **sin nada que lo abra** (`js/05-ficha.js:972-1185`); "Material utilizado" preparado y nunca mostrado (`148-149`); acceso a cubiertas (arnés, línea de vida, sin acceso) escrito en el código y nunca mostrado (`js/00-config.js:349-362`); lista de 24 aseos sin uso, distinta de los 30 del desplegable (`101-126`); mínimo y máximo del Solar sin usar (`84`); aviso crítico sin ningún tipo que lo use (`js/05-ficha.js:375`); "Regenerar" sin botón; pestaña "Hoy" eliminada; `tiposCustom` con reglas y sin datos.
- **Consecuencia:** la más importante es la de cubiertas: es información de seguridad que el técnico no ve.
- **Cómo comprobado:** COMPROBADO leyendo.
- **Solución en la app nueva:** decidir una a una (apartados 4 y 7).

#### P-A25 · Preventivos · Datos sueltos que habrá que limpiar al migrar

- 13 pendientes conservan fecha de cierre: volver a Pendiente no la borra (`js/05-ficha.js:1282`).
- 44 de 202 completados no tienen técnico y 42 no tienen ninguna medición (33 son Aseos, que usa otra tabla).
- "Pila" y "Grifo" salen repetidos en la lista de materiales.
- Si no se indican unidades, o se pone 0, cuenta como 1 (`js/04-panel-admin.js`, `js/10-notificaciones.js`). Hoy no hay ningún caso. Tres filas con ubicación y sin material no cuentan.
- En el separador de grasas, los niveles de lodo se rellenaron con texto no numérico.
- **Cómo comprobado:** COMPROBADO con datos.

#### V-A30 · Vegetación · Detalles que confunden

- El resumen diario habla de "últimos 45 días" y la caducidad real es de 60 (`js/20-vallados-planificacion.js:759`). COMPROBADO leyendo.
- Las flechas de Planificación saltan el domingo; "Ir a hoy" sí lo muestra (`js/17-hoy.js:79-135`). COMPROBADO leyendo.
- En Estadísticas, si una zona y un vallado comparten categoría se mezclan m² y metros lineales (`js/16-estadisticas.js:43-56`). COMPROBADO leyendo; no ocurre en los datos de la copia.
- Guardar un aviso que otro ha borrado dice "Guardado" y no guarda nada (`js/09-avisos.js:165`). COMPROBADO leyendo.
- El visor de PDF, Excel y Office existe, pero ningún botón lo abre (`js/10-fotos-cloudinary.js:150-343`). COMPROBADO leyendo.
- Ninguno de los 17 avisos tiene ubicación ni título, y ninguno técnico asignado. COMPROBADO con datos.

### Lo que está bien en Preventivos
- Las reglas distinguen bien los roles: sin sesión o con una cuenta no aprobada no se lee ni escribe nada. El visor no escribe. El técnico no toca técnicos, tipos ni PIN. Comprobado con 17 operaciones y 6 identidades.
- El PIN no se puede leer desde la app.
- Cloudinary firma en el servidor. **Es la misma cuenta en las tres apps y puede estar compartida con producción**; no se ha tocado.

---

## 3. Diseño, pantalla a pantalla

Recorrido con datos inventados a 390 px (móvil) y 1440 px (ordenador), en claro y oscuro. Las imágenes están en `docs/img/`.

| Pantalla | Qué se ve | Qué hay que resolver |
|---|---|---|
| Acceso ([imagen](img/inc-acceso.jpg)) | Dos accesos con dos botones «Entrar» de distinto color. El logo es un recuadro blanco sobre fondo casi negro. Vegetación usa un emoji en lugar del logo | Un solo acceso y logo preparado para fondo oscuro |
| Lista del técnico, Incidencias ([imagen](img/inc-tecnico-lista.jpg)) | La cabecera y los contadores ocupan más de un tercio. «Salir» en rojo es lo más llamativo. No hay «lo mío de hoy» | Empezar por el trabajo de hoy; «Salir», dentro del menú |
| Ficha de incidencia ([imagen](img/inc-tecnico-ficha.jpg)) | Ocho estados con el mismo peso y textos casi invisibles en oscuro. Mide 1.545 px de alto para el técnico y 2.851 para la oficina | Una acción principal fija («Completar») y el resto en segundo plano |
| Certificación en móvil ([imagen](img/inc-certificacion-movil.jpg)) y ordenador ([imagen](img/inc-certificacion-pc.jpg)) | En ordenador es la pantalla del móvil estirada. El «+» tapa importes. El rojo se usa para un capítulo normal | Tabla con líneas, totales a la vista y rojo solo para lo que exige actuar |
| Lista de oficina, Incidencias ([imagen](img/inc-lista-pc.jpg)) | Tres incidencias visibles en una pantalla de 1440 px | Tabla densa con filtros y panel de detalle |
| Preventivos, primera entrada ([imagen](img/prev-primera-entrada-vacia.jpg)) | Todo a cero, sin explicación | Estados de carga, vacío y error distintos |
| Semana del técnico, Preventivos ([imagen](img/prev-tecnico-semana.jpg)) | Es jueves y solo se ven lunes, martes y miércoles: hoy queda fuera de la pantalla. Atrasados en rojo sobre rojo | Lista de «Hoy» en una columna; atraso con texto e icono, no solo color |
| Ficha de preventivo ([imagen](img/prev-tecnico-ficha.jpg)) | En la misma pantalla se pide cloro 1,0–2,0 y el campo sugiere 0,2–1,0. «Completado» no guarda por sí solo | Límite junto al campo y un único botón de cierre |
| Calendario y estadísticas de oficina ([imagen](img/prev-lista-pc.jpg), [imagen](img/prev-estadisticas-pc.jpg)) | Contadores enormes repetidos en todas las pestañas y la mitad de la pantalla sin datos | Atrasados y excepciones primero |
| Hoy del técnico, Vegetación ([imagen](img/veg-tecnico-hoy.jpg)) | Es la mejor de las tres: parte del día. Mezcla lo mensual con lo diario | Conservar la idea y ordenar por urgencia |
| Plano ([imagen](img/veg-plano-movil.jpg), [imagen](img/veg-plano-pc.jpg)) | Cinco botones de colores compiten con el mapa; las etiquetas se pisan. No se ha podido ver el fondo de satélite | Un botón «Añadir» con opciones y etiquetas según el zoom |
| Parte de limpieza ([imagen](img/veg-parte-limpieza.jpg)) | 6.797 px de alto y 372 controles, 368 de ellos por debajo de 48 px | Marcar todo bien y anotar solo las excepciones |

**Medidas comunes**

| Aspecto | Incidencias | Preventivos | Vegetación | Mínimo pedido |
|---|---|---|---|---|
| Dónde empieza el contenido en móvil, de 844 px | 436 | 434 | 181 | Lo antes posible |
| Peor contraste medido | 1,53:1 | 1,18:1 | 1,99:1 | 4,5:1 |
| Zoom | Bloqueado | Bloqueado | Bloqueado | Permitido |
| Etiquetas para lectores de pantalla | 0 | 0 | 0 | Todas |
| Indicación de dónde está el teclado | No | No | No | Sí |

No se han probado un móvil físico, un iPhone, guantes, pleno sol ni un lector de pantalla.

---

## 4. Inventario de funciones

Es la lista de control de las fases siguientes: nada se da por terminado si falta una de estas filas.

- **Conservar:** se lleva tal cual, con el diseño nuevo.
- **Unificar:** se repite en varias apps y pasa a ser una sola pieza.
- **Rehacer:** hace falta, pero hoy falla o estorba.
- **Preguntar:** creo que sobra o depende de ti. **No se elimina ninguna sin tu aprobación.**

| | conservar | unificar | rehacer | preguntar | Total |
|---|---|---|---|---|---|
| Incidencias | 68 | 10 | 25 | 3 | 106 |
| Preventivos | 48 | 13 | 37 | 9 | 107 |
| Vegetación | 75 | 31 | 36 | 7 | 149 |

**Lo que pasa a ser común:** acceso y cuentas, técnicos, notificaciones, visor de fotos y documentos, comentarios con menciones, tema claro y oscuro, copias y salida de documentos. Los avisos de Ibiza y las incidencias de Vigo comparten base, cada uno con sus categorías y su aeropuerto.

### Inventario · Incidencias

Roles según la interfaz: **T** técnico, **A** administración, **V** solo lectura, **S** superadministrador (una única cuenta), **P** público sin sesión. V* = lo ve, pero no se guarda (I-A22).

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| I-1 | Acceso | Entrar con correo y contraseña (Intro pasa de campo y entra) | P | js/13-auth-privada.js:2; js/04-utils-render.js:96-99 | unificar |  |
| I-2 | Acceso | Entrar como técnico: elegir nombre y PIN numérico | P | js/17-navegacion.js:2; js/04-utils-render.js:107-113 | rehacer | I-A19, I-A20 |
| I-3 | Acceso | «¿Olvidaste tu contraseña?»: correo de recuperación | P | js/13-auth-privada.js:107 | conservar |  |
| I-4 | Acceso | «Solicitar acceso» con el correo | P | js/15-solicitudes.js:2-49 | conservar | Avisar al superadministrador |
| I-5 | Acceso | Mensajes: incorrecto, pendiente de aprobación, sin acceso, sin conexión | P | js/13-auth-privada.js:87-102 | conservar | Añadir «bloqueado, espera» |
| I-6 | Acceso | Indicador sincronización / modo local | P | js/04-utils-render.js:115 | rehacer |  |
| I-7 | Acceso | Modo local sin Firebase (datos en el navegador) | – | js/03-firebase.js:123-126, 206 | preguntar | Sin uso real; sustituir por trabajo sin conexión |
| I-8 | General | Salir | T A V | js/17-navegacion.js `logout` | conservar | I-A7 |
| I-9 | General | Tema claro/oscuro, recordado en el dispositivo | T A V | js/02-tema.js | conservar | Añadir automático |
| I-10 | General | Pestañas; recuerda la posición de cada una | A V | js/04-utils-render.js:140; js/17-navegacion.js `setTab` | rehacer |  |
| I-11 | General | Ocultar pestañas por usuario | A V | js/01-state.js:32; js/16-config-panel.js:91 | conservar | Con bloqueo real |
| I-12 | General | Botón flotante «+» para crear | A V* | js/04-utils-render.js:135 | conservar | El técnico no puede crear: ver G |
| I-13 | General | Mensajes breves de resultado (2,4 s) | todos | js/04-utils-render.js:63 | rehacer |  |
| I-14 | General | Rótulo «Entorno de pruebas» | todos | index.html | conservar | Solo en test |
| I-15 | General | Actualización en vivo con cambios ajenos | T A V | js/03-firebase.js:47-112 | conservar |  |
| I-16 | Incidencias | Contadores por estado que filtran al pulsar (8 oficina, 3 técnico) y «Todas» | T A V | js/04-utils-render.js:139-210 | unificar | Otra pulsación quita el filtro |
| I-17 | Incidencias | Búsqueda por texto, ubicación, técnico y referencia | T A V | js/04-utils-render.js:230; js/17-navegacion.js `setBusq` | conservar | Sin quitar tildes; no busca por número |
| I-18 | Incidencias | Filtro por categoría con recuento y pendientes/completadas | T A V | js/12-comentarios-nueva-inc.js:131-167 | conservar | «En curso» siempre 0 |
| I-19 | Incidencias | Orden: fecha de apertura descendente; en Completado, fecha de resolución | T A V | js/04-utils-render.js:232 | conservar |  |
| I-20 | Incidencias | Tarjeta: referencia, NUEVO, estado, ubicación, fecha, categoría, nº fotos y comentarios | T A V | js/04-utils-render.js:235-279 | rehacer |  |
| I-21 | Incidencias | Bandas MÁXIMO y OBRA MENOR | A | js/04-utils-render.js:259-260 | conservar |  |
| I-22 | Incidencias | Cambiar estado desde la tarjeta (los 8) | T A V* | js/03-firebase.js:221-261 | conservar | Limitar por rol |
| I-23 | Incidencias | Cambiar categoría desde la tarjeta | T A V* | js/03-firebase.js:263-301 | conservar |  |
| I-24 | Incidencias | Material solicitado / listo / quitar desde la tarjeta | A | js/04-utils-render.js:248-253; js/03-firebase.js:210 | conservar | «Solicitado» solo en Espera de material |
| I-25 | Incidencias | Banda con el estado del presupuesto | T A V | js/04-utils-render.js:241 | unificar | I-A11 |
| I-26 | Nueva | Crear: MÁXIMO, Obra menor, descripción obligatoria, referencia, ubicación, fecha, técnico, categoría, descripción ampliada | A V* | js/12-comentarios-nueva-inc.js:80-127 | conservar | Falta prioridad y fecha prevista |
| I-27 | Nueva | Hasta 5 fotos al crear | A | js/12-comentarios-nueva-inc.js:110 | conservar |  |
| I-28 | Nueva | Número automático y aviso «Nueva incidencia» a todos | auto | js/12-comentarios-nueva-inc.js:118-124 | conservar |  |
| I-29 | Ficha | Abrir desde lista, presupuestos, albaranes, estadísticas, certificación y avisos | T A V | js/10-sheets-detalle.js:6 | conservar |  |
| I-30 | Ficha | Cerrar con aspa o tocando fuera | T A V | js/10-sheets-detalle.js:117-122 | rehacer | I-A6 |
| I-31 | Ficha | Editar título, referencia, ubicación, técnico, fecha, categoría, descripción | A | js/10-sheets-detalle.js:36-50, 113 | conservar |  |
| I-32 | Ficha | Ver título, descripción y ubicación | T V | js/10-sheets-detalle.js:52, 115, 129 | conservar |  |
| I-33 | Ficha | Marcar «Incluir en MAXIMO» y «Obra Menor» (guardan al instante) | A | js/10-sheets-detalle.js:247-278 | conservar | Mezcla guardado inmediato y con botón |
| I-34 | Ficha | Cambiar estado (8 botones). Pone fecha si se completa y técnico si estaba vacío | T A V* | js/10-sheets-detalle.js:157-170 | conservar |  |
| I-35 | Ficha | Fecha de resolución, hora inicio y fin | T A V* | js/10-sheets-detalle.js:135-136 | conservar | No calcula duración |
| I-36 | Ficha | Material, observaciones, comentario técnico | T A V* | js/10-sheets-detalle.js:137-139 | conservar | Tres textos parecidos: ver G |
| I-37 | Ficha | Añadir fotos (varias, máx. 5) y borrar con confirmación | T A V* | js/11-fotos.js:2-15, 300, 614 | rehacer |  |
| I-38 | Fotos | Visor: flechas, contador, deslizar, teclado ← → Esc, cerrar al tocar | T A V | js/11-fotos.js:21-87 | conservar | Esc solo con más de una foto |
| I-39 | Ficha | Estado de presupuesto a mano (6 opciones) | A | js/10-sheets-detalle.js:143; js/14-notificaciones.js:208-218 | rehacer | I-A11 |
| I-40 | Ficha | «Presupuesto subcontrata» que habilita el pedido | A | js/10-sheets-detalle.js:84; 279 | unificar |  |
| I-41 | Ficha | Adjuntar, ver, descargar y borrar pedidos (PDF, Excel, ODS) | A | js/11-fotos.js:332-391 | conservar | 1 uso |
| I-42 | Ficha | Ídem PDF de subcontratas | A | js/11-fotos.js:312, 393, 606 | conservar |  |
| I-43 | Ficha | Ídem PDF propio de la empresa | A | js/11-fotos.js:428, 501, 543 | conservar |  |
| I-44 | Ficha | Aprobar / no OK (interno) | A | js/11-fotos.js:485-497, 582-604 | unificar | I-A13 |
| I-45 | Ficha | Aprobar y retirar aprobación AENA | A | js/11-fotos.js:454-480, 552-580 | unificar |  |
| I-46 | Ficha | Comentarios: escribir (Intro), borrar (el propio; administración, todos) | T A V* | js/12-comentarios-nueva-inc.js:1-77 | conservar |  |
| I-47 | Ficha | Menciones @técnico y @usuario con sugerencias (6) y avisos | T A | js/14-notificaciones.js:39-91; js/12-comentarios-nueva-inc.js:22-62 | conservar | I-A24 |
| I-48 | Ficha | Historial: 4 últimos cambios y «Borrar» | A | js/10-sheets-detalle.js:54-68, 205 | rehacer |  |
| I-49 | Ficha | Eliminar incidencia con doble confirmación | A | js/10-sheets-detalle.js:193 | rehacer | Papelera |
| I-50 | Ficha | Guardar cambios | T A V* | js/10-sheets-detalle.js:172 | rehacer |  |
| I-51 | Documentos | Visor PDF página a página, «Página X / Y» | T A V | js/11-fotos.js:112-182 | conservar | Actualizar librería |
| I-52 | Documentos | Visor Excel/ODS/CSV con hojas y zoom | T A V | js/11-fotos.js:184-265 | conservar | Actualizar librería |
| I-53 | Documentos | Visor Word/PowerPoint mediante Microsoft | T A V | js/11-fotos.js:292 | preguntar | El archivo pasa por un tercero |
| I-54 | Documentos | Descargar, cerrar, aviso si no se puede ver | T A V | js/11-fotos.js:175-180, 277 | conservar |  |
| I-55 | Presupuestos | 6 contadores-filtro: Project Mgr, Admin, aprobación, interno, AENA, todos | A V | js/08-informe-albaranes.js:107-125 | conservar |  |
| I-56 | Presupuestos | Buscar y borrar búsqueda | A V | js/08-informe-albaranes.js:128; 244 | conservar |  |
| I-57 | Presupuestos | Qué falta: subcontratas, empresa | A V | js/08-informe-albaranes.js:165-168 | conservar |  |
| I-58 | Presupuestos | % Margen en la tarjeta (Intro o al salir) | A | js/08-informe-albaranes.js:170, 336 | rehacer | I-A12 |
| I-59 | Presupuestos | Aprobar interno con confirmación | A V* | js/08-informe-albaranes.js:349 | unificar |  |
| I-60 | Presupuestos | Rechazar con motivo opcional; quitar etiqueta de rechazado | A V* | js/08-informe-albaranes.js:392, 415 | rehacer |  |
| I-61 | Presupuestos | Aprobar AENA; retirar aprobación interna | A V* | js/08-informe-albaranes.js:357, 383 | unificar |  |
| I-62 | Presupuestos | Marcas «Enviado» (tras interno) y «Ejecutado» (tras AENA) | A V* | js/08-informe-albaranes.js:179-188, 367-382 | conservar | Con fecha |
| I-63 | Presupuestos | Selector rápido de estado (6) | A V* | js/08-informe-albaranes.js:252-334 | rehacer | Permite saltos |
| I-64 | Presupuestos | Aviso a todos en cada cambio | auto | js/08-informe-albaranes.js:332 | conservar |  |
| I-65 | Albaranes | Crear con el cursor en el título | A V* | js/07-albaranes.js:181 | conservar |  |
| I-66 | Albaranes | Editar título (al salir del campo) | A V* | js/07-albaranes.js:125, 191 | conservar |  |
| I-67 | Albaranes | Adjuntar varios archivos (imagen, PDF, Office, txt, csv, zip) | A V* | js/07-albaranes.js:58-62, 219 | conservar | Aquí un fallo no descarta el resto |
| I-68 | Albaranes | Ver imagen (deslizar), PDF, abrir otros; quitar archivo | A V | js/07-albaranes.js:35-57, 243 | conservar | Quitar no pide confirmación |
| I-69 | Albaranes | Asociar incidencia con buscador; abrirla; quitarla | A V* | js/07-albaranes.js:65-115, 148-209 | conservar |  |
| I-70 | Albaranes | Eliminar con confirmación | A V* | js/07-albaranes.js:211 | conservar |  |
| I-71 | Albaranes | Orden: último creado primero | A V | js/07-albaranes.js:26 | conservar |  |
| I-72 | Albaranes | Rango de fechas, quitar filtro e informe PDF | A V | js/07-albaranes.js:8-17; js/08-informe-albaranes.js:70 | conservar | F3 |
| I-73 | Estadísticas | Gráfico mensual: completadas, pendientes, total; flechas de mes | A V | js/05-estadisticas.js:9-36, 220-233 | rehacer |  |
| I-74 | Estadísticas | Listado plegable de completadas del mes | A V | js/05-estadisticas.js:38-58 | conservar |  |
| I-75 | Estadísticas | Completadas por técnico y «Sin asignar» | A V | js/05-estadisticas.js:60-98 | conservar |  |
| I-76 | Estadísticas | Rango e informe de evidencias PDF | A V | js/05-estadisticas.js:100-130; js/09-exportar-pdf.js:74 | conservar | F2 |
| I-77 | Estadísticas | Resumen por estado con porcentajes | A V | js/05-estadisticas.js:112-119, 243 | conservar |  |
| I-78 | Estadísticas | Segundo rango con listas: MÁXIMO, Obra menor | A V | js/05-estadisticas.js:132-195 | conservar |  |
| I-79 | Estadísticas | Lista de incidencias con material | A | js/05-estadisticas.js:197-216 | conservar |  |
| I-80 | Certificación | Periodo desde/hasta (común a todos) | A V | js/06-certificacion.js:272-286, 557 | rehacer | Por mes |
| I-81 | Certificación | Emitir PDF | A V | js/06-certificacion.js:576 | rehacer | I-A4, I-A8 |
| I-82 | Certificación | Datos: expediente, nº, empresa (7 campos), cliente (2), vista de firmas | A | js/06-certificacion.js:288-332, 802 | conservar | Por certificación |
| I-83 | Certificación | Importe fijo | A | js/06-certificacion.js:227, 765 | rehacer | Con vigencia |
| I-84 | Certificación | Penalizaciones: añadir, descripción, importe, quitar | A | js/06-certificacion.js:232-248, 774-800 | rehacer | Por mes |
| I-85 | Certificación | Resumen: neto, cap. 2, cap. 3, total | A V | js/06-certificacion.js:216-269 | conservar |  |
| I-86 | Certificación | Materiales del mes: elegir mes, flechas, desplegar | A V | js/06-certificacion.js:416-455, 884-918 | conservar | Mes independiente del periodo |
| I-87 | Certificación | Línea de material: cantidad, material, precio, total, quitar | A | js/06-certificacion.js:348-392, 856-882 | conservar |  |
| I-88 | Certificación | Buscar en el Listado y copiar precio; alta de material desde la línea | A | js/06-certificacion.js:364-406, 977-1038 | conservar |  |
| I-89 | Certificación | Incidencias con material: sin facturar / facturadas, plegables | A V | js/06-certificacion.js:155-213 | unificar |  |
| I-90 | Certificación | Obras menores: ídem, con importe | A V | js/06-certificacion.js:144-150, 833 | conservar |  |
| I-91 | Certificación | Marcar «Facturada» y elegir mes | A V* | js/06-certificacion.js:125-137, 812-831 | rehacer | Entra en certificación |
| I-92 | Listado | Ver materiales y precio; añadir, renombrar, cambiar precio, borrar | A | js/06-certificacion.js:515-547, 922-975 | conservar | Con vigencia de precio |
| I-93 | Avisos | Campana con contador, agrupados por incidencia, abrir, limpiar todo | A V | js/14-notificaciones.js:96-171 | conservar |  |
| I-94 | Avisos | Menciones del técnico, limpiar todo | T | js/17-navegacion.js `abrirNotifsTec` | unificar | No abre la incidencia |
| I-95 | Avisos | Preferencias: menciones, nueva incidencia, presupuestos, correo | A V | js/16-config-panel.js:29-46; js/14-notificaciones.js:30 | conservar |  |
| I-96 | Avisos | Correo (EmailJS) si está activado | auto | js/18-emailjs.js | rehacer | F5 |
| I-97 | Configuración | Técnicos: añadir y eliminar | A V* | js/16-config-panel.js:2-15, 48-61 | conservar |  |
| I-98 | Cuentas | Aprobar solicitud con rol y secciones; rechazar | S | js/15-solicitudes.js:106, 202 | conservar |  |
| I-99 | Cuentas | Crear o activar usuario con rol | S | js/13-auth-privada.js:121 | conservar |  |
| I-100 | Cuentas | Cambiar rol, secciones, restablecer contraseña, eliminar | S | js/15-solicitudes.js:169-199; js/13-auth-privada.js:179-203 | conservar |  |
| I-101 | Cuentas | Cambiar el PIN de técnicos (4 a 8 cifras) | S | js/13-auth-privada.js:205 | rehacer |  |
| I-102 | Cuentas | Contador de solicitudes en el engranaje | S | js/13-auth-privada.js:40-51 | conservar |  |
| I-103 | Copias | Subir copia, últimas 10 y punto rojo si pasan 24 h | S (el punto, A V) | js/17-navegacion.js `backupJSON`; js/04-utils-render.js:171 | rehacer | El punto lo ve toda la oficina, pero solo el superadministrador puede hacer la copia |
| I-104 | Copias | Copia diaria automática (21:30 UTC); conserva 20 | auto | scheduled-backup.mjs | rehacer |  |
| I-105 | Automático | Conversión de «EN CURSO» a «ESPERA DE APROBACIÓN» | auto | js/03-firebase.js:50-52 | preguntar | Ya no hay casos |
| I-106 | Informes | Pestaña nueva con «Volver a la app» e «Imprimir / Guardar PDF»; aviso si se bloquean ventanas | A V | js/04-utils-render.js:15 | rehacer | PDF directo |

Código sin acceso desde la interfaz: catálogo dentro de Certificación (`js/06-certificacion.js:457-485`), referencia de expediente por incidencia (`certifExpediente`, `js/06-certificacion.js:640`), `toggleSubcontrataDet` fuera de administración.

### Inventario · Preventivos

Roles según la interfaz: T técnico, A administrador, S superadministrador, V visor. «No guarda» = afectado por el hallazgo P-A2.

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| P-1 | Acceso | Entrar con correo y contraseña | A S V | js/08-auth.js:2 | unificar |  |
| P-2 | Acceso | Recuperar contraseña | todos | js/08-auth.js:66 | conservar |  |
| P-3 | Acceso | Solicitar acceso con el correo | todos | js/08-auth.js:78, 95 | unificar | Rol lo elige quien aprueba |
| P-4 | Acceso | Técnico: elegir nombre y PIN | T | js/07-navegacion.js:24 | rehacer | Identidad por persona |
| P-5 | Acceso | Indicador "Sincronización activa / Modo local" | todos | js/03-render.js:48 | rehacer | No refleja la cobertura |
| P-6 | General | Tema claro u oscuro, recordado en el equipo | todos | js/03-render.js:3, 7 | conservar |  |
| P-7 | General | Salir | todos | js/07-navegacion.js:46, js/08-auth.js:55 | rehacer |  |
| P-8 | General | Aviso automático si te cambian el rol | A V | js/08-auth.js:31 | conservar |  |
| P-9 | General | Mensajes breves de 2,5 s | todos | js/02-generador.js:476 | rehacer | Los errores no deben desaparecer solos |
| P-10 | Técnico | Semanas anteriores (3), con contador de pendientes | T | js/03-render.js:60-129 | conservar |  |
| P-11 | Técnico | Esta semana, con contador | T | js/03-render.js:73 | rehacer | Debe incluir hoy |
| P-12 | Técnico | Próximas 3 semanas | T | js/03-render.js:104 | conservar |  |
| P-13 | Técnico | Vista Hoy (eliminada en la actual) | — | js/03-render.js:73 | rehacer | La pide el encargo |
| P-14 | Calendario | Semana lunes a viernes, hoy resaltado y hechos/total por día | todos | js/03-render.js:136, 229 | rehacer | En móvil, lista |
| P-15 | Calendario | Tarjeta con nombre, periodicidad, estado y rojo si atrasado; abre ficha | todos | js/03-render.js:328 | conservar |  |
| P-16 | Calendario | Arrastrar a otro día | A S | js/06-tipos.js:3-36 | rehacer | No guarda. Añadir campo de fecha |
| P-17 | Preventivos | Cajas Hoy, Atrasados, Completados, Pendientes y Total | A S V | js/04-panel-admin.js:33 | rehacer |  |
| P-18 | Preventivos | Mes anterior, actual y posterior | A S V | js/04-panel-admin.js:52, js/07-navegacion.js:89 | rehacer | Navegar sin límite |
| P-19 | Preventivos | Filtrar por tipo | A S V | js/07-navegacion.js:70 | conservar |  |
| P-20 | Preventivos | Filtrar por estado | A S V | js/07-navegacion.js:71 | conservar | Añadir técnico y atrasados |
| P-21 | Preventivos | Botón "+" | A S (V lo ve) | js/04-panel-admin.js:72 | conservar |  |
| P-22 | Crear | Elegir tipo, título propio, fecha y técnico | A S | js/06-tipos.js:539 | conservar | No guarda |
| P-23 | Crear | Recurrencia: única, diaria, semanal, quincenal, mensual, trimestral, semestral, anual | A S | js/06-tipos.js:562 | rehacer |  |
| P-24 | Crear | Duración de 1 a 20 días laborables | A S | js/06-tipos.js:573 | preguntar | Ningún registro la usa |
| P-25 | Crear | Atajo "+ Nuevo tipo" | A S | js/06-tipos.js:549 | conservar |  |
| P-26 | Crear | Evitar duplicados por tipo y fecha | auto | js/06-tipos.js:679 | conservar | Hoy ignora los manuales |
| P-27 | Histórico | Elegir mes, de abril 2026 a seis meses vista | A S V | js/04-panel-admin.js:87 | rehacer | Abrir en el mes actual |
| P-28 | Histórico | Total, completados y porcentaje por color | A S V | js/04-panel-admin.js:117 | conservar |  |
| P-29 | Histórico | Calendario del mes, abre fichas | A S V | js/04-panel-admin.js:134 | conservar |  |
| P-30 | Estadísticas | Barras completados, pendientes y total, mes a mes | A S V | js/04-panel-admin.js:240 | conservar | No permite meses futuros |
| P-31 | Estadísticas | Lista plegable de completados del mes, abre ficha | A S V | js/04-panel-admin.js:450 | conservar |  |
| P-32 | Estadísticas | Completados y pendientes por técnico, y "Sin asignar" | A S V | js/04-panel-admin.js:292, 462 | conservar | Revisar definición |
| P-33 | Estadísticas | Informe de evidencias por fechas, todos los tipos | A S V | js/04-panel-admin.js:467 | rehacer | Documento 2 |
| P-34 | Estadísticas | Informe por tipo, con el mismo filtro | A S V | js/04-panel-admin.js:346, js/10-notificaciones.js:221 | rehacer | Documento 3 |
| P-35 | Estadísticas | Quitar filtro de fechas | A S V | js/04-panel-admin.js:340 | conservar |  |
| P-36 | Estadísticas | Material de aseos por fechas, en barras | A S V | js/04-panel-admin.js:366 | conservar |  |
| P-37 | Ficha | Ver descripción, nota y herramienta | todos | js/05-ficha.js:71 | conservar |  |
| P-38 | Ficha | Editar título del tipo para toda la serie | A S | js/05-ficha.js:25, 1739 | rehacer | Llevar al editor |
| P-39 | Ficha | Editar descripción, nota y herramienta del tipo | A S | js/05-ficha.js:61, 1715 | rehacer | Graba en cada tecla |
| P-40 | Ficha | Asignar técnico | A S | js/05-ficha.js:80 | conservar | No avisa al técnico |
| P-41 | Ficha | Asignación automática al técnico que completa | T | js/05-ficha.js:1283 | conservar |  |
| P-42 | Ficha | Ver recurrencia y cambiarla, con duración | A S | js/05-ficha.js:88, 1514 | rehacer | No guarda |
| P-43 | Ficha | Estado: Pendiente y Completado | T (V lo ve) | js/05-ficha.js:96, 1277 | rehacer | No guarda sin "Guardar" |
| P-44 | Ficha | Estado: además Pend. aprobación y N/A | A S | js/05-ficha.js:96 | preguntar | Ninguno se ha usado |
| P-45 | Ficha | Aviso ACS: "Próximo viernes toca…" y "Hoy es el día ACS" | todos | js/05-ficha.js:32 | preguntar |  |
| P-46 | Ficha | Ubicación automática del ciclo ACS | todos | js/05-ficha.js:294, 1687 | conservar |  |
| P-47 | Ficha | Ubicación mensual de Red Localizada, con el ciclo a la vista | todos | js/05-ficha.js:305, 1703 | conservar |  |
| P-48 | Ficha | Número con unidad, ayuda y aviso | todos | js/05-ficha.js:428 | rehacer |  |
| P-49 | Ficha | Botón "N/A" en números y textos cortos | todos | js/05-ficha.js:438 | conservar | Se usa: 70 veces |
| P-50 | Ficha | Número de zona crítica, "NO ENTRAR · REVISAR A DISTANCIA" | todos | js/05-ficha.js:388 | conservar | Seguridad |
| P-51 | Ficha | Sí / No, y volver a tocar para borrar | todos | js/05-ficha.js:271, 1236 | conservar |  |
| P-52 | Ficha | "¿Dónde?" opcional en Sí/No | todos | js/05-ficha.js:280 | conservar |  |
| P-53 | Ficha | Selector de opciones, texto corto y texto largo | todos | js/05-ficha.js:283-292 | conservar |  |
| P-54 | Ficha | Fotos por campo, varias a la vez, y quitar | todos | js/05-ficha.js:409, 553, 569 | rehacer |  |
| P-55 | Ficha | Fotos generales: añadir y borrar | todos | js/05-ficha.js:122, 539, 579 | rehacer | En Pozos están ocultas |
| P-56 | Ficha | Ver fotos en grande: flechas, contador, deslizar, teclado y Escape | todos | js/05-ficha.js:904-970 | unificar |  |
| P-57 | Ficha | Checklist con hecho y N/A | todos | js/05-ficha.js:450, 1187-1231 | conservar | Sin datos todavía |
| P-58 | Ficha | Observaciones | todos | js/05-ficha.js:143 | conservar |  |
| P-59 | Aseos | Filas de ubicación, unidades y material: añadir, borrar, limpiar | todos | js/05-ficha.js:133, 586, 734, 876-885 | conservar |  |
| P-60 | Aseos | Buscar ubicación entre 30 | todos | js/05-ficha.js:670-700 | conservar |  |
| P-61 | Aseos | Buscar material | todos | js/05-ficha.js:701-733 | conservar |  |
| P-62 | Aseos | Gestionar materiales: añadir (también con Intro) y quitar | todos | js/05-ficha.js:845-871 | rehacer |  |
| P-63 | Plano | Ver plano: acercar, alejar, restablecer, arrastrar y pellizcar | todos | js/05-ficha.js:739-824 | conservar | Imagen fija, solo en Vegetación |
| P-64 | Plano | Tabla plegable de 16 parcelas | todos | js/05-ficha.js:327 | conservar |  |
| P-65 | Ficha | Guardar preventivo | T A S (V lo ve) | js/05-ficha.js:1304 | rehacer |  |
| P-66 | Ficha | Exportar PDF | todos | js/05-ficha.js:1632 | rehacer | Documento 1 |
| P-67 | Ficha | Eliminar este | A S | js/05-ficha.js:1489 | rehacer | No guarda. Mejor anular con motivo |
| P-68 | Ficha | Eliminar toda la recurrencia, con número de pendientes | A S | js/05-ficha.js:1500 | rehacer | No guarda |
| P-69 | Ficha | Comentarios | T A S | js/05-ficha.js:164, 1397 | conservar |  |
| P-70 | Ficha | Mencionar con @, sugerencias y teclado | T A S | js/05-ficha.js:1432-1482 | rehacer |  |
| P-71 | Ficha | Borrar comentario | A S | js/05-ficha.js:1426 | preguntar |  |
| P-72 | Ficha | Ver historial | todos | js/05-ficha.js:190 | conservar | Nombres legibles, no códigos |
| P-73 | Ficha | Borrar historial | A S | js/05-ficha.js:1483 | preguntar | Recomiendo no conservar |
| P-74 | Avisos | Campana con número sin leer | todos | js/10-notificaciones.js:17 | unificar |  |
| P-75 | Avisos | Lista agrupada por preventivo; abrir marca leído | todos | js/10-notificaciones.js:141 | rehacer | Debe abrir la ficha |
| P-76 | Avisos | Limpiar todo | todos | js/10-notificaciones.js:111 | conservar |  |
| P-77 | Avisos | Preferencias: menciones y nuevo preventivo | A S (V falla) | js/10-notificaciones.js:103, 185 | unificar | El técnico no tiene |
| P-78 | Configuración | Técnicos: añadir y eliminar | A S (V lo ve) | js/09-config-panel.js:101, 209 | unificar |  |
| P-79 | Configuración | Tipos: lista, nuevo, editar y eliminar personalizados | A S (V lo ve) | js/09-config-panel.js:118, js/06-tipos.js:523 | conservar |  |
| P-80 | Editor de tipos | Nombre, periodicidad (8), día fijo, color, herramienta, descripción y nota | A S | js/06-tipos.js:181-222 | conservar |  |
| P-81 | Editor de tipos | 8 bloques: título, subtítulo, texto, imagen, campo, checklist, fotos, observaciones | A S | js/06-tipos.js:81 | conservar |  |
| P-82 | Editor de tipos | 10 clases de campo | A S | js/06-tipos.js:93 | conservar | Ver D.5 |
| P-83 | Editor de tipos | Unidad, aviso, texto de ayuda, opciones y "¿Dónde?" | A S | js/06-tipos.js:254-272 | rehacer |  |
| P-84 | Editor de tipos | Reordenar arrastrando o con flechas, ocultar y borrar bloques | A S | js/06-tipos.js:360-417 | conservar |  |
| P-85 | Editor de tipos | Imagen de referencia subida | A S | js/06-tipos.js:441 | conservar |  |
| P-86 | Editor de tipos | Convertir un tipo clásico en bloques sin perder datos | auto | js/06-tipos.js:120 | unificar | Solo para migrar |
| P-87 | Cuentas | Aprobar solicitud con rol, o rechazar | S | js/09-config-panel.js:275, 336 | unificar |  |
| P-88 | Cuentas | Cambiar rol | S | js/09-config-panel.js:317 | unificar |  |
| P-89 | Cuentas | Enviar restablecimiento de contraseña | S | js/09-config-panel.js:353 | unificar |  |
| P-90 | Cuentas | Eliminar usuario | S | js/09-config-panel.js:344 | rehacer | No elimina la cuenta de acceso |
| P-91 | Cuentas | Crear o activar usuario | S | js/09-config-panel.js:363 | unificar |  |
| P-92 | Cuentas | Cambiar el PIN de técnicos | S | js/09-config-panel.js:239 | rehacer |  |
| P-93 | Cuentas | Número de solicitudes pendientes en la tuerca | S | js/10-notificaciones.js:37 | conservar |  |
| P-94 | Copias | Copia manual | S | js/09-config-panel.js:404 | rehacer | Fuera de git |
| P-95 | Copias | Antigüedad e historial (10 últimas) | S | js/09-config-panel.js:29 | unificar |  |
| P-96 | Copias | Copia automática nocturna, 21:30 UTC | auto | scheduled-backup.mjs | rehacer | 22:30 en invierno, 23:30 en verano |
| P-97 | Automático | Generar los que faltan, 6 meses vista | auto | js/02-generador.js:60 | rehacer | En servidor |
| P-98 | Automático | Repartir mensuales en el día con menos carga | auto | js/04-panel-admin.js:604 | preguntar | Deshace cambios manuales |
| P-99 | Automático | Quitar mensuales duplicados | auto | js/02-generador.js:2 | rehacer | Innecesario con clave única |
| P-100 | Automático | Poner al día nombre y periodicidad en registros | auto | js/01-firebase.js:180-222 | rehacer |  |
| P-101 | Automático | Plan inicial abril-octubre 2026 | auto | js/02-generador.js:254 | rehacer | Origen del plan falso |
| P-102 | Automático | Actualización en directo entre equipos | auto | js/01-firebase.js:9 | conservar | Con conflictos resueltos |
| P-103 | Oculta | Visor de PDF, Excel (hojas y zoom) y Office | nadie | js/05-ficha.js:972-1185 | preguntar | Sin acceso |
| P-104 | Oculta | Regenerar preventivos faltantes | nadie | js/07-navegacion.js:58 | preguntar | Sin botón |
| P-105 | Oculta | "Material utilizado" libre | nadie | js/05-ficha.js:148 | preguntar | Campo vacío en los 929 |
| P-106 | Documentos | Barra "Volver a la app" e "Imprimir / Guardar PDF" | todos | js/02-generador.js:459 | unificar |  |
| P-107 | General | Franja "Entorno de pruebas" | todos | index.html | conservar | Solo en test |

### Inventario · Vegetación

Roles: **S** superadministrador, **A** administrador, **T** técnico, **V** visor (solo mira). "Todos" = S, A, T, V. Son los que marca la pantalla, no los que permiten las reglas (ver V-A12 y V-A19). Las pestañas visibles dependen además de las secciones asignadas a cada cuenta.

#### Acceso, cabecera y ajustes

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-1 | Acceso | Entrar con correo y contraseña (botón o Enter) | S A V | js/03-auth-roles.js:3, js/07-render-shell.js:8 | unificar |  |
| V-2 | Acceso | Entrar como técnico: elegir nombre y escribir PIN | T | js/03-auth-roles.js:86 | rehacer | V-A18 |
| V-3 | Acceso | "He olvidado la contraseña": envía correo | S A V | js/03-auth-roles.js:341 | unificar |  |
| V-4 | Acceso | Solicitar acceso (formulario) | Sin cuenta | js/03-auth-roles.js:351, 368 | rehacer | V-A12 |
| V-5 | Acceso | Mensajes de error, botón "Entrando…" y borde rojo del PIN | Todos | js/03-auth-roles.js:3-125 | conservar |  |
| V-6 | Todas | Cinta "ENTORNO DE PRUEBAS" | Todos | index.html | unificar |  |
| V-7 | Todas | Indicador de conexión y sincronización | Todos | js/02-firebase-init.js:108, js/07-render-shell.js:72 | rehacer | Debe mostrar lo pendiente |
| V-8 | Cabecera | Salir (borra además la ubicación del técnico) | Todos | js/03-auth-roles.js:323 | unificar |  |
| V-9 | Cabecera | Tema claro/oscuro, recordado en el dispositivo | Todos | js/00-helpers.js:139, 158 | unificar |  |
| V-10 | Cabecera | Pestañas Planificación, Plano, Desbroce, Revisiones y Estadísticas según secciones | Todos | js/07-render-shell.js:108, 134 | unificar |  |
| V-11 | Cabecera | Campana con contador de no leídas | Todos | js/07-render-shell.js:72 | unificar |  |
| V-12 | Notificaciones | Abrir la lista (las marca como leídas) | Todos | js/05-notificaciones.js:33, 132, 164 | unificar |  |
| V-13 | Notificaciones | Tocar una para abrir su aviso | Todos | js/05-notificaciones.js:142, 177 | unificar |  |
| V-14 | Notificaciones | Limpiar todas | Todos | js/05-notificaciones.js:44, 53 | unificar |  |
| V-15 | Notificaciones | Aviso en la app y, si se activa, por correo, al mencionar o crear aviso | S A V | js/05-notificaciones.js:3, 22, 71 | rehacer | V-A26 |
| V-16 | Ajustes | Engranaje con contador de solicitudes pendientes | A (contador S) | js/07-render-shell.js:72, js/03-auth-roles.js:50 | unificar |  |
| V-17 | Ajustes, Notificaciones | Activar o no: menciones, avisos nuevos, correo | A | js/05-notificaciones.js:63, js/06-config-panel.js:3 | unificar |  |
| V-18 | Ajustes, Técnicos | Añadir técnico | A | js/04-usuarios-tecnicos.js:164 | unificar |  |
| V-19 | Ajustes, Técnicos | Borrar técnico | A | js/04-usuarios-tecnicos.js:180 | unificar | No cierra su sesión |
| V-20 | Ajustes, Técnicos | Ver última ubicación e historial de un técnico | A | js/03-auth-roles.js:227, 284 | preguntar | pregunta 7 |
| V-21 | Ajustes, Cuentas | Aprobar solicitud eligiendo rol y secciones | S | js/03-auth-roles.js:392 | unificar |  |
| V-22 | Ajustes, Cuentas | Rechazar solicitud | S | js/03-auth-roles.js:437 | unificar |  |
| V-23 | Ajustes, Cuentas | Crear usuario o activar uno existente (correo, contraseña, rol, secciones) | S | js/04-usuarios-tecnicos.js:22 | unificar |  |
| V-24 | Ajustes, Cuentas | Cambiar rol | S | js/04-usuarios-tecnicos.js:62 | unificar |  |
| V-25 | Ajustes, Cuentas | Guardar las secciones visibles de cada cuenta | S | js/04-usuarios-tecnicos.js:129 | rehacer | Pasa a permisos reales |
| V-26 | Ajustes, Cuentas | Enviar restablecimiento de contraseña | S | js/04-usuarios-tecnicos.js:154 | unificar |  |
| V-27 | Ajustes, Cuentas | Eliminar usuario | S | js/04-usuarios-tecnicos.js:141 | rehacer | V-A13 |
| V-28 | Ajustes, Cuentas | Cambiar el PIN de técnicos (4 a 8 cifras) | S | js/04-usuarios-tecnicos.js:195 | rehacer | V-A18 |
| V-29 | Ajustes, Copias | Hacer copia ahora (a GitHub) | S | js/04-usuarios-tecnicos.js:220 | rehacer | V-A20 |
| V-30 | Ajustes, Copias | Aviso si hace 3 días o más sin copia; lista de las 10 últimas e instrucciones para restaurar | S | js/06-config-panel.js:118-160 | rehacer | V-A20 |

#### Plano

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-31 | Plano | Ver satélite, zonas, vallados, avisos, peligros y señales, orientado 28º con la pista | Todos | js/08-mapa.js:134, 764 | conservar |  |
| V-32 | Plano | Pellizcar, arrastrar, rueda y doble clic | Todos | js/08-mapa.js:382 | rehacer | Gestos propios por el giro |
| V-33 | Plano | Mostrar u ocultar nombres | Todos | js/08-mapa.js:25 | conservar |  |
| V-34 | Plano | Mostrar u ocultar avisos | Todos | js/08-mapa.js:32 | conservar |  |
| V-35 | Plano | Mostrar u ocultar peligros | Todos | js/08-mapa.js:39 | conservar |  |
| V-36 | Plano | Desplegar el menú de capas y la leyenda de categorías | Todos | js/08-mapa.js:59, 134 | conservar |  |
| V-37 | Plano | Mi posición en vivo y centrar en mí; aviso si el permiso está bloqueado | Todos | js/08-mapa.js:79, 113 | conservar | Solo en el móvil |
| V-38 | Plano | Ver ubicación de técnicos (menos de 5 min) y abrir su ficha | A | js/03-auth-roles.js:198, js/08-mapa.js:1030 | preguntar | pregunta 7 |
| V-39 | Plano | Ver mis últimas ubicaciones | T | js/03-auth-roles.js:301 | preguntar | pregunta 7 |
| V-40 | Plano | Tocar zona, vallado, aviso, peligro o señal para abrir su ficha | Todos | js/08-mapa.js:800-1021 | conservar |  |
| V-41 | Plano | Ver cuadros desbrozados y "hace N días" con el zoom máximo | Todos | js/08-mapa.js:828-920 | conservar |  |
| V-42 | Plano | Resaltar unos segundos lo que se abre desde otra pantalla | Todos | js/12-zonas.js:190 | conservar |  |
| V-43 | Plano | Nueva zona: tocar puntos, finalizar (mínimo 3) o cancelar | A | js/08-mapa.js:1186-1213 | conservar |  |
| V-44 | Plano | Nuevo vallado: tocar puntos, finalizar (mínimo 2) o cancelar | A | js/08-mapa.js:1216-1243 | conservar |  |
| V-45 | Plano | Nuevo aviso tocando el mapa | A T | js/08-mapa.js:1046 | conservar |  |
| V-46 | Plano | Nuevo peligro (cañas, avispas, ratones, hormigas, cucarachas, cableado, otro) | A T | js/08-mapa.js:1054 | conservar |  |
| V-47 | Plano | Nueva señal o cartel | A T | js/08-mapa.js:1065, 1095 | conservar | Sin uso en la copia (V-G11) |
| V-48 | Señal | Ver, editar nombre y color, borrar con confirmación | A T (el visor ve los botones) | js/08-mapa.js:1124-1156 | conservar | V-A8, V-A19 |
| V-49 | Plano | Tocar para asignar zonas al día, y para asignar tramos | A T según 17/20 | js/08-mapa.js:281, 300, js/19-rgs01.js:501, js/20-vallados-planificacion.js:67 | rehacer | V-A24 |

#### Zonas y desbroce

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-50 | Desbroce | Elegir zona a trabajar en el mapa | A T | js/08-mapa.js:263 | conservar |  |
| V-51 | Desbroce | Elegir la fecha del trabajo (máximo hoy) | A T | js/08-mapa.js:1570, 1590 | conservar |  |
| V-52 | Desbroce | Pintar arrastrando el dedo | A T | js/08-mapa.js:1665 | conservar |  |
| V-53 | Desbroce | Borrar cuadros | A T | js/08-mapa.js:1665 | conservar |  |
| V-54 | Desbroce | Pintar toda la zona | A T | js/08-mapa.js:1720 | conservar |  |
| V-55 | Desbroce | Freno a repintar lo hecho hace 2 días o menos, con mensaje | A T | js/01-config.js:162, js/08-mapa.js:1665 | rehacer | V-A6 |
| V-56 | Desbroce | Resumen antes de guardar: Descartar o Guardar | A T | js/08-mapa.js:1738, 1789 | conservar | Muestra el total de la zona, no lo de hoy |
| V-57 | Desbroce | Cancelar el pintado | A T | js/08-mapa.js:1655 | conservar |  |
| V-58 | Desbroce | Añadir fotos al terminar, o Saltar | A T | js/08-mapa.js:1931, 1945 | conservar |  |
| V-59 | Desbroce | Corregir un registro ya guardado | A T | js/08-mapa.js:1633, 1900 | rehacer | V-A6 |
| V-60 | Desbroce | Al terminar vuelve a Planificación si venía de ella, y añade la zona al plan del día | A T | js/08-mapa.js:1816-1870 | conservar |  |
| V-61 | Ficha zona | Ver nombre, descripción, categoría, % y m² hechos | Todos | js/12-zonas.js:130, 157 | conservar |  |
| V-62 | Ficha zona | Nuevo registro de desbroce | A T | js/12-zonas.js:176 | conservar |  |
| V-63 | Ficha zona | Historial de desbroces con fecha, % y m² | Todos | js/12-zonas.js:278 | conservar |  |
| V-64 | Ficha zona | Ver un registro en el mapa | Todos | js/12-zonas.js:253 | conservar |  |
| V-65 | Ficha zona | Cambiar la fecha de un registro (desbroce, altura o corte) | A T | js/14-fotos-registro.js:95, 108 | conservar | V-A24 |
| V-66 | Ficha zona | Añadir y borrar fotos de un registro | A T | js/14-fotos-registro.js:20, 59 | conservar |  |
| V-67 | Ficha zona | Borrar un registro | A T | js/12-zonas.js:305 | conservar | Con motivo y rastro |
| V-68 | Ficha zona | Nueva altura en cm (botón o Enter) | A T | js/12-zonas.js:341, 404 | conservar |  |
| V-69 | Ficha zona | Altura media, crecimiento por día y días hasta el límite | Todos | js/12-zonas.js:352, js/15-planificacion.js:22 | rehacer | V-A22 |
| V-70 | Ficha zona | Historial de alturas y borrar una | Todos / A T | js/12-zonas.js:388, 421 | conservar |  |
| V-71 | Ficha zona | Editar nombre, descripción, color (categoría), transparencia y textura | A | js/12-zonas.js:3, 35, 72 | conservar | Categoría explícita, no por color |
| V-72 | Ficha zona | Mover la etiqueta en el mapa | A | js/12-zonas.js:78 | conservar |  |
| V-73 | Ficha zona | Redimensionar arrastrando vértices; guardar o cancelar | A | js/12-zonas.js:95, 115 | conservar | V-A6 |
| V-74 | Ficha zona | Eliminar zona | A | js/12-zonas.js:461 | rehacer | Baja en vez de borrado |
| V-75 | Consola | Borrar las alturas de un día en todas las zonas | Quien abra la consola | js/12-zonas.js:440 | preguntar | Arreglo puntual; propongo descartar |

#### Vallados

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-76 | Ficha vallado | Ver nombre, descripción, longitud y "cortado hace N días" | Todos | js/13-vallados.js:102 | conservar |  |
| V-77 | Ficha vallado | Marcar "Cortado" con fecha (máximo hoy) y freno a duplicados recientes | A T | js/13-vallados.js:148-236 | conservar |  |
| V-78 | Ficha vallado | Marcar "No cortado" | A T | js/13-vallados.js:148 | rehacer | V-A24 |
| V-79 | Ficha vallado | Fotos al terminar, o Saltar | A T | js/13-vallados.js:237, 254 | conservar |  |
| V-80 | Ficha vallado | Historial: ver en mapa, fecha, fotos, borrar registro | Todos / A T | js/13-vallados.js:330, 343, 363 | conservar |  |
| V-81 | Ficha vallado | Editar nombre, descripción y color | A | js/13-vallados.js:26, 61 | conservar |  |
| V-82 | Ficha vallado | Redimensionar el trazado | A | js/13-vallados.js:67, 87 | conservar |  |
| V-83 | Ficha vallado | Eliminar vallado | A | js/13-vallados.js:383 | rehacer | Baja |

#### Avisos, comentarios y fotos

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-84 | Nuevo aviso | Desde Planificación: elegir marcar en el plano, usar mi posición o sin ubicación | A T | js/08-mapa.js:1158, 1174 | conservar |  |
| V-85 | Nuevo aviso | Categoría, estado, descripción y fotos | A T | js/09-avisos.js:3-104 | unificar | Con Incidencias de Vigo |
| V-86 | Nuevo aviso | Si está completado: foto obligatoria y fecha de resolución | A T | js/09-avisos.js:54, 65 | conservar |  |
| V-87 | Nuevo aviso | Incluir o no en la planificación | A T | js/09-avisos.js:18 | conservar | Los peligros nunca entran |
| V-88 | Ficha aviso | Cambiar estado (Pendiente, En progreso, Completado) y fecha de resolución | A T | js/09-avisos.js:153 | unificar |  |
| V-89 | Ficha aviso | Editar descripción | A T | js/09-avisos.js:113, 165 | unificar |  |
| V-90 | Ficha aviso | Asignar técnico | A | js/09-avisos.js:113 | unificar | Al crearlo un técnico, se le asigna |
| V-91 | Ficha aviso | Fotos: añadir (máximo 5) y borrar con confirmación | A T | js/10-fotos-cloudinary.js:3, 346 | unificar | V-A27 |
| V-92 | Ficha aviso | Comentarios con @ y lista de sugerencias; borrar comentario | A T; borrar: A todos, T los suyos | js/05-notificaciones.js:83, 122, js/11-comentarios.js:3-58 | unificar | V-A26 |
| V-93 | Ficha aviso | Historial de cambios de estado | Todos | js/09-avisos.js:113 | unificar |  |
| V-94 | Ficha aviso | Guardar cambios; eliminar aviso con confirmación | A T | js/09-avisos.js:165, 197 | unificar |  |
| V-95 | Visor de fotos | Ampliar, anterior/siguiente, flechas del teclado, Escape y deslizar | Todos | js/10-fotos-cloudinary.js:76 | unificar |  |
| V-96 | Visor de documentos | PDF, Excel y Office | Nadie: ningún botón lo abre | js/10-fotos-cloudinary.js:150-343 | preguntar | V-G12 |

#### Planificación

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-97 | Planificación | Cambiar entre Día, Semana y Mes | Todos | js/17-hoy.js:104 | unificar |  |
| V-98 | Planificación | Anterior, siguiente e "Ir a hoy" | Todos | js/17-hoy.js:79-135 | unificar |  |
| V-99 | Día | Progreso del día en % | Todos | js/17-hoy.js:165 | conservar |  |
| V-100 | Día | Actuación extraordinaria: escribir, con viñetas, y quitar | A | js/20-vallados-planificacion.js:118-178 | conservar |  |
| V-101 | Día | Avisos del día: abrir, añadir foto desde la tarjeta, crear, borrar | Todos / A T | js/20-vallados-planificacion.js:322, js/10-fotos-cloudinary.js:22 | conservar |  |
| V-102 | Día | Papeleras: marcar (guarda quién y cuándo) y fotos | A T | js/17-hoy.js:374, 385 | conservar |  |
| V-103 | Día | Desbroces de hoy: marcar como hecho o deshacer | A T | js/19-rgs01.js:445, 480 | rehacer | V-A24 |
| V-104 | Día | Desbroces de hoy: ver en mapa, corregir, foto, quitar del día | A T | js/19-rgs01.js:464, js/20-vallados-planificacion.js:322 | conservar |  |
| V-105 | Día | Asignar zona desde el mapa | A T | js/08-mapa.js:281, js/19-rgs01.js:501 | rehacer | En la ficha de zona, "Añadir a planificación" solo S |
| V-106 | Día | Tramos de vallado: marcar, deshacer, mapa, foto, quitar, asignar | A T | js/20-vallados-planificacion.js:4-88 | rehacer | V-A24 |
| V-107 | Día | Actuación puntual: crear con título, ubicación y descripción | A T | js/20-vallados-planificacion.js:89, 101 | conservar |  |
| V-108 | Día | Actuación puntual: marcar, abrir, cambiar estado y descripción, fotos, borrar | A T | js/20-vallados-planificacion.js:180-286 | conservar |  |
| V-109 | Día | Fotos del parte de trabajos: añadir y borrar | A T | js/17-hoy.js:413, 436 | conservar |  |
| V-110 | Día | Imprimir resumen del día | Todos | js/20-vallados-planificacion.js:841 | conservar |  |
| V-111 | Semana | Columnas de lunes a sábado y "Abrir día" | Todos | js/17-hoy.js:266-373 | conservar |  |
| V-112 | Semana | Generar RGS01 de la semana | Todos | js/19-rgs01.js:77 | rehacer | V-A1, V-A5 |
| V-113 | Mes | Calendario con % y color por día, y marca de actuación extraordinaria | Todos | js/17-hoy.js:204 | conservar |  |
| V-114 | Mes | Lista de actuaciones extraordinarias del mes | Todos | js/17-hoy.js:204 | conservar |  |

#### Partes

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-115 | Parte de limpieza | Rellenar 39 puestos: limpieza B/R/M, baches S/N, objetos S/N, observaciones | A T | js/17-hoy.js:533, 562 | conservar | V-A10 |
| V-116 | Parte de limpieza | "Marcar todas" con un valor | A T | js/17-hoy.js:488, 592 | conservar |  |
| V-117 | Parte de limpieza | "Retirados" automático al marcar objetos = S | Automático | js/17-hoy.js:572 | conservar |  |
| V-118 | Parte de limpieza | Canaletas: limpieza, rejillas y observaciones | A T | js/17-hoy.js:679 | conservar |  |
| V-119 | Parte de limpieza | Elegir "Realizado por"; si rellena un técnico, se pone solo su nombre | A T | js/17-hoy.js:582, 655, 671 | rehacer | V-A3 |
| V-120 | Parte de limpieza | Ver y ampliar el plano de puestos | Todos | js/17-hoy.js:533 | conservar |  |
| V-121 | Parte de limpieza | Imprimir | Todos | js/17-hoy.js:793 | conservar |  |
| V-122 | RGS02 | Recordatorio el 2º y el último miércoles | Todos | js/17-hoy.js:838 | conservar |  |
| V-123 | RGS02 | Altura y estado de 24 tramos | A T | js/17-hoy.js:958, 978 | rehacer | V-A2, V-A22 |
| V-124 | RGS02 | Vincular tramo con una o varias zonas del mapa; quitar vínculos | A T | js/17-hoy.js:852-945 | conservar |  |
| V-125 | RGS02 | La altura pasa sola al historial de las zonas vinculadas | Automático | js/17-hoy.js:978 | rehacer | V-A22 |
| V-126 | RGS02 | "Realizado por" e imprimir | A T / Todos | js/17-hoy.js:1040, 1095 | rehacer | V-A3 |
| V-127 | RGS03 | 96 elementos: OK / X y observaciones, un parte por mes | A T | js/18-rgs03.js:204, 227 | conservar | V-A10, V-A23 |
| V-128 | RGS03 | "Revisado dd/mm/aa" automático | Automático | js/18-rgs03.js:241 | rehacer | V-A23 |
| V-129 | RGS03 | "Realizado por" e imprimir | A T / Todos | js/18-rgs03.js:276, 325 | rehacer | V-A3 |

#### Revisiones y Estadísticas

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-130 | Revisiones | Grupos por categoría, plegables, con contador de urgentes y próximas | Todos | js/15-planificacion.js:162, 189 | rehacer | V-A21 |
| V-131 | Revisiones | Tarjeta con motivo, %, altura y último desbroce; abre la ficha | Todos | js/15-planificacion.js:121 | conservar |  |
| V-132 | Estadísticas | Cambiar de mes | Todos | js/16-estadisticas.js:6 | conservar |  |
| V-133 | Estadísticas | Barras por categoría: hecho, total y % | Todos | js/16-estadisticas.js:15, 93 | conservar |  |
| V-134 | Estadísticas | Desplegar el detalle por zona | Todos | js/16-estadisticas.js:93 | conservar |  |
| V-135 | Estadísticas | Descargar partes diarios del mes | Todos | js/20-vallados-planificacion.js:904 | conservar |  |
| V-136 | Estadísticas | Descargar partes de limpieza del mes | Todos | js/20-vallados-planificacion.js:856 | conservar |  |
| V-137 | Estadísticas | Descargar RGS02 del mes | Todos | js/17-hoy.js:1109 | rehacer | V-A4 |
| V-138 | Estadísticas | Descargar RGS01 del mes | Todos | js/19-rgs01.js:93 | rehacer | V-A1 |
| V-139 | Estadísticas | Descargar RGS03 del mes | Todos | js/18-rgs03.js:335 | conservar |  |
| V-140 | Estadísticas | Descargar informe mensual IBZ 546/25 | Todos | js/19-rgs01.js:394 | rehacer | V-A5, F6 |
| V-141 | Documentos | Ventana con Volver e Imprimir; espera a los mapas y reintenta hasta 3 veces | Todos | js/00-helpers.js:42-101 | rehacer | PDF directo |

#### Automatismos sin botón

| Nº | Pantalla | Función | Roles | Dónde | Propuesta | Nota |
|---|---|---|---|---|---|---|
| V-142 | Automático | Un vallado deja de estar "cortado" a los 60 días | — | js/13-vallados.js:284 | rehacer | Calcular, no borrar |
| V-143 | Automático | Los cuadros de desbroce caducan a los 60 días | — | js/01-config.js:135, js/08-mapa.js:1448 | conservar |  |
| V-144 | Automático | Pasar colores antiguos a las categorías actuales | — | js/13-vallados.js:309 | preguntar | Propongo descartarlo tras migrar |
| V-145 | Automático | Recarga sola una vez si fallan los permisos | — | js/02-firebase-init.js:3-30 | rehacer |  |
| V-146 | Automático | Copia nocturna a las 21:30 UTC, 20 copias | — | scheduled-backup.mjs | rehacer | V-A20 |
| V-147 | Automático | Envío de ubicación cada 30 s | — | js/03-auth-roles.js:169 | preguntar | pregunta 7 |
| V-148 | Automático | Cambio de rol aplicado con la sesión abierta | — | js/03-auth-roles.js:43 | unificar |  |
| V-149 | Automático | Al completar un aviso, queda solo en el día de resolución | — | js/20-vallados-planificacion.js:322 | rehacer | V-A11 |

---

## 5. Pendiente de arreglar en las apps actuales

No se ha tocado nada. En este orden, si más adelante se decide:

1. **Vegetación, partes:** que el RGS01 solo liste lo registrado y el RGS02 imprima el estado real (V-A1, V-A2).
2. **Las tres, web:** dejar de publicar la raíz del repositorio; retirar firmas, informe y plantillas (C-1).
3. **Las tres, PIN:** cambiarlo (C-3).
4. **Incidencias y Vegetación, reglas:** cerrar el paso a las sesiones sin cuenta, y en Vegetación repetir el despliegue fallido (I-A17, V-A12, C-5).
5. **Incidencias, copias:** averiguar por qué están paradas (C-4).
6. **Incidencias, navegador antiguo:** quitar la restauración automática que puede sustituir toda la base (I-A3).
7. **Preventivos, guardado:** clave propia por preventivo y permiso para crear, mover y eliminar, las dos cosas a la vez. Abrir solo el permiso empeoraría el problema (P-A1, P-A2).
8. **Preventivos, planificación:** ampliarla antes del 8 de febrero de 2027, cuando los técnicos empezarán a ver fechas que no existen en la base (P-A3).
9. **Preventivos, agua:** corregir textos y avisos cuando confirmes los valores (P-A8, P-A9).
10. **Incidencias, certificación:** mismo cálculo en pantalla y PDF, y permitir un fijo de 0 € (I-A4, I-A8).
11. **Bajas de personal:** quitar el acceso de verdad y revisar las cuentas sin rol (V-A13, I-A23).
12. **Repositorios:** retirar los automatismos con claves maestras y los datos reales de git, historial incluido (V-A14, I-A32).

---

## 6. Lo que no se ha podido revisar

| Qué | Por qué | Qué haría falta |
|---|---|---|
| Producción | Fuera de los límites | Tu confirmación de si usa el mismo código y reglas |
| Reglas publicadas, cuentas, roles reales y si el acceso anónimo está activo | No tengo acceso a la consola de Firebase | Una captura o acceso de lectura al proyecto de prueba |
| Webs de prueba de Incidencias y Preventivos | La red de esta sesión no las permite | Permitir esas dos direcciones |
| Causa de las copias paradas | Está en Netlify | Ver el registro de la función programada |
| Alcance de la cuenta de Cloudinary y de las claves de los automatismos | Compartida con producción: no se ha tocado | Tu decisión (pregunta 5) |
| Subida real de fotos y envío real de correos | Habría escrito en cuentas reales; se simuló | Cuenta de prueba separada |
| Restaurar una copia | Habría que escribir en una base real | Ensayo local en la fase 4 |
| Móvil físico, iPhone, sol, guantes, lector de pantalla | Solo hay navegador de ordenador | Prueba con un técnico en la fase 3 |
| Fondo de satélite del plano | La red no lo permite | Permitir ese servicio |
| Saltos de página al imprimir | Se revisó el contenido, no el papel | Comparar con un PDF aceptado por AENA |
| Certificaciones y partes ya entregados a AENA | No están en los repositorios | Un ejemplo de cada uno |
| Original del RGS03 | No está en el repositorio | El Excel original |
| Fallos conocidos de las librerías instaladas | No se analizaron una a una; la app nueva no las hereda | Nada por ahora |

---

## 7. Preguntas, con mi recomendación

### Las que condicionan la fase 2

| Nº | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Se han entregado a AENA partes RGS01 o RGS02 sacados de la app? | No entregar más sin repasarlos y comparar los ya entregados con lo hecho de verdad |
| 2 | ¿Producción usa este mismo código y estas reglas? | Comprobarlo ya. Si es así, adelantar los arreglos 1 a 8 del apartado 5 |
| 3 | ¿Puedes pasar el repositorio nuevo a privado? | Sí. Hasta entonces no subo nada |
| 4 | ¿Qué cloro y qué pH son válidos en Red Distribución Localizada? ¿Y en la ETAP? | Que lo confirme por escrito el responsable de la calidad del agua |
| 5 | La cuenta de fotos es la misma en las tres apps y quizá en producción. ¿Creamos una aparte para la app nueva? | Sí, una solo para pruebas |
| 6 | ¿Quién ve los importes y quién aprueba presupuestos? | Dos permisos propios, separados de administración |
| 7 | ¿Hace falta saber dónde están los técnicos? | No llevarlo por defecto. Si tiene un uso claro: con aviso, en jornada, borrado a las 24 horas y consulta legal previa |
| 8 | ¿Un acceso personal por técnico, en lugar del PIN común? | Sí: PIN propio en un móvil ya autorizado, igual de rápido |
| 9 | ¿Me pasas el logo original en vectorial (AI, SVG o PDF)? | Lo necesito para las tres propuestas de diseño |
| 10 | ¿Me pasas un ejemplo aceptado por AENA de cada documento? | Certificación, RGS01, RGS02, RGS03, limpieza, informe mensual y un informe de preventivos |

### Las que hacen falta antes de construir cada módulo

Las que ya están en la tabla anterior no se repiten, por eso falta algún número.

#### Incidencias

- **I-G1.** **¿El mes de certificación es siempre natural (del 1 al último día) o va de un día a otro?** Recomiendo mes natural, sin rangos libres. Hoy está guardado 01/07 a 30/07, sin el 31.
- **I-G2.** **Abril: ¿se cobró la incidencia 150?** El PDF actual no los incluye. Recomiendo comprobar la certificación enviada.
- **I-G3.** **¿Cómo se cobra el material de una incidencia?** Hoy va en la lista del mes y la incidencia sale a 0 €. Recomiendo ponerlo en cada incidencia y que sume solo.
- **I-G4.** **¿Los importes son sin IVA?** Recomiendo mostrar base, IVA y total, o el texto «IVA no incluido» si la factura va aparte.
- **I-G5.** **¿El fijo cambia por revisión de precios o por contrato?** Recomiendo guardarlo con fecha de inicio.
- **I-G6.** **Tras emitir una certificación, ¿quién podría reabrirla?** Recomiendo que solo tú, con motivo; lo normal, regularizar al mes siguiente.
- **I-G7.** **¿Se puede certificar una obra menor sin aprobación de AENA?** Hay dos casos (120 y 236). Recomiendo bloquearlo, con excepción justificada.
- **I-G8.** **¿Quién puede aprobar internamente?** Recomiendo un permiso propio, separado de administración.
- **I-G9.** **«% Margen»: ¿es margen sobre coste o recargo?** Recomiendo guardar coste, margen numérico y venta. ¿Qué hacemos con los que dicen «Excel»? Migrarlos vacíos, con nota.
- **I-G10.** **¿Debe el técnico poder crear incidencias?** Hoy no puede. Recomiendo que sí, con foto y ubicación.
- **I-G11.** **¿El técnico debe ver todas o solo las suyas?** Recomiendo «Hoy» con las suyas y las no asignadas, y acceso al resto.
- **I-G12.** **MÁXIMO: ¿se usa?** No hay ninguna marcada. Recomiendo conservar el nº de aviso y quitar la casilla si no aporta.
- **I-G13.** **«Observaciones», «Comentario técnico» y «Comentarios»: ¿hacen falta los tres?** Recomiendo uno para el informe y otro para la conversación.
- **I-G14.** **¿Foto obligatoria para completar?** Recomiendo que sí, con opción «sin foto» y motivo.
- **I-G15.** **Albaranes: ¿necesitas proveedor, número e importe?** Recomiendo que sí, con importe opcional.

#### Preventivos

- **P-G3.** **¿Qué se hace con un valor fuera de límite?** Hoy, nada. *Recomendación: permitir cerrar, con motivo obligatorio y aviso a oficina.*
- **P-G4.** **¿Hay cifras para presión de bombas y depósitos, nivel de lodos, diferencia kit-centralita y altura de hierba (15 o 20 cm)?** *Recomendación: fijar un número por campo; si no lo hay, dejarlo sin límite de forma expresa.*
- **P-G5.** **¿Qué pasa en festivos?** *Recomendación: calendario de Vigo; los diarios se omiten y los demás pasan al siguiente laborable.*
- **P-G6.** **¿La Cubierta de Edificios semestral es obligatoria?** Nunca se ha planificado. *Recomendación: planificarla y mostrar el acceso y el arnés de cada edificio.*
- **P-G7.** **¿Zona de Juegos es una vez al trimestre?** Hay dos series. *Recomendación: dejar una; dime cuál.*
- **P-G8.** **¿Sigue haciendo falta la lectura diaria del Solar?** Las 48 registradas son "N/A". *Recomendación: suspender el tipo si la instalación está parada.*
- **P-G9.** **¿Los 138 pendientes de abril y mayo de 2026 son anteriores al uso de la app?** *Recomendación: migrarlos como "Sin registro", para no arrastrarlos como atrasos.*
- **P-G10.** **¿Hace falta aprobación de oficina?** El estado existe sin flujo ni uso. *Recomendación: no exigirla; revisar solo los fuera de límite.*
- **P-G11.** **¿Quién puede marcar N/A?** Hoy solo oficina, y no se usa. *Recomendación: técnico con motivo; que cuente aparte, ni hecho ni pendiente.*
- **P-G12.** **¿Qué ubicaciones de ACS son de día fijo ("filas en amarillo")?** *Recomendación: indicarlas en el ciclo y sustituir el aviso del viernes.*
- **P-G13.** **¿Qué lista de aseos es la buena?** Hay una de 30 y otra de 24. *Recomendación: la de 30, más los vestuarios del Bloque Técnico si se revisan.*
- **P-G14.** **¿Se necesita inventario de pilas?** El texto pide avisar con menos de 20 y la app no lo cuenta. *Recomendación: existencias sencillas con aviso, en una fase posterior.*
- **P-G16.** **¿Se usan el visor de PDF/Excel, el "Material utilizado" libre y la duración de varios días?** No son accesibles o no hay datos. *Recomendación: no llevarlos, salvo que los eches en falta.*
- **P-G17.** **¿Eliminamos "borrar historial"?** *Recomendación: sí; un registro que se puede borrar no sirve como prueba.*
- **P-G18.** **¿"DEPÓSITO AGUA POTABLE SUMINISTRO DE AGUA" es un duplicado?** *Recomendación: unirlo con el que ya tiene registros, añadiendo sus fotos de nivel si interesan.*

#### Vegetación

| Nº | Pregunta | Recomendación |
|---|---|---|
| V-G1 | RGS01: ¿quieres que solo salgan los días con trabajo registrado, y poder marcar preventiva o correctiva? | Sí a las dos. Mientras tanto, no entregar el RGS01 ni el RGS02 de la app sin repasarlos. |
| V-G3 | ¿A qué mes va una semana partida entre dos meses? | Cada trabajo al mes de su fecha. Si AENA pide semanas completas, al mes del lunes, igual en todos los documentos. |
| V-G4 | ¿Quién firma cada parte y quién es ahora el Director del expediente? ¿Acepta AENA firma en imagen? | Firma de quien cierra el parte; responsables configurables con fechas. |
| V-G5 | RGS02: ¿AENA acepta 24 filas o quiere las 20 del modelo? | Las 20 del modelo, y las 4 añadidas aparte, salvo que AENA las haya pedido. |
| V-G6 | Si se repasa una zona dos veces en un mes, ¿los m² cuentan una o dos? | Enseñar las dos cifras y usar "superficie cubierta" para el informe. |
| V-G8 | Parte de limpieza: ¿añadimos hora de inicio y de fin? | Sí, el modelo de AENA las lleva. |
| V-G9 | Zonas duplicadas (Pista y Tango o Campo de vuelo): ¿son dos trabajos distintos o la misma superficie? | Que lo confirme quien conoce el terreno. Mientras, mantener las dos con código propio. |
| V-G10 | ¿Es correcto el plazo de 60 días, y los límites de 20 cm en Pista y 30 cm en el resto? | Hacerlos configurables y confirmarlos con el pliego. |
| V-G11 | Señales, técnico asignado, título y ubicación de avisos no se han usado nunca. ¿Se mantienen? | Mantener ubicación y técnico; quitar el título; señales, solo si te sirven. |
| V-G12 | El visor de PDF, Excel y Office no lo abre ningún botón. ¿Se descarta? | Descartarlo aquí si Vigo ya aporta uno común. |
| V-G14 | Zona 47 (dos registros iguales el 16/07) y zona 52 (tres en julio): ¿son reales? | Revisarlos con el técnico antes de migrar. |

---

**Anexos:** [Incidencias](anexos/01-incidencias.md) · [Preventivos](anexos/01-preventivos.md) · [Vegetación](anexos/01-vegetacion.md). Contienen el esquema de datos, los estados y reglas, los cálculos recalculados y el contenido de cada documento.
