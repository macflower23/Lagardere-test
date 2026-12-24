# Anexo de la auditoría · Preventivos

Completa a [01-auditoria.md](../01-auditoria.md). Recuentos de la última copia que había en el repositorio.

## C. Esquema de datos

Colecciones con datos: 6. La copia no incluye `techPin`, `techPinIntentos` ni el contenido de `notifications` y `solicitudes`, que no aparecen en ella.

### `preventivos` (929; lista numerada, sin huecos y sin ids ni tipo+fecha repetidos)

| Campo | Tipo | Uso | Significado | Problemas |
|---|---|---|---|---|
| id | número | 100 % | Identificador | Los automáticos son 1, 2, 3…; los manuales, milisegundos. No es la clave de la base |
| tipoId | texto | 100 % | Tipo | Todas las referencias existen |
| nombre | texto | 100 % | Copia del nombre del tipo | Se desfasa al renombrar |
| periodicidad | texto | 100 % | Frecuencia | Dos tipos no coinciden con su plantilla |
| fecha | AAAA-MM-DD | 100 % | Día previsto | De 2026-04-01 a 2028-08-28 |
| estado | texto | 100 % | 727 PENDIENTE, 202 COMPLETADO | 0 N/A y 0 PEND_APROBACION |
| completadoAt | fecha y hora UTC | 215 (23 %) | Primer cierre | 13 en registros pendientes |
| tecnico | texto | 158 con valor (17 %) | Nombre completo | Es texto, no referencia: renombrar rompe el vínculo |
| valores | objeto | 171 (18 %) | Mediciones por id de campo | Números como texto; coma, "N/A" y erratas |
| filasUbiMat | lista {ubi, mat, uds} | 100 %; con datos 32 | Aseos | Una fila vacía por defecto en todos. 59 filas útiles, 3 sin material |
| observaciones | texto | 22 con valor (2 %) | | |
| material | texto | 0 con valor | | Sin uso |
| fotos | lista de enlaces | 20 (48 fotos) | Fotos generales | Otras 34 están dentro de `valores` |
| historial | lista {autor, ts, cambios} | 34 (4 %) | Cambios | Nunca recoge el estado |
| comentarios | lista {autor, texto, ts} | 4 | | |
| manual | sí/no | 100 % (71 sí) | Creado por persona o serie | |
| recurrencia, recurrenciaGrupo | texto, número | 71 (8 %) | Serie | 5 series |
| updatedAt | fecha y hora UTC | 100 % | Última edición | Última: 12-08-2026 |
| fecha_fin, checklist | | 0 | Duración, checklist clásico | Previstos y sin uso |

### Resto

| Colección | Contenido | Problemas |
|---|---|---|
| `tecs` | 5 nombres | Lista de textos; distinta de la del código |
| `tipos_prev` | 11 tipos: 8 cambios sobre los del código y 3 nuevos | Mezcla parches de un campo con tipos completos. Los 15 originales viven en el código |
| `matsPersonalizados` | 2 | Repite los de serie |
| `users` | 1 (correo, creadoEn) | Sin campo de rol |
| `backupsHistorial` | 132 | Crece sin límite |
| `tiposCustom` | no existe | Regla y copia sin uso |

Uso real de mediciones: ACS 54 temperaturas (12 "N/A"); **Solar 48 de 48 son "N/A"**; vegetación 10 mediciones por zona, máximo 5,1 cm; lodos de separadores, 1 registro y no numérico.

## D. Estados, transiciones y reglas

### D.1 Estados

| Estado | Quién lo pone | Notas |
|---|---|---|
| Pendiente | Inicial; T, A | |
| Completado | T, A | Guarda la hora la primera vez y asigna al técnico si no había |
| Pend. aprobación | A | Sin flujo: nadie aprueba ni recibe aviso. Sin usar |
| N/A | A | Sin usar. Cuenta distinto según la pantalla |

- **No existen "atrasado" ni "validado".** Atrasado es un cálculo: pendiente con fecha anterior a hoy.
- Se puede pasar de cualquier estado a cualquier otro, sin motivo ni confirmación. No se exige medición ni foto para completar. Se puede completar un trabajo futuro (2 casos).
- Volver a Pendiente no borra la fecha de cierre ni el técnico.
- Retraso real de los 215 con cierre: 95 el mismo día, 36 de 1 a 3 días, 38 de 4 a 7, 44 más de 7 y 2 antes de tiempo.

### D.2 Generación automática (`js/02-generador.js`)

| Frecuencia | Regla actual |
|---|---|
| Diario | Lunes a viernes |
| 3 días por semana | Lunes, miércoles y viernes |
| Semanal | Solo si el tipo tiene día fijo: Pozos martes, ETAP miércoles, Vegetación jueves, AFCH viernes |
| Mensual | Solo 5 tipos escritos en el código: Bombeo (semana 1), Red Localizada (2), Vial (3), Separador (4) y Depósito de agua. Día: el de menos carga de esa semana |
| Trimestral | Solo Juegos P10, desde junio de 2026, cada 3 meses |
| Resto (quincenal, semestral, anual, otros mensuales) | No se genera: hay que crear la serie a mano |

- Empieza siempre el 1-04-2026 y llega a fin de mes + 6 meses. Sin festivos.
- Series manuales: dos años; si cae en fin de semana, pasa al lunes.
- No se duplica un automático con mismo tipo y fecha (o tipo y mes en mensuales). Lo ya hecho no se borra al regenerar.

Series manuales existentes:

| Tipo | Frecuencia | Nº | Desde | Hasta |
|---|---|---|---|---|
| Limpieza Plataforma | mensual | 25 | 25-06-2026 | 26-06-2028 |
| Depósito de agua | mensual | 25 | 18-06-2026 | 19-06-2028 |
| Juegos P10 | trimestral | 9 | 28-07-2026 | 28-07-2028 |
| Colector y drenaje | trimestral | 9 | 27-08-2026 | 28-08-2028 |
| Aparcamiento | anual | 3 | 26-08-2026 | 28-08-2028 |

