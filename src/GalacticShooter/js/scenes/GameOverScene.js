import Phaser from 'phaser';
import ScrollingBackground from '../prefabs/ScrollingBackground';
import { scalePercX, scalePercY } from '../game';
import {
  bindCordovaSceneTaps,
  isCordovaTouchDevice,
  refreshCordovaInputAfterOverlay,
  scheduleCordovaInputRecovery,
} from '../cordovaInput';
import { showDeathInterstitialAd } from '../adMobInterstitial';

/**
 * @class GameOverScene
 * @description Define game over scene.
 * @extends Phaser.Scene
 */
export default class GameOverScene extends Phaser.Scene {
  /**
   * @constructor
   */
  constructor() {
    super({
      key: 'GameOverScene'
    });
  }

  /**
   * @description Method called before scene is created, preload all necessary assets for the game.
   * @function preload
   * @override `Phaser.Scene#preload`
   * @returns {void}
   */
  preload() {
    // Load bitmap fonts.
    this.load.bitmapFont('space_font',
      'assets/bitmapfonts/spacefont.png',
      'assets/bitmapfonts/spacefont.xml'
    );
  }

  /**
   * @description Method called once scene is created.
   * @function create
   * @override `Phaser.Scene#create`
   * @returns {void}
   */
  create() {
    if (this.scene.isActive('MobileControls')) {
      this.scene.stop('MobileControls');
    }

    const isMobileLayout =
      !this.game.device.os.desktop || navigator.maxTouchPoints > 0;

    this.sounds = {
      button_down: this.sound.add('button_down_audio'),
      button_over: this.sound.add('button_over_audio'),
    };

    this.backgrounds = [];
    for (let i = 0; i < 10; i++) {
      const keys = ['background1_image', 'background2_image'];
      const key = keys[Phaser.Math.Between(0, keys.length - 1)];
      this.backgrounds.push(new ScrollingBackground(this, key, i * 20));
    }

    this.title = this.add.dynamicBitmapText(
      this.game.config.width * 0.5,
      150,
      'space_font',
      'GAME OVER',
      58 * ((scalePercX + scalePercY) * 0.5)
    );
    this.title.setOrigin(0.5);
    this.title.setDepth(5);

    const finalScore =
      this.registry.get('finalScore') ??
      (parseInt(localStorage.score, 10) || 0);
    this.finalScore = finalScore;
    localStorage.score = String(finalScore);

    this.scoreLabel = this.add.dynamicBitmapText(
      this.game.config.width * 0.5,
      isMobileLayout ? 220 : 180,
      'space_font',
      'Score: ' + finalScore,
      32 * ((scalePercX + scalePercY) * 0.5)
    );
    this.scoreLabel.setOrigin(0.5);
    this.scoreLabel.setDepth(5);

    this.btn_restart = this.add.sprite(
      this.game.config.width * 0.5,
      this.game.config.height * 0.5,
      'button_restart_image'
    );

    if (isMobileLayout) {
      this.btn_restart.setScale(scalePercX, scalePercY);
    } else {
      this.title.setFontSize(40);
      this.title.setPosition(this.game.config.width / 2, 100);
      this.btn_restart.setScale(0.8);
    }

    this.btn_restart.setDepth(10);
    this._navigating = false;
    this._useCordovaTaps = isCordovaTouchDevice();

    if (this._useCordovaTaps) {
      this.input.enabled = false;
    } else {
      this.setupRestartPointerEvents();
    }

    this.shareButton = this.add.sprite(
      this.game.config.width * 0.35,
      this.game.config.height * 0.85,
      'gui',
      'blue_button07.png'
    );
    this.shareButtonIcon = this.add.sprite(
      this.game.config.width * 0.35,
      this.game.config.height * 0.85,
      'uiicons',
      'share2.png'
    );
    this.shareButton.setScale(scalePercX, scalePercY);
    this.shareButtonIcon.setScale(scalePercX, scalePercY);
    this.shareButton.setDepth(10);
    this.shareButtonIcon.setDepth(11);
    if (!this._useCordovaTaps) {
      this.shareButton.setInteractive();
      this.shareButton.on('pointerup', () => this.onShare(), this);
    }

    this.homeButton = this.add.sprite(
      this.game.config.width * 0.65,
      this.game.config.height * 0.85,
      'gui',
      'blue_button07.png'
    );
    this.homeButtonIcon = this.add.sprite(
      this.game.config.width * 0.65,
      this.game.config.height * 0.85,
      'uiicons',
      'home.png'
    );
    this.homeButton.setScale(scalePercX, scalePercY);
    this.homeButtonIcon.setScale(scalePercX, scalePercY);
    this.homeButton.setDepth(10);
    this.homeButtonIcon.setDepth(11);
    if (!this._useCordovaTaps) {
      this.homeButton.setInteractive();
      this.homeButton.on('pointerup', () => this.onHome(), this);
    }

    this.cameras.main.flash(600, 0, 0, 0, true, undefined, this);

    if (this._useCordovaTaps) {
      this.bindGameOverCordovaTaps();
    }

    this._adShown = false;
    this._adTimer = this.time.delayedCall(2500, () => {
      this._adTimer = null;
      if (this._navigating || this._adShown) {
        return;
      }
      if (!this.scene.isActive('GameOverScene')) {
        return;
      }
      this._adShown = true;
      showDeathInterstitialAd(() => {
        if (this._useCordovaTaps) {
          this.refreshCordovaTaps();
        }
      });
    });
  }

