// Pone el tema antes de pintar nada, para que de noche no dé un fogonazo blanco.
(function () {
  var t = null;
  try { t = localStorage.getItem('saidres-tema'); } catch (e) { /* sin memoria: automático */ }
  if (t !== 'claro' && t !== 'oscuro') t = matchMedia('(prefers-color-scheme:dark)').matches ? 'oscuro' : 'claro';
  document.documentElement.dataset.tema = t;
})();
