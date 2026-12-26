# Fase 2 · Arquitectura de Saidres de Trasdeza

Propuesta para aprobar antes de construir. **Versión 2: sin ningún plan de pago**, por decisión del jefe de proyecto. No se ha creado ningún servicio ni se ha escrito en ninguna base remota. Los códigos como I-A1 remiten a la [auditoría](01-auditoria.md).

## 1. En resumen

- **Una sola aplicación web**, instalable en el móvil, con el aeropuerto como primer nivel y módulos que se activan por aeropuerto.
- **Cada persona entra con lo suyo:** la oficina, con correo y contraseña; los técnicos, con su nombre y su PIN en un móvil autorizado. El servidor decide qué ve y qué puede hacer. Sin permiso expreso, no hay acceso.
- **Cada trabajo, foto, medida y comentario se guarda por separado.** Dos personas pueden trabajar a la vez sin borrarse nada.
- **Sin cobertura se sigue trabajando.** Lo pendiente de enviar se ve, y solo desaparece de la lista cuando el servidor lo confirma.
- **Una certificación emitida no cambia.** Líneas, precios y PDF quedan fijados.
- **Un cambio respecto a tu punto de partida:** se mantienen React, TypeScript, Vite, Firebase y Netlify, pero con otra base de datos de Firebase (Firestore en lugar de Realtime Database). El motivo está en el apartado 2.
- **Coste cero.** Se aprovechan los servicios que ya usáis, en su tramo gratuito y sin tarjeta. A cambio hay topes que vigilar (apartado 11).
- **Una decisión que es tuya:** qué cuenta de Cloudinary se usa para las fotos (apartado 11).

## 2. Piezas y motivo

| Pieza | Elección | Motivo |
|---|---|---|
| Aplicación | React, TypeScript y Vite | Las tres apps actuales comparten datos entre archivos sin control. TypeScript detecta antes de publicar un campo mal escrito o un importe tratado como texto |
| Base de datos | **Cloud Firestore**, en una región de la Unión Europea | Ver debajo |
| Identidad | Firebase Authentication | Ya la conocéis; admite el PIN personal mediante una función de servidor |
| Lógica de servidor | Netlify Functions, como en las tres apps actuales | Permisos, historial, numeración, recurrencias, avisos y certificación. Las funciones de Firebase exigen plan de pago |
| Fotos y documentos | Cloudinary, en modo protegido | El almacén de Firebase exige plan de pago. Ver debajo cómo se evita que las fotos queden públicas (C-1) |
| Publicación web | Netlify, sitio de test propio | Solo se publica la carpeta compilada, nunca el repositorio entero (C-1, I-A21) |
| Mapa de Ibiza | Propio, con fotos aéreas del Instituto Geográfico Nacional | Cambio respecto a lo aprobado (era Leaflet): hacía falta girar el plano con la pista, pintar con el dedo y que siguiera funcionando sin cobertura. Las zonas ya dibujadas valen igual |

