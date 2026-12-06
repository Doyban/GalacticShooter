import Phaser from 'phaser';
import MainScene from './scenes/MainScene';
import MainMenuScene from './scenes/MainMenuScene';
import GameOverScene from './scenes/GameOverScene';
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import {
  MobileControlsScene
} from './scenes/MobileControlsScene';
import { ShopScene } from './scenes/ShopScene';
import {
  isCordovaTouchDevice,
  wireCordovaInputFix,
  hideCordovaSplash
} from './cordovaInput';

const DESIGN_WIDTH = 360;
const DESIGN_HEIGHT = 640;

export function updateScaleFactorsFromGame(game) {
  if (!game || !game.scale) {
    return;
  }
  const uniform = Math.min(
    game.scale.displaySize.width / DESIGN_WIDTH,
    game.scale.displaySize.height / DESIGN_HEIGHT
  );
  scalePercX = uniform;
  scalePercY = uniform;
}

export let scalePercX = 1;
export let scalePercY = 1;

/**
 * @class Game
 * @description Define core game settings.
 * @extends Phaser.Game
 */
export default class Game extends Phaser.Game {
  /**
   * @constructor
   */
  constructor() {
    const cordovaTouch = isCordovaTouchDevice();

    let config = {
      type: Phaser.AUTO,
      parent: 'content',
      width: DESIGN_WIDTH,
      height: DESIGN_HEIGHT,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.Center.CENTER_BOTH,
        width: DESIGN_WIDTH,
        height: DESIGN_HEIGHT,
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: {
            x: 0,
            y: 0
          },
          debug: false
        }
      },
      scene: [
        MainMenuScene,
        MainScene,
        GameOverScene,
        MobileControlsScene,
        ShopScene
      ],
      input: {
        activePointers: 6,
      },
      pixelArt: true,
      roundPixels: true
    };
    super(config);

    if (cordovaTouch) {
      wireCordovaInputFix(this);
    }

    if (!cordovaTouch && this.input && this.input.mouse) {
      this.input.mouse.disableGlobalCapture();
    }

    updateScaleFactorsFromGame(this);

    const refreshLayout = () => {
      updateScaleFactorsFromGame(this);
      this.scale.refresh();
    };

    this.scale.on('resize', refreshLayout);
    window.addEventListener('resize', refreshLayout);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', refreshLayout);
    }

    if (this.device.os.desktop && !cordovaTouch) {
      scalePercX = 1;
      scalePercY = 1;
    }

    const firebaseConfig = {
      apiKey: "AIzaSyCuQhXYyOTGi6vDYEf8aNiFC5Dkx00fsWg",
      authDomain: "galacticshooter-fc6d2.firebaseapp.com",
      projectId: "galacticshooter-fc6d2",
      storageBucket: "galacticshooter-fc6d2.appspot.com",
      messagingSenderId: "449991556888",
      appId: "1:449991556888:web:1110c56444408736c4a86d",
      measurementId: "G-0ECF5PFTHP"
    };

    try {
      const app = initializeApp(firebaseConfig);
      if (!cordovaTouch) {
        getAnalytics(app);
      }
    } catch (firebaseError) {
      console.warn('Firebase init skipped:', firebaseError);
    }
  }
}

let gameBootStarted = false;

function startGame() {
  if (gameBootStarted || window.game) {
    return;
  }
  if (window.innerWidth < 2 || window.innerHeight < 2) {
    requestAnimationFrame(startGame);
    return;
  }

  gameBootStarted = true;
  hideCordovaSplash();

  const parent = document.getElementById('content');
  if (parent) {
    parent.innerHTML = '';
  }

  try {
    window.game = new Game();
  } catch (bootError) {
    gameBootStarted = false;
    console.error('Game boot failed:', bootError);
    return;
  }

  requestAnimationFrame(() => {
    updateScaleFactorsFromGame(window.game);
    window.game.scale.refresh();
    if (typeof window.game.scale.updateBounds === 'function') {
      window.game.scale.updateBounds();
    }
  });
}

if (window.cordova) {
  document.addEventListener('deviceready', startGame, { once: true });
  setTimeout(() => {
    if (!window.game) {
      startGame();
    }
  }, 3000);
} else {
  startGame();
}