### D.3 Ciclos de ubicación

**ACS**, 20 ubicaciones, una por día laborable. Arranca el 1-04-2026 en la nº 18. Al ser 20 y 5 días por semana, cada ubicación cae siempre el mismo día y se repite cada 4 semanas. Un festivo no desplaza el ciclo: ese día la ubicación se salta.

| Nº | Ubicación | Día |
|---|---|---|
| 1 | Central Eléctrica · Central Eléctrica (Taller) | lunes |
| 2 | PIF | martes |
| 3 | Bomberos Nº1 - Nº2 · Cocina Bomberos | miércoles |
| 4 | Exolum Nº1 - Nº3 | jueves |
| 5 | BT Sótano Vestuario Vigilante Femenino/Masculino · BT Sótano Limpieza | viernes |
| 6 | Aseo Haullon Mujer | lunes |
| 7 | Control P2 | martes |
| 8 | Servicios Aeroportuarios | miércoles |
| 9 | Salvamento Habitaciones Nº1-4 | jueves |
| 10 | Policía Nacional Femenino/Masculino | viernes |
| 11 | Nueva Halconera | lunes |
| 12 | Antigua Halconera | martes |
| 13 | Cafetería Planta Alta/Baja | miércoles |
| 14 | Terminal Carga Iberia · Vestuarios Iberia · Señaleros Iberia | jueves |
| 15 | Guardia Civil | viernes |
| 16 | Torre Control Sala Equipos · Torre Control Entreplanta | lunes |
| 17 | Bloque Técnico Planta Baja/Alta | martes |
| 18 | Autoridades | miércoles |
| 19 | BT Sótano Aseos Femenino/Masculino · Vestuario AENA Femenino/Masculino | jueves |
| 20 | Perreras | viernes |

**Red Distribución Localizada**, una al mes: Señaleros (abril y octubre), Terminal de Carga (mayo y noviembre), Restauración (junio y diciembre), Vestuarios BT Femenino (julio y enero), Central Eléctrica (agosto y febrero), SSEI (septiembre y marzo).

**Aseos**, las 30 ubicaciones del desplegable, en orden:

1. TERMINAL · PLANTA -1 · ASEO PARKING · MASCULINO
2. TERMINAL · PLANTA -1 · ASEO PARKING · FEMENINO
3. TERMINAL · PLANTA -1 · ASEO PARKING · PMR
4. TERMINAL · PLANTA -1 · VESTUARIOS POLICIA · MASCULINO
5. TERMINAL · PLANTA -1 · VESTUARIOS POLICIA · FEMENINO
6. TERMINAL · PLANTA 0 · ASEO CAFETERÍA PEQUEÑA · MASCULINO
7. TERMINAL · PLANTA 0 · ASEO CAFETERÍA PEQUEÑA · MASCULINO PMR
8. TERMINAL · PLANTA 0 · ASEO CAFETERÍA PEQUEÑA · FEMENINO
9. TERMINAL · PLANTA 0 · ASEO CAFETERÍA PEQUEÑA · FEMENINO PMR
10. TERMINAL · PLANTA 0 · ASEO ENTRADA PRINCIPAL · MASCULINO
11. TERMINAL · PLANTA 0 · ASEO ENTRADA PRINCIPAL · FEMENINO
12. TERMINAL · PLANTA 0 · ASEO ENTRADA PRINCIPAL · PMR
13. TERMINAL · PLANTA 0 · ASEO FILTRO EMBARQUE 1-2 · MASCULINO
14. TERMINAL · PLANTA 0 · ASEO FILTRO EMBARQUE 1-2 · FEMENINO
15. TERMINAL · PLANTA 0 · ASEO FILTRO EMBARQUE 1-2 · PMR
16. TERMINAL · PLANTA 0 · ASEO ZONA BILBAO · MASCULINO
17. TERMINAL · PLANTA 0 · ASEO ZONA BILBAO · FEMENINO
18. TERMINAL · PLANTA 0 · ASEO ZONA BILBAO · PMR
19. TERMINAL · PLANTA 0 · ASEO RECOGIDA DE MALETAS · MASCULINO
20. TERMINAL · PLANTA 0 · ASEO RECOGIDA DE MALETAS · MASCULINO PMR
21. TERMINAL · PLANTA 0 · ASEO RECOGIDA DE MALETAS · FEMENINO
22. TERMINAL · PLANTA 0 · ASEO RECOGIDA DE MALETAS · FEMENINO PMR
23. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 3-4 · MASCULINO
24. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 3-4 · FEMENINO
25. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 3-4 · PMR
26. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 7-8 · MASCULINO
27. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 7-8 · FEMENINO
28. TERMINAL · PLANTA 1 · ASEO FILTRO EMBARQUE 7-8 · PMR
29. TERMINAL · PLANTA 1 · ASEO COORDINACIÓN · MASCULINO
30. TERMINAL · PLANTA 1 · ASEO COORDINACIÓN · FEMENINO

La lista de 24 que hay en el código sin usar (`js/00-config.js:101-126`) incluye además tres que no están arriba: Cafetería Pequeña PMR y los vestuarios masculino y femenino del Bloque Técnico, planta -1.

**Parcelas del plano:** I1 ILS - Senda; I2 Franja Este; I4 Parcela Este 4; I5 Franja + zona prácticas SEI; I6 Entre vial/vallado; I8 Localizador - ILS; I11 Entre pista/plataforma; I12 Franja Oeste; I14 Cabecera talud Oeste; I15 Parcela 15; I16 Aproximación; Viales (campo de vuelo); Zona ajardinada exterior; Zona perreras; NDB navegación; Fincas exteriores. Se miden 7: I11, I5, I12, I2, I1, I16 e I8.

### D.4 Todos los límites y textos normativos

"Aviso" es lo que la app compara. **No se propone ningún valor correcto.**

