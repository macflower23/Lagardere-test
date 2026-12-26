# Fase 3 · Construcción

Estado de cada paso. Todo funciona con datos inventados en un ordenador de pruebas: no se ha tocado ninguna base de datos, cuenta ni app existente.

## Paso 1 · Base

| Qué | Cómo queda |
|---|---|
| Entrar | Técnico con su nombre y un PIN de 6 cifras, solo en un móvil aprobado por la oficina. Oficina con correo y contraseña. Se pide desde la entrada, sin invitaciones |
| Permisos | Por persona y aeropuerto: qué ve y qué puede hacer. Los comprueba el servidor, no solo la pantalla. Quitar el acceso echa a la persona al momento |
| Operaciones delicadas | Piden el código de una app de claves, que vale para 12 horas |
| Campo | Hoy, Semana, Buscar, Avisar y Más. Foto y trabajo completado en 3 toques |
| Sin cobertura | La app se abre, deja trabajar y guarda fotos. Lo pendiente se conserva aunque se cierre y sale solo al volver la red |
| Dos personas a la vez | Nadie pisa a nadie: se enseñan los dos valores y se elige |
| Oficina | Trabajos con contadores, detalle, alta y edición; personas, permisos y solicitudes de acceso |
| Historial | Cada cambio queda con autor, fecha, valor anterior y nuevo. No se puede borrar |

### Probado

- 44 pruebas de cálculos, fechas, permisos y cola de envíos, y 25 contra el servidor local.
- 5 recorridos completos en navegador: foto, trabajo sin cobertura con la app cerrada a medias, medida fuera de límite, alta y baja de una persona, y dos cambios a la vez.
- 91 vistas medidas en claro y oscuro, de 360 a 1440 px: contraste, tamaño de letra, zona táctil, filas iguales y nada fuera de la pantalla.

### Sin probar

- Móviles reales, sol directo, guantes y lectores de pantalla.
- Guardar fotos en un servicio de internet: ahora se guardan en el ordenador de pruebas. Se conecta en la fase 4.

### A tener en cuenta

- A 360 px de ancho, los días de la semana miden 44 px de ancho en vez de 48, porque no caben siete.

## Paso 2 · Incidencias de Vigo

| Qué | Cómo queda |
|---|---|
| Incidencia | Material usado, horas, nota para el informe y conversación con @ para avisar a alguien. Todo funciona sin cobertura |
| Avisos | Campana con contador. Cada persona elige cuáles recibe. Abrir el trabajo quita el aviso |
| Presupuestos | Pasos en orden: oferta, coste y venta, documento propio, aprobación interna, envío y aprobación de AENA. No se puede saltar ninguno. Rechazar y retirar piden motivo |
| Albaranes | Proveedor, número, importe, varios archivos, incidencias asociadas e informe PDF. Una baja se puede deshacer |
| Certificación | Se monta sola con el fijo, el material y las obras del mes. No deja emitir si falta un precio, un importe o una aprobación |
| Lo emitido | Queda fijado: líneas, precios y PDF. Para cambiarlo hay que reabrir con motivo, y se conserva lo que se emitió |
| Precios y contrato | Cada precio y cada importe fijo valen desde una fecha. Cambiarlos no altera los meses emitidos |
| Histórico | Por fechas, categoría, MÁXIMO, obra menor y material. Un número de incidencia o de aviso se busca en todo el histórico. Informe de evidencias en PDF |
| Estadísticas | Seis meses, por técnico, por estado y por categoría |
| Documentos | PDF, Excel y fotos se ven dentro de la app. Word y PowerPoint se descargan: así no pasan por un tercero |

Los importes están en fichas aparte. A quien no tiene ese permiso no le llegan, ni siquiera ocultos.

### Probado

- 60 pruebas de cálculo, fechas, permisos y cola, y 40 contra el servidor local, con accesos denegados por perfil.
- 4 recorridos completos en navegador: un presupuesto hasta la aprobación de AENA, una certificación emitida, descargada y reabierta, un albarán con archivos, y un técnico que apunta sin cobertura.
- El total de la certificación de prueba, 6.134,20 €, coincide con la cuenta hecha a mano, en pantalla y en el PDF.
- 92 vistas de oficina medidas en claro y oscuro, a 390, 768, 1280 y 1440 px.

