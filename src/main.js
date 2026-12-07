import { BlockWorldEngine } from './game/engine.js';
import { initHud } from './game/hud.js';
import { initPwa } from './game/pwa.js';

initPwa();

const container = document.getElementById('scene');

if (container) {
  let hud = null;
  const engine = new BlockWorldEngine(container, (state) => {
    if (hud) hud.render(state);
  });
  hud = initHud(engine);

  window.addEventListener('beforeunload', () => {
    engine.dispose();
  });
}
