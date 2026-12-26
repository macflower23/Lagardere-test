# Repaso del inventario

Las 362 funciones de `01-auditoria.md`, comparadas una a una con la app nueva. El repaso lo hicieron tres lecturas separadas del código, y lo que salió mal se ha arreglado y probado. La frontera entre «de otra forma» y «en parte» es de criterio.

## Dónde está cada cosa desde el rediseño

Ninguna función se ha quitado. Estas han cambiado de sitio, y las direcciones guardadas siguen llevando a su pantalla.

| Antes | Ahora |
|---|---|
| Inicio | Resumen. Lo pendiente de ti está también en «Mis tareas», arriba |
| Incidencias, Presupuestos y la lista de preventivos | Actuaciones, una pestaña para cada uno |
| Planificación de Vigo | Actuaciones, vista Calendario |
| Avisos y Revisiones de Ibiza | Actuaciones, con una pestaña nueva de Desbroce |
| Certificación, Albaranes y Precios | Facturas |
| Fijo del mes y datos del contrato | Configuración, Contrato |
| Fichas, Series, Límites y Festivos | Configuración |
| Reglas de desbroce | Configuración, Límites. Se llega también desde Capas, en el Plano |
| Estadísticas | Análisis |
| Histórico, Documentos y Partes | Informes |
| Personas, Copias y uso gratuito | Configuración. Copias, solo el jefe de proyecto |
| Ajustes | Configuración: Cuenta, Envíos, Notificaciones y Aspecto |
| Situación y Datos, al lado de la lista | La ficha, que se abre al tocar la tarjeta |

## Lo que faltaba y ya está

| Qué | Inventario |
|---|---|
| Copias de seguridad: cada noche, a mano, descarga, aviso y ensayo de restauración | I-103, I-104, P-94, P-95, P-96, V-29, V-30, V-146 |
| Ver lo dado de baja y recuperarlo | I-49, I-70, P-67 |
| Volver a abrir un «No aplica» | P-44 |
| Histórico, estadísticas y partes para los técnicos, solo para consultar | I-17, V-110 a V-114, V-121, V-126, V-129, V-132 a V-134, V-139, V-140 |
| Las solicitudes de acceso avisan, se cuentan en el menú y se quitan al dar acceso | I-98, I-102, P-87, P-93, V-16 |
| Varias fotos de una vez, al crear y después | I-27, I-37, P-54, P-55 |
| Fecha de apertura de una incidencia | I-26, I-31 |
| El informe de evidencias y «Completados» solo cuentan lo resuelto en esas fechas | I-76 |
| Buscar por número en todo el histórico, también al enlazar un albarán | I-69 |
| Preguntar antes de perder lo escrito | I-30 |
| Todo el mes en un solo PDF | V-135 a V-138 |
| Los partes en tabla salen completos en el PDF de la ficha | P-66 |
| Señales a la vista sin nombres, y «Ver en el plano» desde Revisiones | V-33, V-42 |
| El calendario pone lo hecho en el día en que se hizo | V-149 |
| Repetir un trabajo suelto | P-42 |
| Aviso de cualquier mes pasado sin certificar, no solo del último | I-89 |
| Avisos de presupuesto por preparar y de incidencia creada por la oficina | I-28, I-64 |
| Marcas de MÁXIMO, obra menor y extraordinaria en las listas | I-21, V-113 |
| Hechos y total de cada día, pendientes por técnico y material completo | P-14, P-32, P-36 |
| TEST en la entrada, PowerPoint en albaranes, errores que duran más | I-14, I-67, P-9, P-107 |

## Lo que no está

| Qué | Inventario | Propuesta |
|---|---|---|
| Avisos por correo | I-95, I-96, V-15, V-17 | Sin hacer: hace falta un servicio de envío con tramo gratuito |
| Avisos en el móvil con la app cerrada | nuevo | Sin hacer |
| Aviso del viernes de la revisión ACS | P-45 | Hacerlo si se usaba |
| Trabajos de Vigo de varios días laborables | P-24 | Basta con «su día, la semana o el mes» |
| Repartir los mensuales por carga de trabajo | P-98 | Se elige el día al crear la serie |
| Aviso «solo informativo», fuera de la planificación | V-87 | Decidir si hace falta |
| Pasar los tipos antiguos al formato nuevo | P-86 | Es parte de la migración |

## Propongo descartar

| Qué | Inventario | Por qué |
|---|---|---|
| Ubicación de los técnicos | V-20, V-38, V-39, V-147 | Privacidad. Solo si lo pides |
| Consola y colores antiguos | V-75, V-144 | No aportan al trabajo |
| Visor de PDF y Excel dentro de un preventivo, y «Material utilizado» libre | P-103, P-105 | Ya no se podían abrir en la app actual |
| Señales dibujadas por el técnico y su color | V-47, V-48 | Sin uso en la copia revisada. Las dibuja la oficina |
| Fotos sueltas del parte del día | V-109 | Lo cubre el tipo «Fotos del parte de trabajos»: nace con la primera foto y queda hecho, con su «Deshacer» |

## En parte

| Qué queda distinto | Inventario |
|---|---|
| El estado se cambia también desde la tarjeta y en Kanban. La categoría, en la ficha | I-22, I-23 |
| Se da acceso por módulo y por permiso, no pestaña a pestaña | I-11, V-10, V-25 |
| Los filtros se recuerdan al cambiar de sección, hasta que se recarga la app | I-10 |
| Los albaranes se buscan por texto. Las fechas son solo para el informe | I-72 |
| Un material nuevo de una línea de certificación no pasa solo a la lista de precios | I-88 |
| Las estadísticas van por meses, sin intervalo libre | I-77 |
| Los avisos de la campana no se agrupan por incidencia | I-93 |
| Los `.xls` antiguos y los Word se descargan, no se ven dentro | I-52, I-53 |
| Avisos y peligros se ocultan juntos en el plano | V-35 |
| Las revisiones no se pliegan por grupo | V-130 |
| Para crear una ficha hay que ir a Configuración, Fichas | P-25 |

## De otra forma

| Antes | Ahora |
|---|---|
| PIN corto que ponía la oficina | PIN de 6 cifras que elige cada persona, en un móvil que aprueba la oficina. Si se olvida, se pide otro desde la entrada |
| Un técnico podía ser solo un nombre | Cada técnico tiene su acceso |
| Ocho estados de incidencia | Cinco. Lo del presupuesto y lo del pedido de material van aparte |
| Completar sin más | Pide foto, o el motivo de que no la haya |
| Listas enteras | Actuaciones enseña todo lo abierto en Incidencias, y en las demás lo atrasado y lo cercano. El resto, en Histórico, un año por búsqueda |
| Estado del presupuesto puesto a mano | Sale de lo que hay: oferta, coste, documento y aprobaciones |
| Margen en tanto por ciento | Coste y venta. El margen se calcula |
| Certificar una selección | Certificación por mes natural. Lo tardío pasa al siguiente mes sin emitir |
| Borrar | Dar de baja con motivo. El historial no se borra |
| Lista de verificación con «hecho» | Bien, mal o no aplica. Lo mal pide explicación |
| La periodicidad iba en el tipo | Va en la serie, con doce meses por delante |
| Cualquier técnico corregía cualquier trabajo | Corrige lo que creó o completó. Lo demás, la oficina |
| Tocar el plano creaba un aviso | «Avisar» y, dentro, marcar el punto |
| Actuación extraordinaria como cartel | Es un trabajo que hay que completar y sale el primero |
| «Realizado por» se elegía | Firma quien cierra el parte |