| Tipo | Magnitud | Texto que lee el técnico | Ayuda en el campo | Aviso | Contradicción |
|---|---|---|---|---|---|
| ACS | Temperatura | ">50 °C" | — | <50 | 50,0 exactos: el texto no lo admite y el aviso sí |
| ACS | Filas en amarillo | "hacerse el día indicado" (solo en código) | — | — | La base quitó la frase; la app no tiene filas amarillas, solo el aviso del viernes |
| AFCH | Temperatura | "entre 20 y 25 °C" | — | >25 | Por debajo de 20 no avisa (hay una lectura de 16,7) |
| Solar | Temperatura | Sin límite | — | — | Mínimo 0 y máximo 200 en código, sin usar |
| Vegetación, 7 zonas | Altura | "Si supera 15-20 cm" | "Altura en cm" | >15 | El texto da un intervalo; el aviso, un número |
| ETAP | Cloro, kit y centralita | Sin cifra | 0,2 - 1,0 | >1 | Por debajo de 0,2 no avisa |
| ETAP | pH, kit y centralita | Sin cifra | 6,5 - 9,5 | ninguno | Hay ayuda y no hay aviso |
| ETAP | Diferencia kit-centralita | "no deben diferir mucho" | — | — | Sin cifra. Diferencias reales de pH de hasta 1,13 |
| ETAP | Temperatura | Sin límite | — | — | |
| Red Localizada | Cloro | **1.0-2.0 mg/L** | **0,2 - 1,0** | ninguno | Texto y campo se contradicen; y el texto contradice a la ETAP |
| Red Localizada | pH | **7.2 a 7.8** | **6,5 - 9,5** | ninguno | Igual |
| Red Localizada | Temperatura | Sin límite | — | — | |
| Bombeo | Presiones | "valores normales" | — | — | Sin cifra. Reales: 6,1 a 6,5 bar |
| Depósito de agua | Manómetros | Sin cifra | — | — | Reales: 6,1 y 6,8 bar |
| Separador | Nivel de lodo (cm) | "Medir nivel" | — | — | Sin cifra que obligue a vaciar |
| Aseos | Pilas en inventario | Código: "<20"; base: "menos 20" | — | — | Mismo valor. La app no lleva inventario |

Código frente a base, además de lo anterior: Aseos perdió "jaboneras, secamanos" y "Un material → avisar"; Separador perdió "Aclarar si necesario. Asegurar entradas/salidas no obstruidas"; Depósito cambió la descripción y ganó la pregunta de las válvulas; Bombeo cambió de nombre y ganó "Presión trituradora"; ETAP cambió de nombre; Pozos ganó "Foto por cada pozo". Los tipos de presencia (vertidos, grafitis, roturas) usan "Sí" para algo malo y el resto para algo bueno, y se pintan siempre en verde.

### D.5 Clases de campo que admite el editor

Texto corto; texto largo; número; número de zona de riesgo; Sí/No (con "¿Dónde?" opcional); selector; foto; ubicación del ciclo ACS; ubicación del ciclo Red Localizada; plano con tabla de parcelas.

### D.6 Orden de la ficha

Cabecera (fecha, título, periodicidad y estado) → aviso ACS si toca → **Administración**: descripción, nota, herramienta, técnico (A), recurrencia (A) → **Gestión técnico**: estado, mediciones, fotos generales, observaciones → **Seguimiento**: comentarios, historial → botones.

Aseos sustituye sus campos por la tabla de ubicación, unidades y material. Pozos no muestra fotos generales. En los tipos con bloques, el orden es el de los bloques.

### D.7 Fichas de los 18 tipos, campo a campo

Incluye los cambios guardados en la base. "Aviso" vacío significa que no se compara nada. En las etiquetas con " — ", lo anterior al guion es el título del grupo.

#### 1. Red Distribución ACS (`DIARIO_ACS`)

- Origen: código, con cambios en la base (importante). Registros: 238.
- Periodicidad: Diario (L-V). Color #3B82F6. Herramienta: Termómetro.
- Descripción: Abrir los grifos durante 1 minuto con la manilla en caliente. Apuntar temperatura directamente del chorro.
- Importante: Temperatura debe ser >50°C.
- Texto original en código (importante): Temperatura debe ser >50°C. Las filas en amarillo hacerse el día indicado.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Ubicación del día (ciclo automático) | info_ciclo_acs | — | — | — | ubicacion_acs |
| 2 | Temperatura | numero | °C | — | <50 | temperatura |
| 3 | ¿Sale agua a ritmo normal? | sinno | — | — | — | sale_agua |

#### 2. Energía Solar Térmica BT (`DIARIO_SOLAR`)

- Origen: código, sin cambios. Registros: 238.
- Periodicidad: Diario (L-V). Color #F59E0B. Herramienta: —.
- Descripción: Tomar lectura de temperatura en el punto indicado.
- Importante: Registrar temperatura diariamente.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Temperatura | numero | °C | — | — (mín 0, máx 200, sin usar) | temperatura |

#### 3. Ruta de Aseos (`SEM_ASEOS`)

- Origen: código, con cambios en la base (descripcion, importante). Registros: 143.
- Periodicidad: 3 días por semana (L, X, V). Color #10B981. Herramienta: —.
- Descripción: Inspección visual y comprobación del correcto funcionamiento de lavabos, grifos, sanitarios.
- Importante: Tener controlado inventario de pilas (avisar si hay menos 20)
- Texto original en código (descripcion): Inspección visual y comprobación del correcto funcionamiento de lavabos, grifos, sanitarios, jaboneras, secamanos.
- Texto original en código (importante): Tener controlado inventario de pilas (avisar si <20). Un material → avisar.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Ubicación / Aseo | texto | — | Ej: Terminal Planta 0 - Aseo Masculino | — | ubicacion |
| 2 | Material utilizado | texto_largo | — | Pilas, electroválvulas, cartuchos, grifos, jaboneras... | — | material |
| 3 | ¿Estado general correcto? | sinno | — | — | — | estado_general |

