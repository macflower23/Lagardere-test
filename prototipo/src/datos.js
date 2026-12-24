// Todo es inventado: personas, lugares, importes y referencias.
const HOY='jueves 24 de diciembre';
const AEROPUERTOS={VGO:{n:'Vigo'},IBZ:{n:'Ibiza'}};
const TRABAJOS=[
 {id:'0241',t:'Grifo que no cierra',d:'Pierde agua de forma continua. Hay que cortar la llave de paso, debajo del lavabo.',lugar:'Aseo de la puerta 4',zona:'emb',ruta:'Terminal, planta 1',tipo:'Incidencia',est:'atrasado',dias:2,hora:'08:00'},
 {id:'P-118',t:'Temperatura del agua caliente',d:'Deja correr el agua un minuto antes de medir.',lugar:'Vestuario del bloque técnico',zona:'tec',ruta:'Bloque técnico, planta 0',tipo:'Preventivo diario',est:'hoy',hora:'09:00',med:{n:'Temperatura',u:'°C',min:50}},
 {id:'P-119',t:'Ruta de aseos',d:'Revisa pilas, cisternas y secamanos.',lugar:'Aseos de llegadas',zona:'lleg',ruta:'Terminal, planta 0',tipo:'Preventivo semanal',est:'hoy',hora:'10:00'},
 {id:'0243',t:'Luminaria fundida',d:'Es la segunda sobre la cinta. Hace falta escalera.',lugar:'Cinta 2 de equipajes',zona:'lleg',ruta:'Terminal, planta 0',tipo:'Incidencia',est:'hoy',hora:'11:30'},
 {id:'P-121',t:'Separador de grasas',d:'Mide el nivel de lodo y anota si hay olor.',lugar:'Salida del aparcamiento',zona:'apa',ruta:'Exterior',tipo:'Preventivo mensual',est:'hoy',hora:'12:30'},
 {id:'P-117',t:'Presión del grupo de agua',d:'Lectura de los tres manómetros.',lugar:'Sala de bombas',zona:'tec',ruta:'Bloque técnico, sótano',tipo:'Preventivo mensual',est:'hecho',hora:'07:40',foto:1}
];
const LARGO={t:'Revisión completa de las puertas automáticas correderas de acceso al vestíbulo de facturación y de sus sensores de presencia',lugar:'Vestíbulo de facturación, lado aparcamiento, junto a la oficina de información y objetos perdidos',d:'La puerta interior se queda abierta cuando pasan dos carros seguidos. La empresa de mantenimiento anterior ajustó el sensor en marzo, pero el fallo ha vuelto. Avisa a seguridad antes de cortar la corriente y deja una persona vigilando el paso mientras dure la prueba.'};
const OFICINA={VGO:[
 {id:'0238',est:'aprobar',t:'Sustitución de la persiana del almacén',zona:'tec',lugar:'Bloque técnico',tec:'Marta Souto',prev:'18 dic',paso:'Aprobar presupuesto',imp:38720,nota:'La oferta y el presupuesto propio están adjuntos. Falta tu aprobación para enviarlo a AENA.'},
 {id:'P-112',est:'limite',t:'Temperatura del agua caliente',zona:'emb',lugar:'Aseo de embarque',tec:'Iago Pena',prev:'23 dic',paso:'Decidir qué se hace',nota:'46,7 °C, por debajo del mínimo de 50 °C. Motivo anotado: «caldera en rearme».'},
 {id:'0241',est:'atrasado',dias:2,t:'Grifo que no cierra',zona:'emb',lugar:'Aseo de la puerta 4',tec:'Iago Pena',prev:'22 dic',paso:'Reasignar o esperar',nota:'Iago lo tiene hoy el primero de la lista.'},
 {id:'P-098',est:'atrasado',dias:5,t:'Limpieza de pozos',zona:'apa',lugar:'Aparcamiento',tec:'Sin asignar',prev:'19 dic',paso:'Asignar técnico',nota:'Nadie lo tiene asignado desde que se generó.'},
 {id:'0229',est:'material',t:'Fluxor de urinario',zona:'lleg',lugar:'Aseos de llegadas',tec:'Marta Souto',prev:'28 dic',paso:'Esperar entrega',nota:'Pedido el 15 de diciembre. Entrega prevista el día 28.'},
 {id:'P-118',est:'curso',t:'Temperatura del agua caliente',zona:'tec',lugar:'Bloque técnico',tec:'Iago Pena',prev:'Hoy',paso:'Ninguno',nota:'Empezado a las 09:05.'},
 {id:'P-119',est:'hoy',t:'Ruta de aseos',zona:'lleg',lugar:'Aseos de llegadas',tec:'Iago Pena',prev:'Hoy',paso:'Ninguno',nota:'Previsto a las 10:00.'},
 {id:'0243',est:'hoy',t:'Luminaria fundida',zona:'lleg',lugar:'Cinta 2 de equipajes',tec:'Iago Pena',prev:'Hoy',paso:'Ninguno',nota:'Previsto a las 11:30.'},
 {id:'P-121',est:'hoy',t:'Separador de grasas',zona:'apa',lugar:'Salida del aparcamiento',tec:'Iago Pena',prev:'Hoy',paso:'Ninguno',nota:'Previsto a las 12:30.'},
 {id:'P-117',est:'hecho',t:'Presión del grupo de agua',zona:'tec',lugar:'Sala de bombas',tec:'Iago Pena',prev:'Hoy',paso:'Ninguno',nota:'Completado a las 07:40 con una foto.'},
 {id:'0240',est:'hecho',t:'Puerta que no cierra',zona:'emb',lugar:'Puerta 2',tec:'Marta Souto',prev:'23 dic',paso:'Ninguno',nota:'Completado ayer a las 16:20 con dos fotos.'}
],IBZ:[
 {id:'V-058',est:'limite',t:'Altura de hierba: 24 cm',zona:'pis',lugar:'Franja de pista, tramo 3',tec:'Neus Marí',prev:'23 dic',paso:'Programar desbroce',nota:'El límite en pista es de 20 cm.'},
 {id:'V-061',est:'atrasado',dias:3,t:'Corte de vallado',zona:'val',lugar:'Vallado norte, tramo 6',tec:'Neus Marí',prev:'21 dic',paso:'Reasignar o esperar',nota:'Aplazado por lluvia.'},
 {id:'V-066',est:'curso',t:'Desbroce',zona:'cam',lugar:'Campo de vuelo, zona 12',tec:'Toni Ribas',prev:'Hoy',paso:'Ninguno',nota:'1.850 de 4.200 m² hechos.'},
 {id:'L-024',est:'hoy',t:'Parte de limpieza de plataforma',zona:'pla',lugar:'Plataforma, 39 puestos',tec:'Toni Ribas',prev:'Hoy',paso:'Ninguno',nota:'Sin empezar.'},
 {id:'V-064',est:'hecho',t:'Desbroce',zona:'cam',lugar:'Campo de vuelo, zona 9',tec:'Neus Marí',prev:'23 dic',paso:'Ninguno',nota:'3.100 m² con dos fotos.'}
]};
const PLANOS={VGO:{fijo:[['r',12,12,376,30,'Pista'],['r',12,54,376,38,'Plataforma']],z:{emb:['Embarque',12,104,122,50],lleg:['Llegadas',142,104,122,50],tec:['Bloque técnico',272,104,116,112],apa:['Aparcamiento',12,166,252,50]}},
 IBZ:{fijo:[],z:{val:['Vallado norte',12,10,376,28],cam:['Campo de vuelo',12,46,376,58],pis:['Pista',12,112,376,38],pla:['Plataforma',92,158,216,58]}}};
const CERT={mes:'Noviembre 2026',num:'11/2026',fijo:500000,pen:[{n:'Retraso en parte semanal',imp:12000}],
 mat:[{n:'Fluxor temporizado',c:4,p:3850,o:'0229'},{n:'Luminaria LED empotrada',c:6,p:2475,o:'0218'},{n:'Electroválvula de urinario',c:2,p:null,o:'0221'},{n:'Pila alcalina para grifo',c:24,p:115,o:'P-104'}],
 obra:[{n:'Sustitución de puerta cortafuegos',imp:86400,ok:1,o:'0207'},{n:'Sustitución de la persiana del almacén',imp:38720,ok:0,o:'0238'}],anterior:621890};