### Sin probar

- La comparación con una certificación real ya emitida. Se hace en la fase 4, con una copia de los datos de prueba.
- Archivos de Excel complicados: se ven los valores, no los colores ni los gráficos.

### A tener en cuenta

- El correo de avisos no está hecho. Los avisos salen en la app.
- «Material solicitado» y «Material listo» no son marcas aparte: se escribe qué falta al pasar a «Sin material», y al llegar se vuelve a «Pendiente».
- El número de aviso sustituye a la referencia escrita a mano. Si no hay aviso, sale el número de la incidencia.
- Corregir el día en que se resolvió una incidencia cambia el mes en que se cobra. Solo lo hace la oficina y queda en el historial.

## Paso 3 · Preventivos de Vigo

| Qué | Cómo queda |
|---|---|
| Ficha del técnico | La que diseña la oficina para cada tipo: comprobaciones, medidas con límite, Sí o No, opciones, fotos concretas, plano y material por ubicación. El botón de abajo dice siempre qué falta |
| Fuera de límite | Avisa al escribir y pide el motivo. Queda señalado en la oficina y en el PDF |
| Plano | Se amplía con dos dedos, rueda, botones o teclado. Se guarda solo en el móvil para verlo sin cobertura |
| Fichas | Editor con bloques que se añaden, ordenan, ocultan y quitan. Cambiar un tipo pone al día lo que nadie ha empezado; lo hecho no cambia |
| Series | De lunes a viernes, L-X-V, cada semana, dos semanas, mes, tres o seis meses, o año. En las mensuales se elige «el día 15» o «el tercer martes». Enseña las próximas fechas antes de guardar |
| Planificación | Siempre hay doce meses por delante. Un repaso nocturno añade los días nuevos |
| Festivos | El trabajo pasa al siguiente laborable. Los diarios se saltan el festivo. Quitar un festivo devuelve los trabajos a su día |
| Ubicaciones que rotan | Por día laborable o por mes. El técnico ve cuál toca y cuál viene después |
| Límites | Todas las medidas en una sola tabla |
| Planificación, vistas | Día, semana y mes, con hechos y total. Se arrastra un trabajo a otro día y se puede deshacer |
| Semana del técnico | Puede ir a semanas anteriores y siguientes |
| Histórico y estadísticas | Por tipo, técnico y fechas; material puesto y dónde se gasta más |
| Documentos | Un preventivo, todos los de unas fechas o solo un tipo, con su material |

### Probado

- 99 pruebas de cálculo, fechas, series, fichas y documentos, y 53 contra el servidor local, con accesos denegados por perfil.
- Los casos de fechas que fallan en la app actual: mensual desde el día 31, trimestral desde el 30 de noviembre y ubicación del 24 de diciembre.
- 8 recorridos nuevos en navegador: crear un tipo y su serie, cambiarla y quitarla; mover y deshacer; ruta de aseos completa; medida fuera de límite sin cobertura; plano sin cobertura; tres PDF; semanas lejanas; límites y festivos.
- Los 9 recorridos de los pasos 1 y 2, repetidos.
- 148 vistas nuevas medidas en claro y oscuro, de 360 a 1440 px, y las de los pasos 1 y 2 que han cambiado.

### Sin probar

- Los tipos, el plano y las series reales de Vigo. Se cargan en la fase 4 desde la copia de pruebas.
- El repaso nocturno en internet. Aquí se ha ejecutado a mano, dos veces a la vez, sin duplicar nada.

### A tener en cuenta

- No hay ningún límite de cloro ni de pH puesto. Los pone el jefe de proyecto en Límites.
- La foto y el trabajo completado siguen siendo 3 toques si el tipo no pide respuestas. Cada respuesta obligatoria añade el suyo: la ruta de aseos son 7.
- Quitar una serie borra los huecos futuros que nadie ha tocado. Lo hecho, lo empezado y lo atrasado se queda.
- Los colores de los tipos son seis y no hay rojo: el rojo queda para lo que exige actuar.
- No se han llevado, y se preguntará: trabajos de varios días, aviso del viernes para el agua caliente y reparto automático por carga.
- En Estadísticas ya no cuentan los trabajos dados de baja.
- En el móvil se cortan con «…» algunos lugares muy largos de las tarjetas de oficina. Al abrir se leen enteros.