#### 4. Red Distribución AFCH (`SEM_AFCH`)

- Origen: código, sin cambios. Registros: 48.
- Periodicidad: Semanal, viernes. Color #06B6D4. Herramienta: Termómetro.
- Descripción: Abrir grifos con manilla en frío unos minutos. Medir temperatura y comprobar caudal.
- Importante: Temperatura debe estar entre 20°C y 25°C. Usar baños menos utilizados.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | ¿Sale agua a ritmo normal? | sinno | — | — | — | sale_agua |
| 2 | Temperatura | numero | °C | — | >25 | temperatura |
| 3 | Indicar baño | texto | — | Baños menos utilizados - Escribe la ubicación | — | bano |

#### 5. Vegetación Zona No Pavimentada (`SEM_VEGETACION`)

- Origen: código, sin cambios. Registros: 48.
- Periodicidad: Semanal, jueves. Color #84CC16. Herramienta: Metro.
- Descripción: Medir la altura de la hierba en las zonas vegetales de pista.
- Importante: Si supera 15-20 cm hay que notificarlo.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Plano de zonas vegetales | plano_imagen | — | — | — | _plano |
| 2 | Franja entre pista y plataforma (I11) | numero | — | Altura en cm | >15 | zona11 |
| 3 | Franja + zona prácticas SEI (I5) | numero | — | Altura en cm | >15 | zona5 |
| 4 | Franja Oeste (I12) | numero | — | Altura en cm | >15 | zona12 |
| 5 | Franja Este (I2) | numero | — | Altura en cm | >15 | zona2 |
| 6 | ILS Área crítica - Senda (I1) | numero_critico | — | Altura en cm | >15 | zona_ils_senda |
| 7 | Aproximación (I16) | numero_critico | — | Altura en cm | >15 | zona16 |
| 8 | Localizador ILS (I8) | numero_critico | — | Altura en cm | >15 | zona8_loc |

#### 6. Estación tratamiento de agua (ETAP) (`SEM_ETAP`)

- Origen: código, con cambios en la base (nombre). Registros: 48.
- Periodicidad: Semanal, miércoles. Color #8B5CF6. Herramienta: Kit análisis cloro y pH manual.
- Descripción: En la sala de bombas, la centralita y el lavadero de al lado.
- Importante: Comparar valores cloro y pH del kit manual con la centralita (no deben diferir mucho).
- Texto original en código (nombre): ETAP - Sala de Bombas

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Temperatura agua grifo lavadero | numero | °C | — | — | temperatura |
| 2 | Cloro Kit manual | numero | mg/L | 0,2 - 1,0 | >1 | cloro_kit |
| 3 | pH Kit manual | numero | — | 6,5 - 9,5 | — | ph_kit |
| 4 | Cloro Centralita | numero | mg/L | 0,2 - 1,0 | >1 | cloro_centralita |
| 5 | pH Centralita | numero | — | 6,5 - 9,5 | — | ph_centralita |

#### 7. Limpieza de Pozos (`SEM_POZOS`)

- Origen: código, con cambios en la base (importante). Registros: 47.
- Periodicidad: Semanal, martes. Color #64748B. Herramienta: —.
- Descripción: Revisar pozos semanalmente. Limpiar cuando se observe suciedad.
- Importante: Cada vez que estén sucios hay que volver a limpiar. Foto por cada pozo.
- Texto original en código (importante): Cada vez que estén sucios hay que volver a limpiar.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Pozo 1 ¿Limpio? | sinno | — | — | — | pozo1 |
| 2 | Foto Pozo 1 | foto | — | — | — | foto_pozo1 |
| 3 | Pozo 2 ¿Limpio? | sinno | — | — | — | pozo2 |
| 4 | Foto Pozo 2 | foto | — | — | — | foto_pozo2 |
| 5 | Pozo 3 ¿Limpio? | sinno | — | — | — | pozo3 |
| 6 | Foto Pozo 3 | foto | — | — | — | foto_pozo3 |

#### 8. Instalación de bombeo e impulsión- Grupo Hidroneumático de Presión (`MEN_BOMBEO`)

- Origen: código, con cambios en la base (campos en bloques, nombre). Registros: 11.
- Periodicidad: Mensual. Color #EF4444. Herramienta: —.
- Descripción: Apuntar presión en manómetros de entrada y salida de la bomba, verificando valores normales.
- Importante: Si se detectan vibraciones o ruidos extraños, anotarlo.
- Texto original en código (nombre): Grupo Hidroneumático de Presión

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Presión Terminal Pasajeros | numero | bar | — | — | presion_terminal |
| 2 | Presión Bloque Técnico | numero | bar | — | — | presion_bt |
| 3 | Presión Riego y Aparcamiento | numero | bar | — | — | presion_riego |
| 4 | Presión trituradora | numero | bar | — | — | b_msiwupwhm53p |
| 5 | ¿Vibraciones o ruidos extraños? | sinno | — | — | — | vibraciones |

#### 9. Red Distribución Localizada (`MEN_RED_LOCAL`)

- Origen: código, sin cambios. Registros: 11.
- Periodicidad: Mensual. Color #F97316. Herramienta: Kit análisis cloro y pH manual.
- Descripción: En los grifos y duchas de las ubicaciones indicadas.
- Importante: Cloro libre residual: 1.0-2.0 mg/L. pH: entre 7.2 y 7.8

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Ubicación (ciclo mensual) | info_ciclo_red_local | — | — | — | ubicacion |
| 2 | Temperatura | numero | °C | — | — | temperatura |
| 3 | Nivel Cloro | numero | mg/L | 0,2 - 1,0 | — | cloro |
| 4 | Nivel pH | numero | — | 6,5 - 9,5 | — | ph |

#### 10. Ruta Vial + Plataforma + Señalización (`MEN_VIAL`)

