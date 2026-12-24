# Fase 2 · Arquitectura de Saidres de Trasdeza

Propuesta para aprobar antes de construir. No se ha creado ningún servicio ni se ha escrito en ninguna base remota. Los códigos como I-A1 remiten a la [auditoría](01-auditoria.md).

## 1. En resumen

- **Una sola aplicación web**, instalable en el móvil, con el aeropuerto como primer nivel y módulos que se activan por aeropuerto.
- **Cada persona entra con su nombre y su PIN.** El servidor decide qué ve y qué puede hacer. Sin permiso expreso, no hay acceso.
- **Cada trabajo, foto, medida y comentario se guarda por separado.** Dos personas pueden trabajar a la vez sin borrarse nada.
- **Sin cobertura se sigue trabajando.** Lo pendiente de enviar se ve, y solo desaparece de la lista cuando el servidor lo confirma.
- **Una certificación emitida no cambia.** Líneas, precios y PDF quedan fijados.
- **Un cambio respecto a tu punto de partida:** se mantienen React, TypeScript, Vite, Firebase y Netlify, pero con otra base de datos de Firebase (Firestore en lugar de Realtime Database). El motivo está en el apartado 2.
- **Una decisión que es tuya:** hace falta el plan de pago por uso de Firebase, con tarjeta (apartado 11).

## 2. Piezas y motivo

| Pieza | Elección | Motivo |
|---|---|---|
| Aplicación | React, TypeScript y Vite | Las tres apps actuales comparten datos entre archivos sin control. TypeScript detecta antes de publicar un campo mal escrito o un importe tratado como texto |
| Base de datos | **Cloud Firestore**, en una región de la Unión Europea | Ver debajo |
| Identidad | Firebase Authentication | Ya la conocéis; admite el PIN personal mediante una función de servidor |
| Lógica de servidor | Cloud Functions de Firebase | Historial, numeración, recurrencias, avisos y certificación. Al ejecutarse dentro de Google no hay que guardar una clave maestra en Netlify ni en GitHub |
| Fotos y documentos | Cloud Storage de Firebase, privado | Sustituye a la cuenta de Cloudinary compartida por las tres apps, cuyos enlaces son públicos (C-1) |
| Publicación web | Netlify, sitio de test propio | Solo se publica la carpeta compilada, nunca el repositorio entero (C-1, I-A21) |
| Mapa de Ibiza | Leaflet | Funciona hoy y las zonas ya están dibujadas para él |

