// Todo es inventado: personas, lugares, importes y referencias.
const HOY='Jueves 24 de diciembre';
const AP={VGO:{n:'Vigo',tec:'Iago'},IBZ:{n:'Ibiza',tec:'Neus'}};
// o = oficio: decide el icono
const CAMPO={VGO:[
 {id:'0241',o:'agua',t:'Grifo que no cierra',d:'Pierde agua de forma continua. Corta la llave de paso, debajo del lavabo.',lugar:'Aseo de la puerta 4',ruta:'Terminal, planta 1',tipo:'Incidencia',dias:2,hora:'08:00',chat:[['Oficina','Ayer, 17:12','Hay recambio en el almacén, estante 3.']]},
 {id:'P-118',o:'calor',t:'Temperatura del agua caliente',d:'Deja correr el agua un minuto antes de medir.',lugar:'Vestuario del bloque técnico',ruta:'Bloque técnico, planta 0',tipo:'Preventivo diario',hora:'09:00',med:{n:'Temperatura',u:'°C',min:50}},
 {id:'0243',o:'luz',t:'Luminaria fundida',d:'Es la segunda sobre la cinta. Hace falta escalera.',lugar:'Cinta 2 de equipajes',ruta:'Terminal, planta 0',tipo:'Incidencia',hora:'10:00'},
 {id:'P-119',o:'limpio',t:'Ruta de aseos',d:'Revisa pilas, cisternas y secamanos.',lugar:'Aseos de llegadas',ruta:'Terminal, planta 0',tipo:'Preventivo semanal',hora:'11:30',comp:['Pilas','Cisternas','Secamanos']},
 {id:'P-121',o:'fosa',t:'Separador de grasas',d:'Mide el nivel de lodo y anota si hay olor.',lugar:'Salida del aparcamiento',ruta:'Exterior',tipo:'Preventivo mensual',hora:'12:30'},
 {id:'P-117',o:'agua',t:'Presión del grupo de agua',d:'Lectura de los tres manómetros.',lugar:'Sala de bombas',ruta:'Bloque técnico, sótano',tipo:'Preventivo mensual',hora:'07:40',ok:1,foto:1}],
IBZ:[
 {id:'V-061',o:'verde',t:'Desbroce de la zona 12',d:'Avisa a la torre antes de entrar. Repasa el borde del camino.',lugar:'Campo de vuelo',ruta:'Lado norte',tipo:'Desbroce',hora:'08:00'},
 {id:'V-055',o:'puerta',t:'Corte junto al vallado',d:'Deja libre un metro a cada lado.',lugar:'Vallado norte, tramo 6',ruta:'Camino perimetral',tipo:'Vallado',dias:3,hora:'10:00'},
 {id:'L-020',o:'limpio',t:'Limpieza de plataforma',d:'Repasa las manchas de aceite del puesto 7.',lugar:'Plataforma, 39 puestos',ruta:'Lado aire',tipo:'Limpieza',hora:'12:00'},
 {id:'V-060',o:'verde',t:'Desbroce de la zona 9',d:'Repaso del margen.',lugar:'Campo de vuelo',ruta:'Lado sur',tipo:'Desbroce',hora:'07:15',ok:1,foto:1}]};