- Origen: código, sin cambios. Registros: 11.
- Periodicidad: Mensual. Color #D97706. Herramienta: Vehículo / a pie.
- Descripción: Revisar balizamiento, tráfico, plataforma, señalización horizontal y vegetación.
- Importante: Hacerlo en ventana entre vuelos amplia para poder revisar pista.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Ruta Vial ¿Todo correcto? | sinno | — | — | — | ruta_vial |
| 2 | Limpieza Plataforma ¿Todo correcto? | sinno | — | — | — | limpieza_plataforma |
| 3 | Señalización Horizontal ¿Todo correcto? | sinno | — | — | — | senalizacion_horizontal |
| 4 | Vegetación Zona Pavimentada ¿Todo correcto? | sinno | — | — | — | vegetacion_pav |

#### 11. Separador de Grasas (`MEN_SEPARADOR`)

- Origen: código, con cambios en la base (descripcion). Registros: 11.
- Periodicidad: Mensual. Color #78716C. Herramienta: —.
- Descripción: Abrir tapa, retirar grasa flotante y restos sólidos. Medir nivel de lodos.
- Importante: Los residuos al contenedor asignado, NUNCA al desagüe.
- Texto original en código (descripcion): Abrir tapa, retirar grasa flotante y restos sólidos. Aclarar si necesario. Asegurar entradas/salidas no obstruidas.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | PSH Nº01 Terminal Carga - Nivel lodo | numero | cm | — | — | sep1_lodo |
| 2 | PSH Nº01 - ¿Limpio? | sinno | — | — | — | sep1_limpio |
| 3 | PSH Nº02 Vial Entrada - Nivel lodo | numero | cm | — | — | sep2_lodo |
| 4 | PSH Nº02 - ¿Limpio? | sinno | — | — | — | sep2_limpio |
| 5 | PSH Nº03 Aparcamiento L.E. - Nivel lodo | numero | cm | — | — | sep3_lodo |
| 6 | PSH Nº03 - ¿Limpio? | sinno | — | — | — | sep3_limpio |
| 7 | PSH Nº04 Restauración - Nivel lodo | numero | cm | — | — | sep4_lodo |
| 8 | PSH Nº04 - ¿Limpio? | sinno | — | — | — | sep4_limpio |
| 9 | PSH Nº05 Nave Punto Limpio - Nivel lodo | numero | cm | — | — | sep5_lodo |
| 10 | PSH Nº05 - ¿Limpio? | sinno | — | — | — | sep5_limpio |
| 11 | PSH Nº06 - Nivel lodo | numero | cm | — | — | sep6_lodo |
| 12 | PSH Nº06 - ¿Limpio? | sinno | — | — | — | sep6_limpio |
| 13 | PSH Nº07 Aparcamiento General - Nivel lodo | numero | cm | — | — | sep7_lodo |
| 14 | PSH Nº07 - ¿Limpio? | sinno | — | — | — | sep7_limpio |
| 15 | ¿Algo extraño? | texto_largo | — | Daños, obstrucciones, incidencias... | — | anomalia |

#### 12. Depósito de agua potable suministro de agua (`MEN_DEPOSITO_AGUA`)

- Origen: código, con cambios en la base (color, descripcion, campos en bloques). Registros: 25.
- Periodicidad: Mensual. Color #d5071b. Herramienta: —.
- Descripción: Inspección visual y comprobación de los niveles de los depósitos de agua. Verificación del correcto funcionamiento de la válvula de paso y corte por llenado del depósito acumulador
- Importante: Apuntar las medidas de los manómetros en los depósitos de agua potable y agua bruta.
- Texto original en código (descripcion): Inspección visual y comprobación del correcto funcionamiento de lavabos, grifos, sanitarios y de los niveles de los depósitos de agua.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Manómetro depósito agua potable | numero | bar | — | — | manometro_potable |
| 2 | Manómetro depósito agua bruta | numero | bar | — | — | manometro_bruta |
| 3 | ¿Funcionan correctamente válvula de paso y corte? | sinno | — | — | — | b_msisb93nhwmw |

#### 13. Limpieza Plataforma (`MEN_LIMPIEZA_PLATAFORMA`)

- Origen: código, sin cambios. Registros: 25.
- Periodicidad: Mensual. Color #84CC16. Herramienta: —.
- Descripción: Revisar la plataforma en busca de vertidos de combustible, aceite o marcas de caucho importantes.
- Importante: Documentar con foto cualquier incidencia detectada.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Vertidos de aceite — ¿Presencia? | sinno | — | — | — | aceite_ok |
| 2 | Vertidos de aceite — Foto | foto | — | — | — | aceite_foto |
| 3 | Vertidos de combustible — ¿Presencia? | sinno | — | — | — | combustible_ok |
| 4 | Vertidos de combustible — Foto | foto | — | — | — | combustible_foto |
| 5 | Marcas de caucho — ¿Presencia? | sinno | — | — | — | caucho_ok |
| 6 | Marcas de caucho — Foto | foto | — | — | — | caucho_foto |
| 7 | Otros — Observaciones | texto_largo | — | Cualquier otra incidencia en plataforma... | — | otros_obs |
| 8 | Otros — Foto | foto | — | — | — | otros_foto |

#### 14. Cubierta Edificios (`SEMES_CUBIERTA`)

