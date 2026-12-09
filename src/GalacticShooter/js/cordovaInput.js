import Phaser from 'phaser';

export function isCordovaTouchDevice() {
  return !!(
    window.cordova &&
    (navigator.maxTouchPoints > 0 ||
      /android|iphone|ipad|ipod/i.test(navigator.userAgent))
  );
}

export function hideCordovaSplash() {
  if (window.navigator && window.navigator.splashscreen) {
    try {
      window.navigator.splashscreen.hide();
    } catch (e) {
      // ignore
    }
  }
}

const cordovaTapTargets = [];

function clientToGame(scene, clientX, clientY) {
  if (!scene || !scene.game) {
    return null;
  }

  const game = scene.game;
  const canvas = game.canvas;

  if (canvas && canvas.getBoundingClientRect) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const gameW = game.config.width;
      const gameH = game.config.height;
      return {
        x: ((clientX - rect.left) / rect.width) * gameW,
        y: ((clientY - rect.top) / rect.height) * gameH,
      };
    }
  }

  if (game.scale) {
    if (typeof game.scale.updateBounds === 'function') {
      game.scale.updateBounds();
    }
    return {
      x: game.scale.transformX(clientX),
      y: game.scale.transformY(clientY),
    };
  }

  return null;
}

function spriteHitTest(sprite, point, pad = 0) {
  if (!sprite || !sprite.active) {
    return false;
  }

  if (sprite.visible === false && sprite.alpha === 0) {
    return false;
  }

  const ox = sprite.originX != null ? sprite.originX : 0.5;
  const oy = sprite.originY != null ? sprite.originY : 0.5;
  const left = sprite.x - sprite.displayWidth * ox - pad;
  const right = sprite.x + sprite.displayWidth * (1 - ox) + pad;
  const top = sprite.y - sprite.displayHeight * oy - pad;
  const bottom = sprite.y + sprite.displayHeight * (1 - oy) + pad;

  return (
    point.x >= left &&
    point.x <= right &&
    point.y >= top &&
    point.y <= bottom
  );
}

function regionHitTest(region, point, pad = 0) {
  if (!region) {
    return false;
  }
  const hw = region.width * 0.5 + pad;
  const hh = region.height * 0.5 + pad;
  return (
    point.x >= region.x - hw &&
    point.x <= region.x + hw &&
    point.y >= region.y - hh &&
    point.y <= region.y + hh
  );
}

function sceneCanReceiveCordovaTaps(scene) {
  return !!(
    scene &&
    scene.sys &&
    scene.sys.isActive() &&
    !scene.sys.isPaused()
  );
}

/** Topmost running scene (Phaser lists top-first in getScenes(true)). */
export function foregroundScene(game) {
  if (!game || !game.scene) {
    return null;
  }
  const scenes = game.scene.getScenes(true);
  for (let i = 0; i < scenes.length; i += 1) {
    const scene = scenes[i];
    if (sceneCanReceiveCordovaTaps(scene)) {
      return scene;
    }
  }
  return null;
}

function dispatchCordovaTap(scene, clientX, clientY) {
  const point = clientToGame(scene, clientX, clientY);
  if (!point) {
    return false;
  }

  if (!sceneCanReceiveCordovaTaps(scene)) {
    return false;
  }

  for (let i = cordovaTapTargets.length - 1; i >= 0; i -= 1) {
    const entry = cordovaTapTargets[i];
    if (entry.scene !== scene) {
      continue;
    }
    const pad = entry.pad || 0;
    let hit = false;
    if (entry.region) {
      hit = regionHitTest(entry.region, point, pad);
    } else if (entry.sprite) {
      hit = spriteHitTest(entry.sprite, point, pad);
    }
    if (hit) {
      entry.callback(point);
      return true;
    }
  }
  return false;
}

function ensureCordovaDocumentListeners() {
  if (ensureCordovaDocumentListeners.installed || !window.cordova) {
    return;
  }
  ensureCordovaDocumentListeners.installed = true;

  const handlePointer = (clientX, clientY, sceneHint) => {
    if (sceneHint) {
      return dispatchCordovaTap(sceneHint, clientX, clientY);
    }

    const game =
      (window.game && window.game.scene && window.game) ||
      (cordovaTapTargets[0] && cordovaTapTargets[0].scene && cordovaTapTargets[0].scene.game);

    const top = foregroundScene(game);
    if (top && dispatchCordovaTap(top, clientX, clientY)) {
      return true;
    }
    return false;
  };

  document.addEventListener(
    'click',
    (event) => {
      handlePointer(event.clientX, event.clientY);
    },
    true
  );

  document.addEventListener(
    'touchend',
    (event) => {
      const touch = event.changedTouches && event.changedTouches[0];
      if (!touch) {
        return;
      }
      if (handlePointer(touch.clientX, touch.clientY)) {
        event.preventDefault();
      }
    },
    { capture: true, passive: false }
  );
}