const LARGO={t:'Revisión completa de las puertas automáticas correderas de acceso al vestíbulo de facturación',lugar:'Vestíbulo de facturación, lado aparcamiento, junto a la oficina de información y objetos perdidos',d:'La puerta interior se queda abierta cuando pasan dos carros seguidos. La empresa anterior ajustó el sensor en marzo, pero el fallo ha vuelto. Avisa a seguridad antes de cortar la corriente y deja una persona vigilando el paso mientras dure la prueba.'};
// dec = hay que decidir
const OFI={VGO:[
 {id:'0238',n:[2,2,3],o:'puerta',t:'Sustitución de la persiana del almacén',lugar:'Bloque técnico',tec:'Marta Souto',est:'aprobar',prev:'18/12/2026',dec:1,d:'La oferta y el presupuesto propio están adjuntos. Falta tu aprobación para enviarlo a AENA.',imp:38720,a:['Aprobar','Devolver']},
 {id:'P-112',n:[1,0,1],o:'calor',t:'Agua caliente a 46,7\u00a0°C',lugar:'Aseo de embarque',tec:'Iago Pena',est:'limite',prev:'23/12/2026',dec:1,d:'El mínimo es 50 °C. Motivo anotado: caldera en rearme.',a:['Repetir mañana','Dar por visto']},
 {id:'0241',n:[1,0,1],o:'agua',t:'Grifo que no cierra',lugar:'Aseo de la puerta 4',tec:'Iago Pena',est:'atrasado',dias:2,prev:'22/12/2026',dec:1,d:'Iago lo tiene hoy a las 08:00.',a:['Pasar a Marta','Esperar a hoy']},
 {id:'P-098',n:[0,0,0],o:'fosa',t:'Limpieza de pozos',lugar:'Aparcamiento',tec:'Sin asignar',est:'atrasado',dias:5,prev:'19/12/2026',dec:1,d:'Nadie lo tiene asignado. Marta está libre de 10:00 a 12:00.',a:['Asignar a Marta','Cambiar fecha']},
 {id:'P-117',n:[1,0,0],o:'agua',t:'Presión del grupo de agua',lugar:'Sala de bombas',tec:'Iago Pena',est:'hecho',prev:'24/12/2026',d:'Completado a las 07:52, con foto.'},
 {id:'P-118',n:[0,0,0],o:'calor',t:'Temperatura del agua caliente',lugar:'Bloque técnico',tec:'Iago Pena',est:'curso',prev:'24/12/2026',d:'Empezado a las 09:04.'},
 {id:'0243',n:[1,0,2],o:'luz',t:'Luminaria fundida',lugar:'Cinta 2 de equipajes',tec:'Iago Pena',est:'hoy',prev:'24/12/2026',d:'Hace falta escalera.'},
 {id:'P-119',n:[0,0,0],o:'limpio',t:'Ruta de aseos',lugar:'Aseos de llegadas',tec:'Iago Pena',est:'hoy',prev:'24/12/2026',d:'Pilas, cisternas y secamanos.'},
 {id:'P-121',n:[0,0,0],o:'fosa',t:'Separador de grasas',lugar:'Salida del aparcamiento',tec:'Iago Pena',est:'hoy',prev:'24/12/2026',d:'Medir el nivel de lodo.'},
 {id:'0240',n:[2,0,1],o:'puerta',t:'Puerta que no cierra',lugar:'Puerta 2',tec:'Marta Souto',est:'curso',prev:'24/12/2026',d:'Empezado a las 08:10.'},
 {id:'0229',n:[1,1,2],o:'agua',t:'Fluxor de urinario',lugar:'Aseos de llegadas',tec:'Marta Souto',est:'material',prev:'28/12/2026',d:'El pedido llega el 28 de diciembre.'}],
IBZ:[
 {id:'V-058',n:[1,0,1],o:'verde',t:'Hierba a 24 cm en la franja',lugar:'Franja de pista, tramo 3',tec:'Neus Marí',est:'limite',prev:'23/12/2026',dec:1,d:'El límite en pista es de 20 cm.',a:['Crear desbroce','Dar por visto']},
 {id:'V-055',n:[0,0,1],o:'puerta',t:'Corte junto al vallado',lugar:'Vallado norte, tramo 6',tec:'Neus Marí',est:'atrasado',dias:3,prev:'21/12/2026',dec:1,d:'Neus lo tiene hoy a las 10:00.',a:['Pasar a Toni','Esperar a hoy']},
 {id:'V-061',n:[1,0,0],o:'verde',t:'Desbroce de la zona 12',lugar:'Campo de vuelo',tec:'Neus Marí',est:'curso',prev:'24/12/2026',d:'Empezado a las 08:05.'},
 {id:'L-020',n:[0,0,0],o:'limpio',t:'Limpieza de plataforma',lugar:'Plataforma, 39 puestos',tec:'Neus Marí',est:'hoy',prev:'24/12/2026',d:'Manchas de aceite en el puesto 7.'},
 {id:'V-062',n:[0,0,0],o:'verde',t:'Desbroce de la zona 15',lugar:'Campo de vuelo',tec:'Toni Ribas',est:'hoy',prev:'24/12/2026',d:'Con el tractor.'},
 {id:'V-060',n:[2,0,0],o:'verde',t:'Desbroce de la zona 9',lugar:'Campo de vuelo',tec:'Neus Marí',est:'hecho',prev:'24/12/2026',d:'Completado a las 07:58, con foto.'}]};
const CERT={fijo:500000,pen:-12000,ant:621890,mat:[{o:'0229',n:'Fluxor temporizado',c:4,p:3850},{o:'0218',n:'Luminaria LED empotrada',c:6,p:2475},{o:'0221',n:'Electroválvula de urinario',c:2,p:null},{o:'P-104',n:'Pila alcalina para grifo',c:24,p:115}],obra:[{o:'0207',n:'Sustitución de puerta cortafuegos',i:86400,ok:1},{o:'0238',n:'Sustitución de la persiana del almacén',i:38720,ok:0}]};
