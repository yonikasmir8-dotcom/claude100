// The renderer starts asynchronously; the game loads after it. WebGL 2 is used on purpose: it is the tested path and every phone has it.
Look.init(document.getElementById('view'), { forceWebGL: true }).then(async r => {
  window.RENDER = r;
  for (const f of ['dome', 'main']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = f + '.js'; s.onload = ok; s.onerror = no; document.body.append(s); });
});