## Paso 4 · Vegetación y limpieza de Ibiza

| Qué | Cómo queda |
|---|---|
| Plano | Zonas, vallados y señales sobre foto aérea, con la pista en horizontal. Colores por estado o por categoría, siempre con icono y nombre. Se mueve con el dedo, el ratón o el teclado |
| Apuntar un desbroce | Desde la zona: toda, o pintando con el dedo la parte hecha. Los metros los calcula el servidor. Avisa si eso se hizo hace menos de dos días |
| Dos personas a la vez | Lo que pinta cada una se suma |
| Revisiones | Cada zona dice si está sobre el límite, si toca ya, si toca pronto o si está al día, y por qué |
| Altura | Se mide desde la zona o en el RGS02. Con dos medidas estima cuándo llegará al límite |
| Avisos, peligros y actuaciones | Con foto y punto en el plano. La actuación extraordinaria sale arriba del todo |
| Partes en tabla | RGS02, RGS03 y limpieza. Se marca fila a fila o «lo que falta, como bien», que se puede deshacer. De una fila mala sale un aviso |
| Planificar | La oficina elige un día y toca las zonas. También por series, con trabajos que duran la semana o el mes |
| Dibujar | Zonas, vallados y señales nuevas, y cambiar contornos. Lo ya hecho se conserva sobre el contorno nuevo |
| Partes | Los seis documentos por mes: RGS01, RGS02, RGS03, limpieza, resumen del día e informe mensual. Dice cuáles faltan por cerrar o entregar |
| Entregado | Guarda la copia exacta. Si después cambia un trabajo, avisa |
| Informe mensual | El texto de cada semana sale de los trabajos y se puede corregir. El cableado va solo a Consideraciones |
| Estadísticas | Metros cubiertos y trabajados por categoría y zona. No son lo mismo si se repite |

### Probado

- 145 pruebas de cálculo y 71 contra el servidor local, con accesos denegados por perfil.
- 11 recorridos nuevos en navegador. Entre ellos: desbroce sin cobertura, dos personas pintando a la vez, parte de limpieza hasta su documento, contorno, reglas, y un parte entregado que se reabre y se corrige.
- Los recorridos de los pasos 1 a 3, repetidos.
- 168 vistas nuevas medidas en claro y oscuro, de 360 a 1440 px.

### Sin probar

- La foto aérea real. Desde aquí no hay acceso al servidor del Instituto Geográfico: se ha probado con una imagen simulada. Hay que verla en la fase 4.
- Las zonas, los puestos y las filas reales de los partes. En las pruebas todo es inventado.
- Los documentos junto a uno ya entregado. El RGS03 se ha hecho sin ver su modelo original.

### A tener en cuenta

- Los datos del contrato, los contactos y el logotipo del aeropuerto se cargan en Partes. No están en el código.
- Las casillas de firma de la empresa y de la dirección salen vacías, para firmarlas. La de quien hizo el trabajo lleva nombre, fecha y hora.
- Un día sin nada hecho no tiene documento.
- Al reabrir un trabajo para corregirlo, conserva el día en que se hizo. Se puede cambiar a hoy. Vale en los dos aeropuertos.
- Lo entregado sigue en la lista aunque el parte cambie de día o se quite.
- Al abrir un desbroce y cerrarlo sin marcar nada, no queda pendiente.
- En la app actual hay cuatro zonas redibujadas después de pintarlas: 63 cuadros ya no caen dentro. Se revisan al migrar.
- «Dónde estoy» solo se usa en el propio móvil. No se envía ni se guarda.

## Paso 5 · Inicio común y repaso final

Los nombres son los de entonces. Hoy «Inicio» es Resumen y «Ajustes», Configuración.