  bindGameOverCordovaTaps() {
    if (!this._useCordovaTaps) {
      return;
    }

    const gameW = this.game.config.width;
    const gameH = this.game.config.height;
    const footerY = gameH * 0.85;
    const footerHalfW = gameW * 0.48;
    const footerH = Math.max(100, gameH * 0.18);

    bindCordovaSceneTaps(this, [
      {
        sprite: this.btn_restart,
        pad: 12,
        callback: () => this.tapRestart(),
      },
      {
        region: {
          x: gameW * 0.35,
          y: footerY,
          width: footerHalfW,
          height: footerH,
        },
        pad: 4,
        callback: () => this.onShare(),
      },
      {
        region: {
          x: gameW * 0.65,
          y: footerY,
          width: footerHalfW,
          height: footerH,
        },
        pad: 4,
        callback: () => this.tapHome(),
      },
      {
        sprite: this.homeButton,
        pad: 28,
        callback: () => this.tapHome(),
      },
      {
        sprite: this.homeButtonIcon,
        pad: 28,
        callback: () => this.tapHome(),
      },
    ]);
  }

  refreshCordovaTaps() {
    this._navigating = false;
    this.bindGameOverCordovaTaps();
  }

  setupRestartPointerEvents() {
    this.btn_restart.setInteractive();
    this.btn_restart.on(
      'pointerover',
      function () {
        this.btn_restart.setTexture('button_restart_hover_image');
        this.sounds.button_over.play();
      },
      this
    );
    this.btn_restart.on('pointerout', function () {
      this.setTexture('button_restart_image');
    });
    this.btn_restart.on(
      'pointerdown',
      function () {
        this.btn_restart.setTexture('button_restart_down_image');
        this.sounds.button_down.play();
      },
      this
    );
    this.btn_restart.on('pointerup', () => this.onRestart(), this);
    this.btn_restart.on('pointerupoutside', () => {
      this.btn_restart.setTexture('button_restart_image');
    });
  }

  tapRestart() {
    this.btn_restart.setTexture('button_restart_down_image');
    this.onRestart();
  }

  tapHome() {
    this.homeButton.setTexture('gui', 'blue_button09.png');
    this.onHome();
  }

  cancelDeathAdTimer() {
    if (this._adTimer) {
      this._adTimer.remove(false);
      this._adTimer = null;
    }
  }

  onRestart() {
    if (this._navigating) {
      return;
    }
    this._navigating = true;
    this.cancelDeathAdTimer();
    this.playButtonDownSound();
    if (this.btn_restart) {
      this.btn_restart.setTexture('button_restart_image');
    }
    this.scene.stop('MobileControls');
    this.scene.stop('MainScene');
    this.scene.start('MainScene');
  }

  onHome() {
    if (this._navigating) {
      return;
    }
    this._navigating = true;
    this.cancelDeathAdTimer();
    this.playButtonDownSound();
    if (this.homeButton) {
      this.homeButton.setTexture('gui', 'blue_button09.png');
    }

    const scenes = this.scene;
    scenes.stop('ShopScene');
    scenes.stop('MobileControls');
    scenes.stop('MainScene');
    scenes.stop('GameOverScene');
    scenes.resume('MainMenuScene');
    scenes.start('MainMenuScene');
    scheduleCordovaInputRecovery(window.game);
  }

  onShare() {
    this.playButtonDownSound();
    if (!window.plugins || !window.plugins.socialsharing) {
      return;
    }
    const score = this.finalScore ?? parseInt(localStorage.score, 10) || 0;
    const gameUrl = 'https://doyban.com/games/galacticshooter';
    const options = {
      message:
        'I scored ' +
        score +
        ' in GalacticShooter! Play too: ' +
        gameUrl,
      subject: 'My score in GalacticShooter is ' + score + '!',
      files: ['assets/images/logo.webp'],
      url: gameUrl,
    };
    window.plugins.socialsharing.shareWithOptions(
      options,
      () => alert('Sharing result successful.'),
      () => alert('Sharing result unsuccessful.')
    );
  }

  playButtonDownSound() {
    try {
      if (this.sounds && this.sounds.button_down) {
        this.sounds.button_down.play();
      }
    } catch (soundError) {
      // iOS WebView may block audio during scene transitions.
    }
  }

  /**
   * @description Method invoked all the time during the game.
   * @function update
   * @override `Phaser.Scene#update`
   * @returns {void}
   */
  update() {
    // Iterate through background layers.
    for (let i = 0; i < this.backgrounds.length; i++) {
      this.backgrounds[i].update(); // Keep background updated to look like movable during the whole gameplay.
    }
  }
}