- Origen: código, sin cambios. Registros: 0.
- Periodicidad: Semestral. Color #7C3AED. Herramienta: —.
- Descripción: Limpieza de subcubierta retirando restos vegetales, hojas y suciedad.
- Importante: Comprobar estado de chapas y pluviales.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Hangar Policía Nacional — ¿Limpio? | sinno | — | — | — | cub_hangar_pn_limpio |
| 2 | Hangar Policía Nacional — Estado pluviales | texto | — | — | — | cub_hangar_pn_pluv |
| 3 | Hangar Policía Nacional — Fotos | foto | — | — | — | cub_hangar_pn_foto |
| 4 | Edificio Sala de Bombas — ¿Limpio? | sinno | — | — | — | cub_bombas_limpio |
| 5 | Edificio Sala de Bombas — Estado pluviales | texto | — | — | — | cub_bombas_pluv |
| 6 | Edificio Sala de Bombas — Fotos | foto | — | — | — | cub_bombas_foto |
| 7 | Cubierta TWR — ¿Limpio? | sinno | — | — | — | cub_twr_limpio |
| 8 | Cubierta TWR — Estado pluviales | texto | — | — | — | cub_twr_pluv |
| 9 | Cubierta TWR — Fotos | foto | — | — | — | cub_twr_foto |
| 10 | Edificio Galpón — ¿Limpio? | sinno | — | — | — | cub_galpon_limpio |
| 11 | Edificio Galpón — Estado pluviales | texto | — | — | — | cub_galpon_pluv |
| 12 | Edificio Galpón — Fotos | foto | — | — | — | cub_galpon_foto |
| 13 | Edificio Nave Este — ¿Limpio? | sinno | — | — | — | cub_nave_este_limpio |
| 14 | Edificio Nave Este — Estado pluviales | texto | — | — | — | cub_nave_este_pluv |
| 15 | Edificio Nave Este — Fotos | foto | — | — | — | cub_nave_este_foto |
| 16 | Edificio Terminal Servicios Generales — ¿Limpio? | sinno | — | — | — | cub_tsg_limpio |
| 17 | Edificio Terminal Servicios Generales — Estado pluviales | texto | — | — | — | cub_tsg_pluv |
| 18 | Edificio Terminal Servicios Generales — Fotos | foto | — | — | — | cub_tsg_foto |
| 19 | Edificio Terminal de Carga — ¿Limpio? | sinno | — | — | — | cub_tcarga_limpio |
| 20 | Edificio Terminal de Carga — Estado pluviales | texto | — | — | — | cub_tcarga_pluv |
| 21 | Edificio Terminal de Carga — Fotos | foto | — | — | — | cub_tcarga_foto |
| 22 | Edificio Halconera — ¿Limpio? | sinno | — | — | — | cub_halconera_limpio |
| 23 | Edificio Halconera — Estado pluviales | texto | — | — | — | cub_halconera_pluv |
| 24 | Edificio Halconera — Fotos | foto | — | — | — | cub_halconera_foto |
| 25 | Edificio Bloque Técnico — ¿Limpio? | sinno | — | — | — | cub_bloque_limpio |
| 26 | Edificio Bloque Técnico — Estado pluviales | texto | — | — | — | cub_bloque_pluv |
| 27 | Edificio Bloque Técnico — Fotos | foto | — | — | — | cub_bloque_foto |
| 28 | Edificio Torre de Control — ¿Limpio? | sinno | — | — | — | cub_torre_limpio |
| 29 | Edificio Torre de Control — Estado pluviales | texto | — | — | — | cub_torre_pluv |
| 30 | Edificio Torre de Control — Fotos | foto | — | — | — | cub_torre_foto |
| 31 | Edificio Hangar Xunta de Galicia — ¿Limpio? | sinno | — | — | — | cub_xunta_limpio |
| 32 | Edificio Hangar Xunta de Galicia — Estado pluviales | texto | — | — | — | cub_xunta_pluv |
| 33 | Edificio Hangar Xunta de Galicia — Fotos | foto | — | — | — | cub_xunta_foto |
| 34 | Edificio Servicios Aeroportuarios — ¿Limpio? | sinno | — | — | — | cub_serv_limpio |
| 35 | Edificio Servicios Aeroportuarios — Estado pluviales | texto | — | — | — | cub_serv_pluv |
| 36 | Edificio Servicios Aeroportuarios — Fotos | foto | — | — | — | cub_serv_foto |
| 37 | ¿Algo extraño o a mejorar? | texto_largo | — | — | — | anomalia |

#### 15. Zona de Juegos P10 Terminal (`TRIM_JUEGOS_P10`)

- Origen: código, con cambios en la base (). Registros: 13.
- Periodicidad: Trimestral. Color #EC4899. Herramienta: —.
- Descripción: Revisión trimestral del parque infantil P10 en terminal.
- Importante: Revisar cada elemento y documentar con foto.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Tornillos — Verificar que están todos los tornillos | sinno | — | — | — | tornillos_ok |
| 2 | Tornillos — Foto | foto | — | — | — | tornillos_foto |
| 3 | Soportes — Estado de los soportes y patas | sinno | — | — | — | puntales_ok |
| 4 | Soportes — Foto | foto | — | — | — | puntales_foto |
| 5 | Roturas — Posibles roturas | sinno | — | — | — | roturas_ok |
| 6 | Roturas — Foto | foto | — | — | — | roturas_foto |
| 7 | Grafitis — Presencia de grafitis, marcas o pintadas | sinno | — | — | — | grafitis_ok |
| 8 | Grafitis — Foto | foto | — | — | — | grafitis_foto |

#### 16. DEPÓSITO AGUA POTABLE SUMINISTRO DE AGUA (`CUSTOM_1786095107700`)

- Origen: creado por el usuario en la base de datos. Registros: 0.
- Periodicidad: Mensual. Color #3B82F6. Herramienta: —.
- Descripción: Revisar nivel de agua en el depósito de Agua potable y bruta. Verificación del correcto funcionamiento de la válvula de paso y corte por llenado del depósito acumulador
- Importante: —

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | Nivel de agua - Depósito agua potable | numero | — | — | — | b_msiqt0e3gv9x |
| 2 | (sin etiqueta) | foto | — | — | — | b_msiqupvcb2ew |
| 3 | Nivel de agua - Depósito agua bruta | numero | — | — | — | b_msiqva1w4zs8 |
| 4 | (sin etiqueta) | foto | — | — | — | b_msiqvt497xaw |
| 5 | ¿Funcionan correctamente válvulas de paso y corte? | sinno | — | — | — | b_msiqvxymig90 |

#### 17. Colector y drenaje (`CUSTOM_1786096804104`)