| Qué | Cómo queda |
|---|---|
| Inicio | Lo que pide atención hoy en cada aeropuerto, uno al lado del otro. Cada número abre su lista ya filtrada |
| Certificaciones olvidadas | Avisa de cualquier mes pasado con algo por cobrar sin emitir, no solo del último |
| En el móvil | Quien trabaja en varios aeropuertos ve en Hoy cuánto tiene en los otros |
| Copias | En Configuración: cuándo fue la última, hacer una ahora y descargarla. Si faltan, avisa Resumen. Solo para el jefe de proyecto |
| Dados de baja | En Histórico, con quién, cuándo y por qué. Se recuperan con un botón |
| Técnicos | Desde Más consultan Histórico, Estadísticas y Partes. No pueden cambiar nada ahí |
| Solicitudes de acceso | Se cuentan en el menú y en Inicio, y se quitan solas al dar acceso |
| Fotos | Varias de una vez desde la galería, hasta diez |
| Partes | Todo el mes en un solo PDF |

El resultado del repaso, función a función, está en `05-inventario.md`.

### Fallos encontrados al repasar, ya arreglados

- Las fotos añadidas al crear un trabajo podían no enviarse, sin avisar.
- «Deshacer» después de dar de baja no funcionaba si la baja ya se había enviado.
- Un «No aplica» no tenía vuelta atrás.
- El informe de evidencias incluía incidencias resueltas en otro mes.
- El PDF de los partes en tabla salía sin la tabla.
- Si dos personas abrían a la vez el desbroce de una zona y una lo cerraba sin marcar nada, a la otra se le cerraba.
- El recorrido automático de presupuestos y certificación salía bien sin comprobar nada. Ahora un recorrido sin comprobaciones cuenta como fallo.
- Al añadir un apartado a un tipo, lo primero que se escribía después podía caer en el nombre.

### Probado

- 146 pruebas de cálculo y 78 contra el servidor local. Siete son de las copias: que se abran, que cuadre el recuento, que una mala no cuente y que solo las descargue el jefe de proyecto.
- Una copia restaurada en otra base vacía, con el mismo recuento.
- Todos los recorridos de los cinco pasos, repetidos con datos nuevos: `node pruebas/navegador/todo.cjs medidas`.
- Más de 300 vistas medidas en claro y oscuro, de 360 a 1440 px: contraste, tamaño táctil, textos cortados y desplazamiento lateral.

### Sin probar

- La copia de cada noche en su sitio definitivo. Aquí se guarda en una carpeta local.
- Un móvil de verdad: cámara, instalación en la pantalla de inicio, sol y guantes.
- La app con los datos reales y todo su volumen: hecho después, en la fase 4.

### A tener en cuenta

- Las fotos no van en la copia de la base. No se borran, pero dependen del almacén de fotos.
- Las barras del Resumen tienen filas de 33 px solo con ratón. En pantallas táctiles son de 48 px o más, como todo lo que se toca.
- Los títulos muy largos se cortan con puntos suspensivos en móviles estrechos, para que todas las filas midan igual. Enteros, en la ficha.
- «TEST» se ve en la entrada y dentro de la app. Se quitará al pasar a la versión real.


## Fase 4: migración y prueba

| Qué | Dónde |
|---|---|
| Ensayo de migración, qué se descarta y cómo se repite | `08-ensayo-de-migracion.md` |
| Alta de la app y carga, paso a paso | `06-alta-y-carga.md` |
| Lista para pasar a producción, sin hacer | `07-paso-a-produccion.md` |
| Guías de una página | `guias/tecnicos.pdf` y `guias/oficina.pdf` |

### Hecho

- Migración de las tres apps a la base local, con todos los totales iguales a los del origen.
- La app usada con los datos migrados, en oficina y en móvil, y sus documentos descargados: las cuatro certificaciones y los partes de un mes de Ibiza.
- Conexión con el almacén de fotos y de copias de la nube, y una puerta de carga que se cierra al estrenar la app.
- Cabeceras de seguridad del sitio, probadas en local con todos los recorridos.

