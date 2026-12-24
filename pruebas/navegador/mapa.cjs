const L = require('./base.cjs'),
  fs = require('fs');
const tile = fs.readFileSync(__dirname + '/loseta.jpg');
exports.ign = async (c) => {
  c.fotos = 0;
  await c.route('https://www.ign.es/**', (r) => {
    c.fotos++;
    return r.fulfill({
      body: tile,
      contentType: 'image/jpeg',
      headers: { 'access-control-allow-origin': '*' },
    });
  });
};
exports.nuevo = async (b, o = {}) => {
  const c = await L.ctx(b, {
    ...o,
    extra: {
      serviceWorkers: 'block',
      geolocation: { latitude: 38.8729, longitude: 1.3731 },
      ...(o.extra || {}),
    },
  });
  await exports.ign(c);
  return c;
};