- Origen: creado por el usuario en la base de datos. Registros: 9.
- Periodicidad: Mensual. Color #e48c11. Herramienta: —.
- Descripción: Supervisar red de drenaje que la salida de los colectores y retirar cualquier elemento que obstaculicen la salida de agua.  Se inspeccionará la presencia de fisuras, roturas o problemas de erosión en la boca  de los colectores.
- Importante: Cualquier boca que se encuentre dañada y sea necesario reparación, indicarla en el apartado de comentarios técnico identificándola. Todas las bocas cuentan con cartel indicativo.

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | (imagen) | bloque imagen | — | — | — | b_msirm685ssh2 |
| 2 | Revisar si las bocas de la red de drenaje están limpias. | sinno | — | — | — | b_msirphzr2nal |
| 3 | Incluir fotos de limpieza - Antes/después | foto | — | — | — | b_msirq8og1wyx |
| 4 | ¿Fisuras, roturas o cualquier otra anomalía en alguna boca? | sinno | — | — | — | b_msirrb0q7kwv |
| 5 | Incluir foto bocas dañadas | foto | — | — | — | b_msirwm3owlkc |

#### 18. Aparcamiento (`CUSTOM_1786099037924`)

- Origen: creado por el usuario en la base de datos. Registros: 3.
- Periodicidad: Mensual. Color #3B82F6. Herramienta: —.
- Descripción: Comprobación del estado superficial del pavimento. Inspección visual de los elementos de balizamiento y de la señalización horizontal
- Importante: —

| Orden | Etiqueta | Clase | Unidad | Texto de ayuda en el campo | Aviso | id |
|---|---|---|---|---|---|---|
| 1 | APARCAMIENTO PLANTA 1 | bloque titulo | — | — | — | b_msk4nv804b90 |
| 2 | ¿Hay hundimientos, baches o losas fragmentadas? | sinno | — | — | — | b_msit364eoa9n |
| 3 | (sin etiqueta) | foto | — | — | — | b_msk4tj6agfnu |
| 4 | Estado de los diferentes elementos de balizamiento o (hitos, barreras de plástico tipo New Jersey, conos, etc) ¿Todo bien? | sinno | — | — | — | b_msk4q54weg5f |
| 5 | (sin etiqueta) | foto | — | — | — | b_msk4tysm5u11 |
| 6 | Estado de señalización vertical ¿Todo bien? | sinno | — | — | — | b_msk4qodr4dn9 |
| 7 | (sin etiqueta) | foto | — | — | — | b_msk4u9q6sp1h |
| 8 | Estado de señalización horizontal ¿Es visible? | sinno | — | — | — | b_msk4sam5wwk2 |
| 9 | (sin etiqueta) | foto | — | — | — | b_msk4uqpjzvf1 |
| 10 | RESUMEN DE  ESTADO APARCAMIENTO PLANTA 1 | texto_largo | — | — | — | b_msk53tuzsd8i |
| 11 | APARCAMIENTO PLANTA 3 | bloque titulo | — | — | — | b_msk4x2dk90ut |
| 12 | ¿Hay hundimientos, baches o losas fragmentadas? | sinno | — | — | — | b_msk4xi2v9sj6 |
| 13 | (sin etiqueta) | foto | — | — | — | b_msk4xw642u5u |
| 14 | Estado de los diferentes elementos de balizamiento o (hitos, barreras de plástico tipo New Jersey, conos, etc) ¿Todo bien? | sinno | — | — | — | b_msk4y928jg7v |
| 15 | (sin etiqueta) | foto | — | — | — | b_msk4yl5v8i2x |
| 16 | Estado de señalización vertical ¿Todo bien? | sinno | — | — | — | b_msk4z32rawp5 |
| 17 | (sin etiqueta) | foto | — | — | — | b_msk4zf6ao0vp |
| 18 | Estado de señalización horizontal ¿Es visible? | sinno | — | — | — | b_msk4zwtpjxh3 |
| 19 | (sin etiqueta) | foto | — | — | — | b_msk50544qmm9 |
| 20 | RESUMEN DE ESTADO APARCAMIENTO PLANTA 3 | texto_largo | — | — | — | b_msk55w0vza5g |
| 21 | (fotos) | bloque fotos (oculto) | — | — | — | b_msk4sh6f8gng |
| 22 | (observaciones) | bloque observaciones (oculto) | — | — | — | b_msk5c0lw2209 |

**Acceso a cubiertas**, escrito en el código y nunca mostrado: arnés y línea de vida en Cubierta TWR y Torre de Control; acceso parcial en Terminal de Carga; con acceso en Bloque Técnico; sin acceso en las demás (Policía Nacional, Sala de Bombas, Galpón, Nave Este, Terminal Servicios Generales, Halconera, Xunta, Servicios Aeroportuarios).

### D.8 Quién puede hacer qué según la base (probado)

| Operación | Sin sesión o sin aprobar | Técnico | Visor | Admin | Superadmin |
|---|---|---|---|---|---|
| Leer preventivos, técnicos y tipos | no | sí | sí | sí | sí |
| Escribir o borrar un preventivo | no | sí | no | sí | sí |
| Reescribir la lista entera | no | no | no | no | no |
| Cambiar técnicos o tipos | no | no | no | sí | sí |
| Cambiar materiales | no | sí | no | sí | sí |
| Leer usuarios | no | no | sí | sí | sí |
| Leer el PIN | no | no | no | no | no |
| Cambiar el PIN | no | no | no | sí (la interfaz no lo ofrece) | sí |
| Ver solicitudes e historial de copias | no | no | no | sí | sí |
| Escribir o borrar notificaciones de todos | no | sí | no | sí | sí |

El técnico puede **borrar** cualquier preventivo por debajo de la interfaz, aunque no vea el botón.

## E. Cálculos recalculados

Resultado de la app: función real ejecutada con los datos de la copia. A mano: programa aparte, sin usar código de la app.

