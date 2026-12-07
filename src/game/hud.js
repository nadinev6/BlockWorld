import { sfx } from './audio.js';

const STAR_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;

export function initHud(engine) {
  const starCaseEl = document.getElementById('star-case');
  const btnMute = document.getElementById('btn-mute');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnTheme = document.getElementById('btn-theme');
  const iconSun = document.getElementById('icon-sun');
  const iconSnow = document.getElementById('icon-snow');
  const btnReset = document.getElementById('btn-reset');
  const crosshairEl = document.getElementById('crosshair');

  const joystickZone = document.getElementById('joystick-zone');
  const joystickRing = document.getElementById('joystick-ring');
  const joystickPuck = document.getElementById('joystick-puck');

  const rightControls = document.getElementById('right-controls');
  const btnZoomSky = document.getElementById('btn-zoom-sky');
  const btnZoomClose = document.getElementById('btn-zoom-close');
  const zoomTrack = document.getElementById('zoom-track');
  const zoomFill = document.getElementById('zoom-fill');
  const zoomThumb = document.getElementById('zoom-thumb');
  const btnJump = document.getElementById('btn-jump');

  const dockWrapper = document.getElementById('dock-wrapper');
  const btnDockToggle = document.getElementById('btn-dock-toggle');
  const btnGravity = document.getElementById('btn-gravity');
  const btnIslands = document.getElementById('btn-islands');
  const popoutGravity = document.getElementById('popout-gravity');
  const popoutIslands = document.getElementById('popout-islands');
  const gravitySlider = document.getElementById('gravity-slider');
  const gravityPresetBtns = Array.from(popoutGravity.querySelectorAll('[data-gravity]'));
  const islandBtns = Array.from(popoutIslands.querySelectorAll('[data-platform]'));

  const swatchTray = document.getElementById('swatch-tray');
  const btnBuild = document.getElementById('btn-build');
  const btnErase = document.getElementById('btn-erase');
  const dragGhost = document.getElementById('drag-ghost');
  const dragGhostImg = document.getElementById('drag-ghost-img');
  const webglFallback = document.getElementById('webgl-fallback');

  let openPopout = null; // 'gravity' | 'islands' | null
  let dockCollapsed = false;
  let lastTheme = null;
  let lastTotalStars = -1;
  let lastStarsCollected = -1;
  let latestState = engine.state;

  // Wire magnetic drop targets in the 3D engine
  engine.setBinElement(btnErase);
  engine.setStarCaseElement(starCaseEl);

  const showGhost = (dataUrl, x, y) => {
    dragGhostImg.src = dataUrl;
    dragGhost.style.transform = `translate3d(${Math.round(x - 26)}px, ${Math.round(y - 26)}px, 0)`;
    dragGhost.classList.add('is-visible');
  };

  const moveGhost = (x, y) => {
    dragGhost.style.transform = `translate3d(${Math.round(x - 26)}px, ${Math.round(y - 26)}px, 0)`;
  };

  const hideGhost = () => {
    dragGhost.classList.remove('is-visible');
  };

  const setPopout = (which) => {
    openPopout = openPopout === which ? null : which;
    popoutGravity.classList.toggle('is-open', openPopout === 'gravity');
    popoutIslands.classList.toggle('is-open', openPopout === 'islands');
    btnGravity.classList.toggle('is-active-violet', openPopout === 'gravity');
    btnIslands.classList.toggle('is-active-sky', openPopout === 'islands');
  };

  const setDockCollapsed = (next) => {
    dockCollapsed = next;
    dockWrapper.classList.toggle('is-collapsed', dockCollapsed);
    joystickZone.classList.toggle('is-dock-collapsed', dockCollapsed);
    rightControls.classList.toggle('is-dock-collapsed', dockCollapsed);
    if (dockCollapsed) {
      setPopout(null);
    }
  };

  // ---------- Star Case Rendering & Drag-Out ----------
  const renderStarSlots = (collected, total) => {
    if (total !== lastTotalStars) {
      starCaseEl.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const slot = document.createElement('span');
        slot.className = 'star-slot is-empty';
        slot.innerHTML = STAR_SVG;
        starCaseEl.appendChild(slot);
      }
      lastTotalStars = total;
    }
    if (collected !== lastStarsCollected) {
      const slots = starCaseEl.children;
      for (let i = 0; i < slots.length; i++) {
        const filled = i < collected;
        slots[i].classList.toggle('is-filled', filled);
        slots[i].classList.toggle('is-empty', !filled);
      }
      lastStarsCollected = collected;
    }
  };

  const starSwatchUrl = () => {
    const sw = engine.getSwatches().find((s) => s.kind === 'star');
    return sw ? sw.dataUrl : '';
  };

  let starCaseDrag = null;
  starCaseEl.addEventListener('pointerdown', (e) => {
    if (latestState.starsCollected <= 0) return;
    e.stopPropagation();
    sfx.unlock();
    starCaseEl.setPointerCapture?.(e.pointerId);
    starCaseDrag = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: false,
    };
  });

  starCaseEl.addEventListener('pointermove', (e) => {
    if (!starCaseDrag || starCaseDrag.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - starCaseDrag.startX, e.clientY - starCaseDrag.startY);
    if (!starCaseDrag.active && dist >= 8) {
      starCaseDrag.active = true;
      showGhost(starSwatchUrl(), e.clientX, e.clientY);
    }
    if (starCaseDrag.active) {
      moveGhost(e.clientX, e.clientY);
      engine.updateTrayDragPreview('star', e.clientX, e.clientY);
    }
  });

  const endStarCaseDrag = (e, cancelled) => {
    if (!starCaseDrag || starCaseDrag.pointerId !== e.pointerId) return;
    const wasActive = starCaseDrag.active;
    starCaseDrag = null;
    hideGhost();
    if (wasActive) {
      const droppedBack = engine.isOverStarCase(e.clientX, e.clientY);
      engine.finishStarCaseDragDrop(e.clientX, e.clientY, cancelled || droppedBack);
    }
  };
  starCaseEl.addEventListener('pointerup', (e) => endStarCaseDrag(e, false));
  starCaseEl.addEventListener('pointercancel', (e) => endStarCaseDrag(e, true));

  // ---------- Analog Thumb Joystick ----------
  let joyPointerId = null;
  const maxJoyRadius = 36;

  const updateJoystickFromEvent = (clientX, clientY) => {
    const rect = joystickRing.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) {
      const scale = maxJoyRadius / dist;
      dx *= scale;
      dy *= scale;
    }
    joystickPuck.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

    const norm = Math.min(1, dist / maxJoyRadius);
    if (norm < 0.08) {
      engine.setVirtualMove(0, 0);
    } else {
      const nx = dx / maxJoyRadius;
      const ny = dy / maxJoyRadius;
      // Push up (-ny) => walk forward (+z)
      engine.setVirtualMove(nx, -ny);
    }
  };

  joystickRing.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.unlock();
    joyPointerId = e.pointerId;
    joystickRing.setPointerCapture?.(e.pointerId);
    joystickRing.classList.add('is-dragging');
    updateJoystickFromEvent(e.clientX, e.clientY);
  });

  joystickRing.addEventListener('pointermove', (e) => {
    if (joyPointerId !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromEvent(e.clientX, e.clientY);
  });

  const resetJoystick = (e) => {
    if (joyPointerId !== e.pointerId) return;
    joyPointerId = null;
    joystickRing.classList.remove('is-dragging');
    joystickPuck.style.transform = 'translate3d(0, 0, 0)';
    engine.setVirtualMove(0, 0);
  };
  joystickRing.addEventListener('pointerup', resetJoystick);
  joystickRing.addEventListener('pointercancel', resetJoystick);

  // ---------- Vertical Frosted Zoom Bar ----------
  let zoomPointerId = null;
  const updateZoomFromClientY = (clientY) => {
    const rect = zoomTrack.getBoundingClientRect();
    const pct = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    engine.setViewBlend(pct);
    syncZoomUi(pct);
  };

  const syncZoomUi = (blend) => {
    const clamped = Math.max(0, Math.min(1, blend));
    const pctStr = `${(clamped * 100).toFixed(1)}%`;
    zoomFill.style.height = pctStr;
    zoomThumb.style.bottom = pctStr;
    zoomTrack.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
  };

  zoomTrack.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.unlock();
    zoomPointerId = e.pointerId;
    zoomTrack.setPointerCapture?.(e.pointerId);
    updateZoomFromClientY(e.clientY);
  });
  zoomTrack.addEventListener('pointermove', (e) => {
    if (zoomPointerId !== e.pointerId) return;
    e.preventDefault();
    updateZoomFromClientY(e.clientY);
  });
  const endZoomDrag = (e) => {
    if (zoomPointerId === e.pointerId) zoomPointerId = null;
  };
  zoomTrack.addEventListener('pointerup', endZoomDrag);
  zoomTrack.addEventListener('pointercancel', endZoomDrag);

  btnZoomSky.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    engine.setViewBlend(1);
    syncZoomUi(1);
  });
  btnZoomClose.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    engine.setViewBlend(0.14);
    syncZoomUi(0.14);
  });

  // ---------- Jump Button ----------
  btnJump.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.unlock();
    engine.jump();
  });

  // ---------- Top-Right Utility Buttons ----------
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    engine.toggleMuted();
  });

  btnTheme.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    engine.setTheme(latestState.theme === 'summer' ? 'winter' : 'summer');
  });

  btnReset.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    engine.resetWorld();
  });

  // ---------- Dock Controls & Popouts ----------
  btnDockToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    setDockCollapsed(!dockCollapsed);
  });

  btnGravity.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    setPopout('gravity');
  });

  btnIslands.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    setPopout('islands');
  });

  gravityPresetBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.unlock();
      const val = parseFloat(btn.dataset.gravity || '1.0');
      engine.setGravity(val);
      sfx.playChime();
    });
  });

  gravitySlider.addEventListener('input', (e) => {
    e.stopPropagation();
    const val = parseFloat(gravitySlider.value);
    engine.setGravity(val);
  });

  islandBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.unlock();
      const id = btn.dataset.platform;
      if (id) {
        engine.teleportToPlatform(id);
        setPopout(null);
      }
    });
  });

  btnBuild.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    setPopout(null);
    engine.setToolMode(latestState.toolMode === 'build' ? 'explore' : 'build');
  });

  btnErase.addEventListener('click', (e) => {
    e.stopPropagation();
    sfx.unlock();
    setPopout(null);
    engine.setToolMode(latestState.toolMode === 'erase' ? 'explore' : 'erase');
  });

  // ---------- Pixel Block Swatches (Scroll Horizontally or Drag Upward to Place!) ----------
  const swatchButtons = new Map();
  let swatchDrag = null;

  const buildSwatches = () => {
    swatchTray.innerHTML = '';
    swatchButtons.clear();

    for (const sw of engine.getSwatches()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.setAttribute('aria-label', sw.label);
      btn.dataset.kind = sw.kind;

      const img = document.createElement('img');
      img.src = sw.dataUrl;
      img.alt = '';
      img.draggable = false;
      btn.appendChild(img);

      btn.addEventListener('pointerdown', (e) => {
        sfx.unlock();
        swatchDrag = {
          pointerId: e.pointerId,
          kind: sw.kind,
          btn,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
          scrolling: false,
        };
      });

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        engine.setSelectedBlock(sw.kind);
      });

      swatchTray.appendChild(btn);
      swatchButtons.set(sw.kind, { btn, img });
    }
  };

  window.addEventListener('pointermove', (e) => {
    if (!swatchDrag || swatchDrag.pointerId !== e.pointerId || swatchDrag.scrolling) return;
    const dx = e.clientX - swatchDrag.startX;
    const dy = swatchDrag.startY - e.clientY; // positive when dragging upward
    const dist = Math.hypot(dx, dy);

    if (!swatchDrag.dragging) {
      if (dist > 14 && dy > Math.abs(dx) * 0.8) {
        swatchDrag.dragging = true;
        engine.setSelectedBlock(swatchDrag.kind);
        const sw = engine.getSwatches().find((s) => s.kind === swatchDrag.kind);
        showGhost(sw ? sw.dataUrl : '', e.clientX, e.clientY);
      } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
        // User is horizontally scrolling the swatch tray on iPad
        swatchDrag.scrolling = true;
        return;
      }
    }

    if (swatchDrag.dragging) {
      e.preventDefault();
      moveGhost(e.clientX, e.clientY);
      engine.updateTrayDragPreview(swatchDrag.kind, e.clientX, e.clientY);
    }
  });

  const endSwatchDrag = (e, cancelled) => {
    if (!swatchDrag || swatchDrag.pointerId !== e.pointerId) return;
    const active = swatchDrag;
    swatchDrag = null;
    if (active.dragging) {
      hideGhost();
      const trayRect = swatchTray.getBoundingClientRect();
      const droppedBackInTray =
        e.clientX >= trayRect.left &&
        e.clientX <= trayRect.right &&
        e.clientY >= trayRect.top &&
        e.clientY <= trayRect.bottom;
      engine.finishTrayDragDrop(active.kind, e.clientX, e.clientY, cancelled || droppedBackInTray);
    }
  };
  window.addEventListener('pointerup', (e) => endSwatchDrag(e, false));
  window.addEventListener('pointercancel', (e) => endSwatchDrag(e, true));

  // Keyboard shortcuts for HUD
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyH') {
      setDockCollapsed(!dockCollapsed);
    } else if (e.code === 'Escape') {
      if (openPopout) {
        setPopout(null);
      } else if (latestState.toolMode !== 'explore') {
        engine.setToolMode('explore');
      }
    }
  });

  buildSwatches();

  // ---------- Render State Sync ----------
  const render = (state) => {
    latestState = state;

    webglFallback.classList.toggle('is-visible', Boolean(state.webglError));

    renderStarSlots(state.starsCollected, state.totalStars);
    starCaseEl.classList.toggle('is-hot', Boolean(state.starCaseHot));

    iconSoundOn.style.display = state.muted ? 'none' : 'block';
    iconSoundOff.style.display = state.muted ? 'block' : 'none';
    btnMute.classList.toggle('is-active-rose', Boolean(state.muted));

    const isWinter = state.theme === 'winter';
    iconSun.style.display = isWinter ? 'none' : 'block';
    iconSnow.style.display = isWinter ? 'block' : 'none';
    btnTheme.classList.toggle('is-active-sky', isWinter);

    if (lastTheme !== state.theme) {
      lastTheme = state.theme;
      for (const sw of engine.getSwatches()) {
        const entry = swatchButtons.get(sw.kind);
        if (entry) entry.img.src = sw.dataUrl;
      }
    }

    if (zoomPointerId === null) {
      syncZoomUi(state.viewBlend);
    }

    const showCrosshair = state.toolMode !== 'explore' && state.viewBlend < 0.35;
    crosshairEl.classList.toggle('is-visible', showCrosshair);
    crosshairEl.classList.toggle('is-erase', state.toolMode === 'erase');

    btnBuild.classList.toggle('is-active-emerald', state.toolMode === 'build');
    btnErase.classList.toggle('is-active-rose', state.toolMode === 'erase' && !state.binHot);
    btnErase.classList.toggle('is-bin-hot', Boolean(state.binHot));

    for (const [kind, entry] of swatchButtons.entries()) {
      entry.btn.classList.toggle('is-selected', kind === state.selectedBlock);
    }

    gravitySlider.value = String(state.gravity);
    gravityPresetBtns.forEach((btn) => {
      const val = parseFloat(btn.dataset.gravity || '1.0');
      btn.classList.toggle('is-active-violet', Math.abs(state.gravity - val) < 0.08);
    });

    islandBtns.forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.platform === state.currentPlatform);
    });
  };

  render(engine.state);
  return { render };
}