**Por qué Firestore.** Las tres apps usan Realtime Database. Según la documentación de Firebase, su versión web [no conserva los datos sin conexión al cerrar la página](https://firebase.google.com/docs/database/web/offline-capabilities). Es la raíz de P-A7 y V-A9. Firestore sí ofrece [caché persistente en Chrome, Safari y Firefox](https://firebase.google.com/docs/firestore/manage-data/enable-offline), y permisos por documento y consulta. Tiene tramo gratuito sin tarjeta.

**Cómo se escribe.** El móvil lee de Firestore, pero no escribe en ella. Cada cambio va a una función de Netlify que comprueba el permiso, guarda el dato y anota el historial en una sola operación. Así todo cambio queda registrado y nadie puede saltarse los permisos desde el navegador.

**Fotos sin enlaces públicos.** Hoy cualquiera con el enlace ve la foto. En la app nueva se suben como [archivo autenticado](https://cloudinary.com/documentation/control_access_to_media): solo se abren con una dirección firmada, que el servidor entrega a quien tiene permiso. Queda un límite: quien reciba una dirección ya firmada y la reenvíe, la comparte.

**La contrapartida.** Netlify tendrá que guardar una clave de servidor de Firebase, como ya pasa hoy. Tendrá solo los permisos necesarios, será distinta en cada entorno y nunca estará en git.

**Qué se pierde.** Las tres bases actuales no se copian tal cual: hay que transformarlas. Habría que hacerlo también con Realtime Database, porque hoy un preventivo se guarda por su posición en una lista (P-A1) y las incidencias se guardan en bloque (I-A1).

## 3. Aeropuertos y módulos

| Aeropuerto | Módulos activos al empezar |
|---|---|
| Vigo (VGO) | Incidencias, Presupuestos, Albaranes, Certificación, Preventivos, Documentos |
| Ibiza (IBZ) | Vegetación, Limpieza, Partes, Documentos |

Resumen, actuaciones, fotos, mensajes, análisis y notificaciones son comunes. Añadir un aeropuerto es crear su ficha, activar módulos y dar permisos, sin programar. Lo propio de cada sitio (zonas, tipos, límites, festivos, precios, responsables) se guarda como configuración con fecha de inicio, para que un cambio de hoy no altere un documento de ayer.

## 4. Datos

```
personas/{persona}                       nombre, activa
solicitudes/{id}                         quien ha pedido acceso y espera respuesta
invitaciones/{id}                        la del primer jefe y la marca de cada acceso ya aprobado
aeropuertos/{ap}
  miembros/{persona}                     módulos y permisos en este aeropuerto
  trabajos/{id}                          incidencia, preventivo o vegetación
    (fotos, comentarios, medidas y comprobaciones van dentro del trabajo, cada una con su identificador)
  historial/{id}                         quién, cuándo, antes y después
  importes/{trabajo}                     coste, margen y venta, en céntimos
  presupuestos/{id}   albaranes/{id}
  certificaciones/{año-mes}/lineas/{id}
  entregas/{id}                          la copia exacta de cada documento entregado
  informes/{año-mes}                     textos del informe mensual
  config/vegetacion   config/partes      reglas del plano, datos del contrato
  tipos/{tipo}/versiones/{n}             plantillas de preventivos
  tipos/{id}/versiones/{n}   series/{id}   config/festivos
  zonas/{id}/formas/{n}                  cada zona con sus contornos, también los anteriores
```

Reglas que cumple todo registro:

1. **Identificador propio que no cambia nunca.** El número visible (0241, P-118) es otro campo y lo asigna el servidor. Creado sin cobertura, aparece como «Sin número hasta enviar».
2. **Solo se guardan los campos que han cambiado,** junto con la versión que se estaba viendo.
3. **Cada foto, comentario y medida es un elemento suelto.** Añadir uno nunca toca los demás.
4. **Los importes van en un documento aparte.** Firestore no puede ocultar un campo dentro de un documento que se puede leer, así que separarlos es lo que impide que un técnico los reciba.
5. **Dinero en céntimos enteros.** Fechas de trabajo como día (`2026-12-24`) y momentos en hora universal, mostrados siempre en `Europe/Madrid`.
6. **Nada se borra:** se da de baja, con autor y motivo, y se puede recuperar.
7. **El historial lo escribe el servidor.** Ninguna cuenta de la app puede modificarlo ni borrarlo.

**Cambio decidido en la fase 3.** Las fotos, los comentarios y las medidas se guardan dentro del trabajo, no en listas aparte. Abrir la lista gasta así una lectura por trabajo en vez de varias, que es lo que permite seguir sin pagar. Añadir una foto no toca las demás, porque el servidor escribe cada cambio por separado.

**Cambiar de persona en un móvil** borra lo que la anterior tenía descargado, así que la siguiente necesita cobertura la primera vez. Lo que quedaba por enviar no se borra: sale cuando vuelve a entrar quien lo hizo.

### Estados comunes

`previsto` → `en curso` → `completado`, con dos desvíos: `espera material` y `no aplica`, ambos con motivo. «Atrasado» y «fuera de límite» no son estados: se calculan con la fecha y la medida, y por eso no pueden quedarse desfasados.

## 5. Acceso y permisos

### Entrar

La entrada es una sola para todos: correo y contraseña, «¿Olvidaste la contraseña?», «Solicitar acceso» y «Acceso de técnicos». No hay invitaciones: cada persona pide acceso y la oficina lo aprueba en **Configuración › Personas**, donde indica aeropuerto y permisos.

1. **Oficina.** Pide acceso con su nombre, su correo y la contraseña que quiere usar. Le llega un correo para confirmar que la dirección es suya. Aprobada, entra con eso.
2. **Técnico.** En su móvil toca «Acceso de técnicos», pone su nombre y elige un **PIN personal de 6 cifras**. El móvil le enseña un número de cuatro cifras, y la oficina ve el mismo junto a su nombre: así se sabe que es él. Aprobado, ese móvil queda autorizado.
3. La sesión se mantiene. En un móvil compartido se toca el nombre y se escribe el PIN.
4. **Móvil nuevo o PIN olvidado:** se pide otra vez y la oficina elige a la persona que ya estaba. Sus permisos no cambian. Si solo entra en el otro aeropuerto, también sale, y se decide si va a entrar en los dos.

Pedir acceso no da nada: ni permisos, ni datos. Si alguien pide con el correo de otra persona, la oficina ve «Correo sin confirmar» y tiene que decir expresamente que sabe quién es. Si no se sabe quién abrió la cuenta de ese correo, al aprobar se tira y la contraseña se pone desde el buzón: así nadie entra adelantándose con el correo de otro. Aprobar tampoco cambia los permisos de quien ya estaba. Hay un límite de solicitudes por conexión y hora, y lo que sigue sin aprobar no va en las copias. Solo queda una invitación, la del primer jefe de proyecto al montar la app, porque todavía no hay nadie que le apruebe.

El PIN solo sirve en un móvil autorizado, se guarda en el servidor de forma que nadie puede leerlo y los intentos se cuentan por persona y móvil. Así nadie puede bloquear a los demás (I-A19, V-A18). Oficina entra con correo y contraseña. Aprobar, emitir, reabrir y cambiar permisos piden además un segundo paso: el código de 6 cifras de una app de claves del móvil, que vale para 12 horas. No cuesta nada ni depende de mensajes SMS.

La baja corta el acceso en la siguiente petición: los permisos se consultan en la base cada vez y no viajan dentro de la sesión (V-A13).

### Quién puede qué

| Permiso | Técnico | Oficina | Visor | Jefe de proyecto |
|---|:-:|:-:|:-:|:-:|
| Ver trabajos de su aeropuerto y módulo | Sí | Sí | Sí | Sí |
| Completar, fotografiar, medir, comentar | Sí | Sí | No | Sí |
| Planificar y asignar | No | Sí | No | Sí |
| Ver importes | No | **Aparte** | **Aparte** | Sí |
| Aprobar presupuestos | No | **Aparte** | No | Sí |
| Emitir certificación | No | **Aparte** | No | Sí |
| Reabrir una certificación | No | No | No | Sí, con motivo |
| Dar permisos | No | No | No | Sí |

«Aparte» es un permiso que se concede persona a persona. Los perfiles son plantillas: lo que cuenta es la lista de permisos de cada persona en cada aeropuerto.

**Para empezar, solo el jefe de proyecto ve importes, aprueba y emite.** Nadie más recibe esos permisos hasta que lo decidas.

La comprobación está en las reglas de la base y en las funciones. La pantalla solo evita enseñar botones inútiles. Una solicitud de acceso no abre sesión (V-A12).

## 6. Trabajar sin cobertura

La caché de Firestore se usa **para leer**. Para escribir habrá una **cola propia en el móvil**, por dos motivos: las fotos también tienen que esperar, y un envío rechazado debe quedar a la vista y no perderse.

| Lo que se ve | Qué significa |
|---|---|
| Guardando | Se está escribiendo en el móvil |
| Guardado en el móvil | Está a salvo aquí y falta enviarlo |
| Enviado | El servidor lo ha confirmado |
| No se ha podido enviar | Sigue en el móvil, con el motivo y el botón «Reintentar» |

- Cada operación lleva un identificador único: si se envía dos veces, cuenta una.
- La foto se reduce en el móvil antes de guardarla y se une a su trabajo por identificador, no por la ficha que esté abierta (P-A15).
- El original de la foto sigue en la cola hasta que el servidor confirma haberla recibido.
- Al salir con envíos pendientes, la app avisa y no borra nada.

**Si dos personas tocan lo mismo:**

| Caso | Resultado |
|---|---|
| Fotos, comentarios o medidas | Se conservan todos |
| Campos distintos | Se conservan ambos cambios |
| El mismo campo | No se pisa: quien llega segundo ve los dos valores y elige |
| Completar algo ya completado | Queda la primera fecha; la segunda va al historial |

**Límite conocido en iPhone.** Safari puede [borrar lo guardado por una web tras siete días de uso sin visitarla](https://bugs.webkit.org/show_bug.cgi?id=276998). Medidas: instalar la app en la pantalla de inicio, pedir almacenamiento persistente y avisar si hay algo sin enviar desde hace más de un día. No se cuenta con el envío en segundo plano: lo pendiente sale al abrir la app. Hay que probarlo en móviles reales.

## 7. Cálculos y documentos

- **Certificación.** Una por mes y aeropuerto: `borrador` → `emitida` → `cerrada`. Pantalla y PDF usan el mismo cálculo y las mismas líneas (I-A4). No se emite si falta un precio o una aprobación. Al emitir se fijan líneas, precios y PDF; corregir después es una regularización o una reapertura con motivo (I-A8).
- **Partes de AENA.** Solo incluyen trabajo registrado. Un día sin registro sale vacío o marcado, nunca relleno (V-A1), y «Correcto» solo aparece si alguien lo anotó (V-A2). Firma quien cierra el parte. RGS01 e informes salen de los trabajos; RGS02, RGS03 y limpieza, de la tabla que rellena el técnico. No hay otra copia que pueda descuadrar.
- **Límites.** Una tabla única por aeropuerto, con mínimo, máximo, unidad y fecha. Aceptan coma decimal. Fuera de límite se puede cerrar con motivo, y la oficina recibe aviso. **Cloro y pH quedan sin límite cargado hasta que los confirmes.**
- **Recurrencias.** Se guarda la regla («primer lunes», «último día del mes») y el servidor mantiene siempre 12 meses por delante, con los festivos del aeropuerto. Desaparece el final de la planificación en febrero de 2027 (P-A3).
- **Tipos y límites.** Los límites viven en la ficha del tipo, junto a la medida. Cada trabajo lleva su copia de la ficha y la versión: un cambio de hoy no altera lo medido ayer. Los festivos de cada aeropuerto van en un solo documento.
- **Metros desbrozados.** Se guardan por zona y fecha, y se dan dos cifras: superficie trabajada y superficie cubierta (V-A6).

## 8. Avisos

Los envía el servidor después de guardar, nunca el navegador (I-A22): trabajo asignado, atrasado, fuera de límite, por aprobar, fallo de copia. Cada persona elige cuáles recibe. Se ven en Notificaciones, dentro de la app: no hay avisos por correo ni con la app cerrada. En iPhone los avisos exigen tener la app instalada en la pantalla de inicio.

No se registra la ubicación de los técnicos salvo que lo pidas.

## 9. Copias

| Qué | Cómo |
|---|---|
| Base de datos | Copia diaria propia a las 02:45, cifrada y guardada en Netlify, fuera de Google. Los domingos va entera; el resto de días, el historial solo lleva lo nuevo. Se conservan 14 semanales y 14 diarias. Las copias automáticas de Google son de pago |
| Comprobación | Cada copia se vuelve a leer al terminar. Si no se abre o le falta algo, no cuenta como hecha |
| Copia aparte | Archivo que descargas desde Configuración › Copias y guardas donde quieras, uno a la semana. Se abre sin la app. No lleva claves ni fotos |
| Fotos y documentos | Nada se borra de verdad: se da de baja y se puede recuperar |
| Vigilancia | Si a las 26 horas no hay copia nueva y correcta, mensaje en Resumen al jefe de proyecto |
| Quién | Verlas, hacerlas y descargarlas, solo el jefe de proyecto: llevan los importes y los datos de los dos aeropuertos. Dar permisos no basta, ni tener su mismo perfil |
| Restauración | `node herramientas/restaura.ts` la carga en el emulador y cuenta lo que llega. Conviene hacerlo una vez al mes |

Nunca van a git. La copia de Incidencias llevaba parada desde el 12 de agosto sin que nadie lo supiera: por eso se vigila que exista la copia, y no solo que no haya habido un error.

## 10. Entornos

| Entorno | Datos | Cuándo |
|---|---|---|
| Local, con emuladores | Inventados | Toda la fase 3 |
| Test | Copia migrada | Fase 4, con tu aprobación |
| Producción | Reales | Fuera de este encargo |

Cada uno con proyecto, claves y archivos propios. La aplicación muestra «TEST» en la cabecera y se niega a arrancar si las claves no corresponden al entorno. Las apps actuales no se tocan en ningún momento.

Antes de cada publicación pasan solas las pruebas de permisos por perfil, cálculos, fechas, recurrencias, cola sin cobertura y recorridos a 390 y 1440 px.

## 11. Coste cero y sus topes

Todo funciona en tramos gratuitos y sin tarjeta, así que no puede llegar una factura. Lo que sí puede pasar es que un servicio se pare al llegar a su tope.

| Servicio | Tramo gratuito | Si se agota |
|---|---|---|
| Firestore | [1 GiB guardado; 50.000 lecturas y 20.000 escrituras al día](https://cloud.google.com/firestore/pricing) | Deja de responder hasta la medianoche del Pacífico, las 09:00 en España |
| Netlify | [300 créditos al mes](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/). Cada publicación definitiva gasta 15; las de prueba, ninguno | Se paran los sitios hasta el mes siguiente |
| Cloudinary | [25 créditos al mes](https://cloudinary.com/documentation/billing_and_plans); uno equivale a 1 GB guardado o descargado | Aviso para reducir uso. No he encontrado qué se corta |

**Cómo se evita llegar:**

- Los datos son pequeños: la copia completa de Preventivos ocupa 0,5 MB, sin fotos.
- El móvil guarda lo ya leído y solo pide lo nuevo.
- Las fotos se reducen en el móvil y la lista usa miniaturas.
- La app avisa al jefe de proyecto al 60 % y al 80 % de cada tope.
- Sin conexión o con un servicio parado, el técnico sigue trabajando y lo pendiente queda en el móvil.
- Se agrupan las publicaciones: veinte definitivas en un mes agotarían los créditos de Netlify.

**Riesgo para lo que ya funciona.** Los topes son por cuenta. Si la app nueva usa las mismas cuentas de Netlify o Cloudinary que producción, puede gastarles su margen. Por eso:

- **Fotos:** recomiendo una cuenta gratuita de Cloudinary solo para esta app. Usar la actual es posible, pero comparte espacio y claves con producción. **Decidido en la fase 4:** se usa la actual, con clave propia y una carpeta por módulo dentro de la de esta app.
- **Netlify:** antes de publicar nada en la fase 4 hay que mirar qué plan tiene la cuenta y cuánto gasta.

La fase 3 se construye entera en local, sin tocar ninguno de estos servicios.

## 12. Migración

El origen solo se lee. El proceso se puede repetir entero tantas veces como haga falta y da siempre el mismo resultado.

1. **Foto fija** de las tres bases de test, con fecha y huella digital.
2. **Recuento de origen** por tipo, estado, mes y aeropuerto; sumas de importes y de metros.
3. **Transformación.** Cada registro nuevo guarda de qué app y con qué identificador viene.
4. **Carga** en el emulador y, tras tu aprobación, en test.
5. **Recuento de destino** y comparación.
6. **Informe:** leídos, migrados, unidos, descartados y motivo de cada uno.

**Se acepta solo si** leídos = migrados + unidos + descartados, los totales mensuales coinciden céntimo a céntimo o se explica la diferencia, y no queda ninguna foto sin trabajo.

| Caso conocido | Tratamiento propuesto |
|---|---|
| 929 preventivos guardados por posición | Identificador nuevo para cada uno; se conserva el antiguo |
| Planificación futura generada | No se migra: la genera la recurrencia y se compara |
| 138 pendientes de abril y mayo de 2026 | «Sin registro», si confirmas que son anteriores al uso (P-G9) |
| 13 pendientes con fecha de cierre | Lista para que decidas; no se corrigen solos |
| Certificación de abril, distinta en pantalla y PDF | Se migra lo emitido, con nota, cuando compruebes cuál se envió |
| 68 incidencias facturadas sin importe | Se migran sin importe y marcadas. Nunca como 0 € |
| Posibles duplicados de las zonas 47 y 52 | Se conservan y se marcan para revisar |
| Textos con letras estropeadas | Se reparan y se guarda el original |
| Fotos de Cloudinary | Se copian; el original no se borra |
| Cuentas actuales | No se migran contraseñas ni PIN: cada persona pide acceso desde la entrada |

## 13. Orden de construcción

1. Base: acceso, permisos, aeropuertos, diseño, cola sin cobertura, fotos y documentos.
2. Incidencias de Vigo, presupuestos, albaranes y certificación.
3. Preventivos de Vigo.
4. Vegetación de Ibiza, mapa y partes.
5. Resumen.

La cola sin cobertura y los permisos van primero porque son lo más arriesgado y todo lo demás se apoya en ellos.

## 14. Lo que no está comprobado

- Nada de este documento está construido todavía. La cola sin cobertura es un diseño: lo primero de la fase 3 será probarla cerrando la app con envíos pendientes.
- Falta probar en un iPhone y un Android reales: instalación, avisos y almacenamiento.
- No sé si producción usa el mismo código y las mismas reglas que test.
- No he visto las consolas de Firebase, Netlify ni Cloudinary: ni reglas publicadas, ni cuentas, ni plan contratado, ni consumo.
- Las tareas programadas de Netlify tienen un [máximo de 30 segundos](https://docs.netlify.com/build/functions/scheduled-functions/). La copia diaria irá por partes; hay que probarlo con datos del tamaño real.
- El almacén de Netlify para las copias figura como beta y no he encontrado su tope gratuito.
- Los topes del apartado 11 salen de resúmenes de búsqueda de las páginas oficiales, que no he podido abrir enteras. Hay que confirmarlos en vuestras cuentas antes de la fase 4.