| Caso | App | A mano | ¿Cuadra? |
|---|---|---|---|
| Ubicación ACS, 718 días laborables (abr. 2026 - dic. 2028) | — | — | Sí, los 718 |
| ACS del 24-12-2026 | Salvamento Habitaciones Nº1-4 | igual | Sí |
| Ubicación Red Localizada, 33 meses | — | — | Sí, los 33 |
| Hoy, 24-12-2026 | 0/3 | 0/3 | Sí |
| Atrasados, 24-12-2026 | 67 | 505 en total; 64 del mes | **No** |
| Completados, pendientes y total de diciembre | 0 / 85 / 85 | 0 / 85 / 85 | Sí |
| Hoy, 15-07-2026 a las 00:30 | 3/3 (los del día 14) | 4/4 | **No** |
| Cajas el 1-08-2026 a las 00:30 | "Hoy" 4/4 | 0/0, es sábado | **No** |
| Histórico de julio 2026 | 86, 86, 100 % | 86, 86, 100 % | Sí |
| Estadísticas de julio, por fecha prevista | 86 | 86 | Sí |
| Lo mismo, por fecha real de cierre | no lo da | 90 | Definición distinta |
| Julio por técnico y sin asignar | 40, 1, 17, 0, 0 y 28 | igual | Sí |
| Material de aseos, todo el periodo | Pila 56, Electroválvula 2 | igual | Sí |
| Realizados por tipo, los 18 informes | p. ej. ACS 55/238, Aseos 33/143, AFCH 11/48 | igual | Sí |
| Informe conjunto de julio 2026 | 86 fichas, 86 completadas | igual | Sí |
| Informe AFCH solo con "Desde" 1-07-2026 | "Todo el historial", 11/48 | Debería empezar en julio | **No** |
| Aviso de cloro 1,41 con límite >1 | No avisa | Debe avisar | **No** |
| Mensual desde el 31-01-2027 | 01-02, 03-03, 05-04, 03-05 | 01-02, 01-03, 31-03, 30-04 (fin de mes; en fin de semana, al lunes) | **No** |
| Trimestral desde el 30-11-2026 | 30-11, 02-03, 02-06, 02-09 | 30-11, 01-03, 31-05, 30-08 | **No** |
| Anual desde el 28-12-2026 | 28-12 de 2027 y 2028 | igual | Sí |
| Automáticos generados en 4 fechas futuras | 0 duplicados | 0 | Sí |
| Diarios guardados hasta | 28-02-2027 como tope | 26-02-2027, último laborable | Sí |

## F. Documentos

Los tres se abren en una ventana nueva como página web y se imprimen desde el navegador. **Ninguno define tamaño de página, orientación, márgenes ni numeración.** Ninguno lleva logotipo, firmas, código de formato AENA, textos legales ni importes. Si el navegador bloquea ventanas emergentes: "Activa las ventanas emergentes en el navegador para exportar". Todos llevan una barra, que no se imprime, con "Volver a la app" e "Imprimir / Guardar PDF".

### Documento 1. PDF de un preventivo
- **Quién y desde dónde:** cualquiera, botón "Exportar PDF" de la ficha. Usa lo que hay en pantalla, aunque no esté guardado.
- **Orden:**
  1. "AEROPUERTO DE VIGO · MAXIMO · PREVENTIVOS"
  2. Nombre del preventivo
  3. Periodicidad · Fecha (AAAA-MM-DD)
  4. Etiquetas de periodicidad y estado (códigos internos)
  5. Técnico, si hay
  6. Descripción del tipo
  7. "Mediciones y datos": tabla Campo / Valor con unidad; las fotos de campo, a 150×112; "Sin fotos" si no hay
  8. "Checklist", si hay: ✓, N/A u ○
  9. Observaciones, si hay
  10. Material utilizado, si hay (siempre vacío)
  11. Fotos generales, a 180×135
  12. "Generado el dd/mm/aaaa"
- **Falta:** ubicación ACS y Red Localizada, tabla de aseos, nota "Importante", herramienta, comentarios, hora de cierre y aviso de valores fuera de límite.

### Documento 2. Informe de evidencias de todos los tipos
- **Quién y desde dónde:** A, S y V. Estadísticas, "Generar informe de evidencias PDF". Filtro por fecha prevista; solo si están las dos fechas.
- **Orden:**
  1. Título "Todos los informes — desde → hasta" o "— Todo el historial"
  2. Por cada tipo con registros, en página nueva: nombre y "N preventivos · M completados"
  3. Por cada preventivo, por fecha: fecha · técnico · estado (✓ Completado, N/A o Pendiente)
  4. Tabla: ubicación del ciclo (ACS y Red Localizada) y campos con unidad
  5. En Aseos: tabla Ubicación / Ud. / Material
  6. Observaciones, fotos generales y fotos por campo, a 180×135
- **Totales:** M cuenta solo Completado, sin N/A.

### Documento 3. Informe por tipo
- **Quién y desde dónde:** A, S y V. Estadísticas, "Por tipo de preventivo".
- **Orden:**
  1. "AEROPUERTO DE VIGO · PREVENTIVOS · INFORME MENSUAL"
  2. Nombre del tipo
  3. Periodo · "X/Y realizados" (aquí X **sí** suma N/A)
  4. Descripción
  5. Fichas, como en el documento 2
  6. Solo en Aseos: "Material total utilizado en el periodo" (Material / Ud. totales, de mayor a menor) y "Baños con más incidencias (top materiales usados)", gráfico con las 12 primeras ubicaciones, por material y con leyenda
- **Sin registros:** "Sin preventivos registrados este mes".
- **Nota:** "incidencias" aquí significa unidades de material gastadas. Primera ubicación actual: Terminal, planta 1, Filtro embarque 3-4 masculino, con 9.

### Copia de seguridad
Archivo JSON que sube el servidor al repositorio: preventivos, técnicos, materiales, tipos, usuarios e historial de copias. No existe exportación a Excel.