export function clearCordovaSceneTaps(scene) {
  if (!scene) {
    return;
  }
  for (let i = cordovaTapTargets.length - 1; i >= 0; i -= 1) {
    if (cordovaTapTargets[i].scene === scene) {
      cordovaTapTargets.splice(i, 1);
    }
  }
}

export function bindCordovaSceneTaps(scene, entries) {
  if (!window.cordova || !scene) {
    return;
  }

  ensureCordovaDocumentListeners();
  clearCordovaSceneTaps(scene);

  entries.forEach((entry) => {
    if (typeof entry.callback !== 'function') {
      return;
    }
    if (entry.region) {
      cordovaTapTargets.push({
        scene,
        region: entry.region,
        callback: entry.callback,
        pad: entry.pad || 0,
      });
      return;
    }
    if (!entry.sprite) {
      return;
    }
    cordovaTapTargets.push({
      scene,
      sprite: entry.sprite,
      callback: entry.callback,
      pad: entry.pad || 0,
    });
  });

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    for (let i = cordovaTapTargets.length - 1; i >= 0; i -= 1) {
      if (cordovaTapTargets[i].scene === scene) {
        cordovaTapTargets.splice(i, 1);
      }
    }
  });
}

export function refreshCordovaInputAfterOverlay(game) {
  const targetGame = game || window.game;
  if (!targetGame) {
    return;
  }

  hideCordovaSplash();

  if (targetGame.scale) {
    targetGame.scale.refresh();
    if (typeof targetGame.scale.updateBounds === 'function') {
      targetGame.scale.updateBounds();
    }
  }

  if (targetGame.loop && targetGame.loop.isPaused) {
    targetGame.loop.wake();
  }

  const top = foregroundScene(targetGame);
  if (!top) {
    return;
  }

  if (isCordovaTouchDevice() && top.input) {
    top.input.enabled = false;
  }
  if (typeof top.refreshCordovaTaps === 'function') {
    top.refreshCordovaTaps();
  }
}

export function scheduleCordovaInputRecovery(game, delays = [0, 120, 400, 900]) {
  const targetGame = game || window.game;
  delays.forEach((ms) => {
    setTimeout(() => refreshCordovaInputAfterOverlay(targetGame), ms);
  });
}

function installStoreOverlayRecovery(game) {
  if (installStoreOverlayRecovery.installed || !window.cordova) {
    return;
  }
  installStoreOverlayRecovery.installed = true;

  const recover = () => scheduleCordovaInputRecovery(game || window.game);

  document.addEventListener('resume', recover, false);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      recover();
    }
  });
}

function installAdOverlayRecovery(game) {
  if (installAdOverlayRecovery.installed || !window.cordova) {
    return;
  }
  installAdOverlayRecovery.installed = true;

  const recover = () => scheduleCordovaInputRecovery(game || window.game);

  document.addEventListener('admob.interstitial.dismiss', recover);
  document.addEventListener('admob.ad.dismiss', recover);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      recover();
    }
  });
  window.addEventListener('pageshow', recover);
}

export function wireCordovaInputFix(game) {
  if (!window.cordova || !game) {
    return;
  }

  installAdOverlayRecovery(game);
  installStoreOverlayRecovery(game);

  const syncScaleBounds = () => {
    if (!game.scale) {
      return;
    }
    game.scale.refresh();
    if (typeof game.scale.updateBounds === 'function') {
      game.scale.updateBounds();
    }
  };

  syncScaleBounds();
  hideCordovaSplash();
  setTimeout(hideCordovaSplash, 250);
  setTimeout(hideCordovaSplash, 1000);

  const canvas = game.canvas;
  if (canvas) {
    ['touchstart', 'touchend', 'mousedown', 'pointerdown'].forEach((eventName) => {
      canvas.addEventListener(eventName, syncScaleBounds, { passive: true, capture: true });
    });
  }

  window.addEventListener('orientationchange', syncScaleBounds);
  window.addEventListener('resize', syncScaleBounds);
  document.addEventListener('visibilitychange', syncScaleBounds);

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncScaleBounds);
    window.visualViewport.addEventListener('scroll', syncScaleBounds);
  }

  if (game.events) {
    game.events.on('focus', syncScaleBounds);
    game.events.on('blur', syncScaleBounds);
  }
}