- Aviso al 60 y al 80 % de los tramos gratuitos, en Resumen y en Configuración.
- Antes de publicar pasan solas las pruebas de cálculo y se revisan las claves.

### Arreglado al ver los datos reales

- Lo antiguo que solo tenía día salía con la hora «12:00», también en partes firmados. Ahora no se enseña ninguna hora.
- Los partes antiguos decían «Cerrado en la aplicación». Dicen «en la aplicación anterior».
- Las incidencias abiertas sin fecha salían atrasadas. Ahora dicen «Sin fecha».
- Lo certificado sin importe salía a 0 €. Ahora dice «Sin importe».
- En el mes del cambio podía perderse un mensual, o repetirse. Ver `08-ensayo-de-migracion.md`.
- «Todo el mes», en Partes, no hacía nada si se pulsaba antes de cargar. Ahora espera.

### Sin probar

- La publicación y la carga en la nube no entraban en esta fase. Se hicieron después, con las cuentas ya creadas.
- Las fotos antiguas no se han copiado. En el ensayo hay una imagen de relleno en su lugar.
- Un móvil de verdad.

## Repaso de pantallas con datos de las apps en uso

| Antes | Ahora |
|---|---|
| Inicio con los dos aeropuertos | Solo el elegido: lo de hoy por apartados, lo pendiente de actuar y la semana |
| Trabajos, con todo mezclado | Incidencias en Vigo; Avisos en Ibiza (avisos, peligros, actuaciones y extraordinarias) |
| Calendario | Planificación, con la hoja del día por apartados. En Ibiza: checklist, desbroces, avisos, vallado, controles RGS y actuaciones. Las zonas se eligen por urgencia o en el plano |
| Tipos y series | Mantenimientos. La primera pestaña dice cada cuánto toca, la última vez, la próxima y los días sin hacer |
| Diez filas iguales de lo atrasado | Una fila por mantenimiento, con los días que faltan |
| Hoy del técnico en una lista | Por apartados; primero lo de hoy, después lo que quedó sin hacer y las incidencias sin día |

El reparto por día y apartado está en `src/comun/plan.ts`, con sus pruebas. Un aviso sin resolver sale cada día y no cuenta como atrasado. Una incidencia en marcha sin día se enseña, pero no cuenta en el avance. Las direcciones anteriores (`trabajos`, `calendario`, `tipos`) siguen funcionando.

## Rediseño de todas las pantallas

Cambia el aspecto y el orden de las pantallas, no lo que hace la app. Las reglas de la base, los índices y la migración son los mismos. En el servidor cambian tres cosas: pedir y aprobar accesos, las copias, que son solo del jefe de proyecto, y el nombre de quien tocó antes un trabajo cuando dos personas cambian lo mismo. Las reglas están en `03-diseno.md` y dónde está ahora cada cosa, en `05-inventario.md`.

| Qué | Cómo queda |
|---|---|
| Vigo e Ibiza | La misma app: barra, cabecera, tarjetas, filtros y fichas iguales |
| Actuaciones | Panel del total que filtra, buscador, Filtros, Lista y Kanban. En Vigo, además, Calendario |
| Planificación | El día por apartados con el resumen al lado, elegir varios para repartir o mover, arrastrar en Semana y en Mes, y deshacer |
| Ficha | Ventana con pestañas Datos, Económica y Ejecución. En móvil sube desde abajo |
| Mis tareas y Notificaciones | Dos botones siempre arriba |
| Entrada y accesos | Una portada para todos: correo y contraseña, solicitar acceso y acceso de técnicos. Ya no hay invitaciones: cada persona lo pide y la oficina lo aprueba |
| Configuración | Todo lo que se ajusta, junto. La barra enseña sus apartados |
| Lo de cada día | Una sola cuenta en `src/comun/plan.ts` para Resumen, Mis tareas, Planificación y el móvil |
| Estilo | Un archivo rehecho, `src/app/estilo.css`, con un solo juego de colores, medidas y piezas |

### Arreglado de paso

