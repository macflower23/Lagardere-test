# Fase 2 · Diseño de Saidres de Trasdeza

> **Sin aprobar.** Las tres propuestas de este documento se descartaron por sosas. La segunda ronda, que es la que contiene ahora `prototipo/`, se descartó por excesiva. La tercera partirá de una app de referencia. Siguen valiendo las reglas de lectura, táctiles y de estados del apartado 4.

Tres propuestas para elegir una. El prototipo se abre en cualquier navegador, sin instalar nada: `prototipo/index.html`. Todos los datos son inventados y nada se guarda ni se envía.

## 1. Recomendación

**Elegiría la A, «Hoja de ruta».** Es la única que resuelve bien las dos mitades del trabajo: el técnico ve su día en orden y la oficina tiene una tabla densa con el detalle al lado. Su certificación se parece al documento que recibe AENA, así que lo que se revisa es lo que se envía.

De la B me llevaría una cosa: **poder hacer la foto del primer trabajo pendiente desde la propia lista**, que ahorra un toque. Lo enseñaría antes de construirlo.

| | A · Hoja de ruta | B · Señal | C · Plano |
|---|---|---|---|
| Ordena por | Hora del día | Urgencia, de uno en uno | Lugar |
| Toques para completar con foto | 4 | 3 | 4 |
| Trabajos visibles sin desplazar (390 × 844) | 5 | El actual y 4 más | 3 |
| Mejor para | Días con muchos trabajos y oficina | Sol, guantes y noche | Vegetación y rondas por zonas |
| Punto débil | Es la más sobria | En oficina caben menos datos | Exige mantener un plano de cada aeropuerto |

Elegir A no quita el mapa de Ibiza: Plano sigue siendo un módulo propio.

## 2. Las tres propuestas

### A · Hoja de ruta

Un parte de trabajo bien impreso: papel blanco, filetes finos, esquinas casi rectas y sin tarjetas. Letra IBM Plex Sans, con la versión estrecha para números y tablas. Verde de la marca solo en la acción principal.

![A en el móvil: Hoy, ficha y Hoy en oscuro](img/dis-a-movil.jpg)
![A en oficina: tabla y detalle](img/dis-a-oficina.jpg)
![A en certificación: hoja del documento y comprobaciones](img/dis-a-cert.jpg)

### B · Señal

La señalética de un aeropuerto: el lugar en grande y una sola cosa que hacer. Letra B612, diseñada para pantallas de cabina de avión. Naranja de la marca en la acción principal. La oficina ve un tablero de salidas con lo que tiene que decidir arriba.

![B en el móvil](img/dis-b-movil.jpg)
![B en oficina](img/dis-b-oficina.jpg)
![B en certificación](img/dis-b-cert.jpg)

### C · Plano

El aeropuerto como índice: se toca una zona y salen sus trabajos. Letra Hanken Grotesk, verdes suaves y la ficha como conversación entre campo y oficina. La certificación enseña de dónde sale cada euro.

![C en el móvil](img/dis-c-movil.jpg)
![C en oficina](img/dis-c-oficina.jpg)
![C en certificación](img/dis-c-cert.jpg)

El plano del prototipo es un esquema inventado, no el del aeropuerto real.

## 3. Qué probar en el prototipo

La barra superior cambia de propuesta, pantalla, situación y tema.

1. **Técnico:** en «Hoy», completa «Grifo que no cierra» con foto.
2. **Medida:** abre «Temperatura del agua caliente» y escribe `46,7`. Pide el motivo antes de dejar completar.
3. **Oficina:** aprueba el presupuesto 0238 y cambia de Vigo a Ibiza.
4. **Certificación:** intenta emitir. Pon `31,45` en el precio que falta, pasa la obra 0238 a diciembre y emite: total 6.137,00 €.
5. **Situaciones:** «Sin conexión», «Error», «Textos largos» y las demás, en la lista desplegable.
6. **Un solo aeropuerto:** el selector desaparece.

En el prototipo la cámara es simulada y varios botones secundarios solo indican dónde irán.

## 4. Reglas comunes, elijas la que elijas

### Color y estado