**Por qué Firestore.** Las tres apps usan Realtime Database. Según la documentación de Firebase, su versión web [no conserva los datos sin conexión al cerrar la página](https://firebase.google.com/docs/database/web/offline-capabilities). Es la raíz de P-A7 y V-A9. Firestore sí ofrece [caché persistente en Chrome, Safari y Firefox](https://firebase.google.com/docs/firestore/manage-data/enable-offline), permisos por documento y consulta, y [copias programadas con hasta 14 semanas de conservación](https://firebase.google.com/docs/firestore/backups).

**Qué se pierde.** Las tres bases actuales no se copian tal cual: hay que transformarlas. Habría que hacerlo también con Realtime Database, porque hoy un preventivo se guarda por su posición en una lista (P-A1) y las incidencias se guardan en bloque (I-A1).

## 3. Aeropuertos y módulos

| Aeropuerto | Módulos activos al empezar |
|---|---|
| Vigo (VGO) | Incidencias, Presupuestos, Albaranes, Certificación, Preventivos, Documentos |
| Ibiza (IBZ) | Vegetación, Limpieza, Partes, Documentos |

Inicio, trabajos, fotos, comentarios, estadísticas y avisos son comunes. Añadir un aeropuerto es crear su ficha, activar módulos y dar permisos, sin programar. Lo propio de cada sitio (zonas, tipos, límites, festivos, precios, responsables) se guarda como configuración con fecha de inicio, para que un cambio de hoy no altere un documento de ayer.

## 4. Datos

```
personas/{persona}                       nombre, activa
aeropuertos/{ap}
  miembros/{persona}                     módulos y permisos en este aeropuerto
  trabajos/{id}                          incidencia, preventivo o vegetación
    comentarios/{id}  fotos/{id}  medidas/{id}
  historial/{id}                         quién, cuándo, antes y después
  importes/{trabajo}                     coste, margen y venta, en céntimos
  presupuestos/{id}   albaranes/{id}
  certificaciones/{año-mes}/lineas/{id}
  partes/{id}                            RGS01, RGS02, RGS03 y limpieza
  tipos/{tipo}/versiones/{n}             plantillas de preventivos
  recurrencias/{id}   zonas/{id}   festivos/{fecha}   limites/{id}
```

Reglas que cumple todo registro:

1. **Identificador propio que no cambia nunca.** El número visible (0241, P-118) es otro campo y lo asigna el servidor. Creado sin cobertura, aparece como «Sin número hasta enviar».
2. **Solo se guardan los campos que han cambiado,** junto con la versión que se estaba viendo.
3. **Cada foto, comentario y medida es un elemento suelto.** Añadir uno nunca toca los demás.
4. **Los importes van en un documento aparte.** Firestore no puede ocultar un campo dentro de un documento que se puede leer, así que separarlos es lo que impide que un técnico los reciba.
5. **Dinero en céntimos enteros.** Fechas de trabajo como día (`2026-12-24`) y momentos en hora universal, mostrados siempre en `Europe/Madrid`.
6. **Nada se borra:** se da de baja, con autor y motivo, y se puede recuperar.
7. **El historial lo escribe el servidor.** Ninguna cuenta de la app puede modificarlo ni borrarlo.

### Estados comunes

`previsto` → `en curso` → `completado`, con dos desvíos: `espera material` y `no aplica`, ambos con motivo. «Atrasado» y «fuera de límite» no son estados: se calculan con la fecha y la medida, y por eso no pueden quedarse desfasados.

## 5. Acceso y permisos

### Entrar

1. La oficina da de alta a la persona e indica aeropuerto y permisos.
2. La persona abre una invitación de un solo uso en su móvil y elige un **PIN personal de 6 cifras**.
3. La sesión se mantiene. En un móvil compartido se toca el nombre y se escribe el PIN.

El PIN solo sirve en un móvil autorizado, se guarda en el servidor de forma que nadie puede leerlo y los intentos se cuentan por persona y móvil. Así nadie puede bloquear a los demás (I-A19, V-A18). Oficina entra con correo y contraseña. Para quien aprueba o certifica recomiendo además un segundo paso, que concretaré en la fase 3.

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

La comprobación está en las reglas de la base, en las de archivos y en las funciones. La pantalla solo evita enseñar botones inútiles. Una solicitud de acceso no abre sesión (V-A12).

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
- **Partes de AENA.** Solo incluyen trabajo registrado. Un día sin registro sale vacío o marcado, nunca relleno (V-A1), y «Correcto» solo aparece si alguien lo anotó (V-A2). Firma quien cierra el parte.
- **Límites.** Una tabla única por aeropuerto, con mínimo, máximo, unidad y fecha. Aceptan coma decimal. Fuera de límite se puede cerrar con motivo, y la oficina recibe aviso. **Cloro y pH quedan sin límite cargado hasta que los confirmes.**
- **Recurrencias.** Se guarda la regla («primer lunes», «último día del mes») y el servidor mantiene siempre 12 meses por delante, con los festivos del aeropuerto. Desaparece el final de la planificación en febrero de 2027 (P-A3).
- **Metros desbrozados.** Se guardan por zona y fecha, y se dan dos cifras: superficie trabajada y superficie cubierta (V-A6).

## 8. Avisos

Los envía el servidor después de guardar, nunca el navegador (I-A22): trabajo asignado, atrasado, fuera de límite, por aprobar, fallo de copia. Cada persona elige cuáles recibe en el móvil o por correo. En iPhone los avisos exigen tener la app instalada en la pantalla de inicio.

No se registra la ubicación de los técnicos salvo que lo pidas.

## 9. Copias

| Qué | Cómo |
|---|---|
| Base de datos | Copia diaria automática, conservada 14 semanas |
| Copia aparte | Exportación semanal a un almacén privado con otros permisos |
| Fotos y documentos | Versiones anteriores y borrados recuperables durante 30 días |
| Vigilancia | Si a las 26 horas no hay copia nueva y correcta, aviso y mensaje en la app |
| Restauración | Ensayo mensual en una base vacía, con recuento |

Nunca van a git. La copia de Incidencias llevaba parada desde el 12 de agosto sin que nadie lo supiera: por eso se vigila que exista la copia, y no solo que no haya habido un error.

## 10. Entornos

| Entorno | Datos | Cuándo |
|---|---|---|
| Local, con emuladores | Inventados | Toda la fase 3 |
| Test | Copia migrada | Fase 4, con tu aprobación |
| Producción | Reales | Fuera de este encargo |

Cada uno con proyecto, claves y archivos propios. La aplicación muestra «TEST» en la cabecera y se niega a arrancar si las claves no corresponden al entorno. Las apps actuales no se tocan en ningún momento.

Antes de cada publicación pasan solas las pruebas de permisos por perfil, cálculos, fechas, recurrencias, cola sin cobertura y recorridos a 390 y 1440 px.

## 11. Coste

Hace falta el plan Blaze de Firebase, de pago por uso y con tarjeta:

- Cloud Storage [lo exige a todos los proyectos desde el 3 de febrero de 2026](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024).
- Las copias programadas [no tienen tramo gratuito](https://cloud.google.com/firestore/pricing).

El uso diario de la base de datos tiene un [tramo gratuito de 50.000 lecturas y 20.000 escrituras al día](https://firebase.google.com/docs/firestore/pricing). Las fotos guardadas en la Unión Europea se pagan. **No he calculado el importe mensual**: depende del volumen de fotos, que mediré en la fase 3. Propongo un aviso de gasto a 5 € y otro a 20 € al mes. El aviso no corta el gasto.

La fase 3 se construye con emuladores y no necesita la tarjeta.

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
| Cuentas actuales | No se migran contraseñas ni PIN: invitación nueva |

## 13. Orden de construcción

1. Base: acceso, permisos, aeropuertos, diseño, cola sin cobertura, fotos y documentos.
2. Incidencias de Vigo, presupuestos, albaranes y certificación.
3. Preventivos de Vigo.
4. Vegetación de Ibiza, mapa y partes.
5. Inicio común.

La cola sin cobertura y los permisos van primero porque son lo más arriesgado y todo lo demás se apoya en ellos.

## 14. Lo que no está comprobado

- Nada de este documento está construido todavía. La cola sin cobertura es un diseño: lo primero de la fase 3 será probarla cerrando la app con envíos pendientes.
- Falta probar en un iPhone y un Android reales: instalación, avisos y almacenamiento.
- No sé si producción usa el mismo código y las mismas reglas que test.
- No he visto la consola de Firebase: ni reglas publicadas, ni cuentas, ni plan contratado.