- Deshacer un trabajo completado lo deja como estaba: sin día de hecho y, si no era de nadie, otra vez sin técnico. Antes se quedaba apuntado el día y a nombre de quien había tocado.
- Un aeropuerto que no se ha cargado nunca en ese aparato lo dice. Antes, con una sola cosa creada sin conexión, enseñaba ceros que no eran ciertos.
- Un técnico que ya entra en un aeropuerto y pide acceso no sale como persona nueva en el otro: se autoriza su móvil o se le da entrada también allí.
- Lo que se deja a medias en una ficha aguanta recargar la página y cerrar la ficha. Se borra al guardar o al cerrar sesión.
- Un aviso o un alta a medias, con sus fotos, aguanta recargar la página: sigue ahí al volver a abrirlo desde el mismo botón. Se borra al enviarlo, al descartarlo o al cerrar sesión.
- Tocar una notificación del otro aeropuerto cambia de aeropuerto y abre el trabajo.
- Lo escrito en Contrato sigue ahí al volver de otra pantalla.
- Cerrar sesión pregunta siempre y, sin conexión, avisa de que no se podrá volver a entrar hasta tenerla.
- «Buscar en el último año», en el móvil, busca en todos los módulos de esa persona. Antes, solo en el primero.
- Los trabajos de varios días se ven todos sus días y cuentan en el último.
- Mencionar a alguien en un mensaje y dibujar en el plano se pueden hacer con el teclado.
- El «Resumen del día» en PDF sale de la misma hoja que la pantalla: lo hecho y lo que falta, con técnico, hora, lugar y situación, todos los apartados y los avisos abiertos. Antes solo llevaba lo hecho.
- Lo escrito en preguntas, tablas, medidas o «¿Dónde?» se guarda al salir de la ficha de cualquier forma. Antes se perdía con el botón atrás del móvil.
- Fotos y documentos van al aeropuerto donde se empezó, aunque se cambie a mitad de la subida.
- Sin conexión, un mes o una semana que no se ha leído entero lo dice y no da cuentas ni días «libres».
- El control mensual de ayudas visuales (RGS03) y el parte de limpieza no cambian de fecha: Informes los busca por ella.

### Probado

- Tipos, 267 pruebas de cálculo y 98 de servidor y permisos.
- Todos los recorridos de `pruebas/navegador`: entrada, oficina y móvil de Vigo y de Ibiza, dinero, preventivos, planificación, sin conexión, permisos y lo que estrena el rediseño (`nuevo.cjs`).
- Medidas de tamaños, alineación y contraste a 360, 375, 390, 412, 768, 820, 1024, 1200, 1280 y 1440, en claro y oscuro. Quedan dos avisos aceptados: filas de distinto alto entre apartados distintos de la Planificación en el móvil, y un lugar inventado larguísimo cortado con puntos.
- Diez vueltas de revisión independiente contra las pantallas de referencia: parecido, alineación, funciones, contraste y teclado, móvil del técnico y mezcla de aeropuertos.
- La actualización desde la versión anterior con envíos pendientes en el móvil: llegan todos.

### Sin probar

- La foto aérea real de fondo del plano. Aquí la red no llega a ella. Se prueba con fotos simuladas del mismo tamaño, también en el motor de Safari: cada foto mide en la página como mucho 1024 px, sin filtro ni fundido, porque un iPhone cierra la página si se dibujan a miles de píxeles. Lo fija `nuevo.cjs planofotos`.
- Un móvil de verdad: pellizcar en el plano, pintar con el dedo, guantes, sol y la letra grande del teléfono.
- Lectores de pantalla. Se ha revisado el teclado, los nombres y los avisos, pero no con uno de verdad.
- Los correos de confirmar la dirección y de cambiar la contraseña, con un buzón de verdad. Los manda Firebase.
- Fotos en el almacén de la nube. En las pruebas se guardan en el ordenador.

### A tener en cuenta

- Repartir varios trabajos manda un aviso por cada uno.
- El plazo para volver a cortar una zona es de 60 días, el mismo que aplicaba la app antigua de Ibiza (sus «45» solo salen en comentarios).
- Los archivos de un albarán pueden llevar importes a la vista de quien planifica sin permiso de importes.
- En Notificaciones, «Vistas» dura hasta recargar.