El color solo informa del estado o de la acción principal. **Rojo significa que alguien tiene que actuar.** Cada estado lleva siempre icono y texto, de modo que se entiende sin distinguir colores.

| Estado | Forma del icono | Color |
|---|---|---|
| Atrasado | Triángulo | Rojo |
| Fuera de límite | Rombo | Rojo |
| Por aprobar | Recuadro con flecha | Ámbar |
| Espera material | Círculo con pausa | Ámbar |
| En curso | Círculo a medias | Azul |
| Previsto hoy | Círculo vacío | Gris |
| Completado | Círculo con marca | Verde |
| Pendiente de enviar | Nube | Azul |

El verde y el naranja salen del logo. El verde se ha oscurecido para que el texto blanco se lea encima (`#2b6b00`). El naranja (`#f58a1f`) solo se usa de fondo, con texto oscuro.

### Medidas

| Regla | Valor |
|---|---|
| Texto principal | Desde 16 px |
| Texto secundario | Desde 14 px |
| Contraste | 4,5:1 o más, en claro y en oscuro |
| Zona táctil en el móvil | Desde 48 px; acción principal, 64 px |
| Zoom | Siempre permitido |
| Importes | Alineados a la derecha, con cifras del mismo ancho |

### Móvil y ordenador

- **Móvil:** la acción principal está siempre abajo, al alcance del pulgar, y dice lo siguiente que toca: «Hacer foto» y después «Completar». Completar tiene «Deshacer» en vez de una pregunta de confirmación.
- **Ordenador:** tabla, filtros y detalle a la vez, sin ventanas encima. Las flechas cambian de fila y todo se puede usar con el teclado.
- **Aeropuerto activo:** siempre en la cabecera, con nombre y código. Se cambia en un toque en oficina. Quien solo tiene uno no ve selector.
- **Tema:** claro, oscuro o el del móvil.

### Situaciones

![Estados en el móvil](img/dis-estados.jpg)

| Situación | Qué hace la app |
|---|---|
| Cargando | Enseña el hueco de la lista y dice qué carga |
| Vacío | Confirma que la lista está al día |
| Error | Dice expresamente que no significa que no haya trabajos (C-2) |
| Sin conexión | Avisa y deja seguir |
| Pendiente de enviar | Lo marca en cada trabajo y en la cabecera |
| Sin permiso | Explica a quién pedirlo |
| Textos largos | Se ven enteros en la ficha; nada se sale de la pantalla |

### Textos

Frases cortas, de tú, en español de España. Los botones dicen lo que hacen («Aprobar», «Pasar a diciembre»). Un aviso explica qué ha pasado y qué hacer.

## 5. Marca

- **Logo:** se usa el JPG actual, sin redibujarlo. Sobre fondo oscuro necesita un recuadro blanco porque no tiene transparencia. **Hace falta el original vectorial** (AI, SVG o PDF), y si existe, la versión para fondo oscuro.
- **Dónde aparece:** acceso, cabecera, pestaña, icono y documentos propios. En los modelos oficiales de AENA se respeta su cabecera.
- **Nombre completo:** Saidres de Trasdeza. **Nombre bajo el icono del móvil:** propongo **Saidres**, porque el completo saldría cortado. Alternativa: SdT, que es lo que dice el logo.
- **Icono:** pendiente del vectorial. No he inventado uno.

## 6. Qué se ha comprobado

Con Chromium, sobre el prototipo:

- 252 combinaciones de propuesta, pantalla, tema, situación y aeropuerto, a 390 y 1440 px: sin errores, sin desbordes, sin contraste por debajo de 4,5:1, sin letra menor de 14 px y sin zonas táctiles menores de 48 px en el móvil. No incluye los rótulos dentro del plano, que miden 13,5 px y se han revisado a ojo.
- Móvil pequeño, de 360 px, en situación normal, sin conexión y con textos largos.
- Completar con foto: 4 toques en A y C, 3 en B, con y sin conexión.
- Certificación: no deja emitir con datos pendientes y el total cuadra al resolverlos.

**Sin comprobar:** móviles reales, sol directo, guantes, lectores de pantalla y personas de vuestro equipo. Lo más útil ahora sería que un técnico probase la propuesta elegida cinco minutos, sin explicarle nada.
