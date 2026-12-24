// Une todo en prototipo/index.html: un solo archivo que se abre sin conexión.
import {readFileSync as r,writeFileSync as w} from 'node:fs';
const b=f=>r(new URL(f,import.meta.url)).toString('base64'),t=f=>r(new URL(f,import.meta.url),'utf8');
const css=[['Gabarito','400 900','gabarito'],['Onest','100 900','onest']].map(([n,p,f])=>`@font-face{font-family:"${n}";font-weight:${p};font-display:swap;src:url(data:font/woff2;base64,${b('fuentes/'+f+'.woff2')}) format("woff2")}`).join('')+t('src/estilo.css');
const js=t('src/datos.js')+t('src/dibujos.js')+t('src/app.js').replace('__LOGO__','data:image/jpeg;base64,'+b('src/logo.jpg'));
w(new URL('index.html',import.meta.url),`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Prototipo de Saidres de Trasdeza</title><style>${css}</style></head><body><header id="mando"></header><div id="esc"></div><script>${js}</script></body></html>`);
