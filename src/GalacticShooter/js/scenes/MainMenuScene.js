import Phaser from 'phaser';
import ScrollingBackground from '../prefabs/ScrollingBackground';
import { getAuth, signInWithRedirect, getRedirectResult, GoogleAuthProvider } from 'firebase/auth/cordova';
import { scalePercX, scalePercY } from '../game';
import {
  bindCordovaSceneTaps,
  isCordovaTouchDevice,
  scheduleCordovaInputRecovery,
} from '../cordovaInput';

/**
 * @class MainMenuScene
 * @description Define main menu scene.
 * @extends Phaser.Scene
 */
export default class MainMenuScene extends Phaser.Scene {
  /**
   * @constructor
   */
  constructor() {
    super({
      key: 'MainMenuScene'
    });
  }

  /**
   * @description Method called before scene is created, preload all necessary assets for the game.
   * @function preload
   * @override `Phaser.Scene#preload`
   * @returns {void}
   */
  preload() {
    const joystickReady = !!(
      this.plugins.get('rexvirtualjoystickplugin') ||
      (this.game &&
        this.game.plugins &&
        this.game.plugins.get('rexvirtualjoystickplugin'))
    );
    const assetsReady =
      this.textures.exists('button_play_image') &&
      this.textures.exists('gui') &&
      this.textures.exists('uiicons') &&
      this.textures.exists('joystick') &&
      this.cache.bitmapFont.exists('space_font') &&
      joystickReady;

    if (assetsReady) {
      return;
    }

    // Load sounds.
    this.load.audio('button_down_audio', [
      'assets/audio/button_down.ogg',
      'assets/audio/button_down.mp3'
    ]);
    this.load.audio('button_over_audio', [
      'assets/audio/button_over.ogg',
      'assets/audio/button_over.mp3'
    ]);

    // Load images.
    this.load.image('background1_image', 'assets/images/background1.png');
    this.load.image('background2_image', 'assets/images/background2.png');
    this.load.image('button_play_image', 'assets/images/button_play.png');
    this.load.image('button_play_down_image', 'assets/images/button_play_down.png');
    this.load.image('button_play_hover_image', 'assets/images/button_play_hover.png');
    this.load.image('button_restart_image', 'assets/images/button_restart.png');
    this.load.image('button_restart_down_image', 'assets/images/button_restart_down.png');
    this.load.image('button_restart_hover_image', 'assets/images/button_restart_hover.png');

    // Load XML sheets.
    this.load.atlasXML(
      'gui',
      'assets/spritesheets/blueSheet.png',
      'assets/json/blueSheet.xml'
    );
    this.load.atlasXML(
      'uiicons',
      'assets/spritesheets/sheet_black1x.png',
      'assets/json/sheet_black1x.xml'
    );

    // Load bitmaps.
    this.load.bitmapFont('space_font',
      'assets/bitmapfonts/spacefont.png',
      'assets/bitmapfonts/spacefont.xml'
    );

    if (!joystickReady) {
      this.load.plugin(
        'rexvirtualjoystickplugin',
        'plugins/rexvirtualjoystickplugin.min.js'
      );
      this.load.atlas(
        'joystick',
        'assets/images/generic-joystick.png',
        'assets/json/generic-joystick.json'
      );
    }
  }

  /**
   * @description Method called once scene is created.
   * @function create
   * @override `Phaser.Scene#create`
   * @returns {void}
   */
  create() {
    const isMobileLayout =
      !this.game.device.os.desktop || navigator.maxTouchPoints > 0;

    // Add empty array for buttons creating the MainMenuScene.
    this.menuButtons = [];

    // Add sounds effects for buttons.
    this.sounds = {
      button_down: this.sound.add('button_down_audio'),
      button_over: this.sound.add('button_over_audio')
    };

    // Add title.
    this.title = this.add.dynamicBitmapText(this.game.config.width * 0.5, 150, 'space_font', 'MENU', 58 * ((scalePercX + scalePercY) * 0.5)); // Set title text properties.
    this.title.setOrigin(0.5); // Center title.

    // Add scrolling background to the menu.
    this.backgrounds = [];
    for (let i = 0; i < 10; i++) {
      let keys = ['background1_image', 'background2_image'];
      let key = keys[Phaser.Math.Between(0, keys.length - 1)];
      let bg = new ScrollingBackground(this, key, i * 20);
      this.backgrounds.push(bg);
    }

    // Add play button image.
    this.button_play = this.add.sprite(
      this.game.config.width * 0.5,
      this.game.config.height * 0.5,
      'button_play_image'
    );

    // Scale retstart play and title accordingly to the desired platform.
    if (isMobileLayout) {
      this.button_play.setScale(scalePercX, scalePercY);
    } else {
      this.title.setFontSize(40);
      this.title.setPosition(this.game.config.width / 2, 100);
      this.title.setOrigin(0.5);
      this.button_play.setScale(0.8);
    }

    this._useCordovaTaps = isCordovaTouchDevice();
    this._startingGame = false;

    this.button_play.setDepth(20);

    if (this._useCordovaTaps) {
      this.input.enabled = false;
      this.button_play.disableInteractive();
    } else {
      this.button_play.setInteractive();
      this.button_play.on('pointerover', function () {
        this.button_play.setTexture('button_play_hover_image');
        this.sounds.button_over.play();
      }, this);
      this.button_play.on('pointerout', function () {
        this.setTexture('button_play_image');
      });
      this.button_play.on('pointerdown', function () {
        this.button_play.setTexture('button_play_down_image');
        this.sounds.button_down.play();
      }, this);
      this.button_play.on('pointerup', function () {
        this.button_play.setTexture('button_play_image');
        this.startMainGame();
      }, this);
    }

    this._onMenuResume = () => this.ensureMenuForegroundInput();
    this.events.on('resume', this._onMenuResume, this);
    this.events.on('wake', this._onMenuResume, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('resume', this._onMenuResume, this);
      this.events.off('wake', this._onMenuResume, this);
      this._startingGame = false;
    });

    this.scene.stop('MobileControls');

    // Hide the close button on iOS (incl. iPad iOS 13+, see "maxTouchPoints" part) in main menu.
    if (!/(iPad|iPhone|iPod)/g.test(navigator.userAgent) && !navigator.maxTouchPoints) {
      // Add close button image.
      this.closeButton = this.add.sprite(
        this.game.config.width * 0.875,
        this.game.config.height * 0.065,
        'gui',
        'blue_button07.png'
      );
      this.closeButtonIcon = this.add.sprite(
        this.game.config.width * 0.875,
        this.game.config.height * 0.065,
        'uiicons',
        'cross.png'
      );
    }

    // Add invite friends button image.
    this.inviteFriendsButton = this.add.sprite(
      this.game.config.width * 0.84,
      this.game.config.height * 0.9,
      'gui',
      'blue_button07.png'
    );
    this.inviteFriendsButtonIcon = this.add.sprite(
      this.game.config.width * 0.84,
      this.game.config.height * 0.9,
      'uiicons',
      'multiplayer.png'
    );

    // Add login button image.
    this.loginButton = this.add.sprite(
      this.game.config.width * 0.61,
      this.game.config.height * 0.9,
      'gui',
      'blue_button07.png'
    );
    this.loginButtonIcon = this.add.sprite(
      this.game.config.width * 0.61,
      this.game.config.height * 0.9,
      'uiicons',
      "singleplayer.png"
    );

    // Add share button image.
    this.shareButton = this.add.sprite(
      this.game.config.width * 0.38,
      this.game.config.height * 0.9,
      'gui',
      'blue_button07.png'
    );
    this.shareButtonIcon = this.add.sprite(
      this.game.config.width * 0.38,
      this.game.config.height * 0.9,
      'uiicons',
      'share2.png'
    );

    // Add shop button image.
    this.shopButton = this.add.sprite(
      this.game.config.width * 0.15,
      this.game.config.height * 0.9,
      'gui',
      'blue_button07.png'
    );
    this.shopButtonIcon = this.add.sprite(
      this.game.config.width * 0.15,
      this.game.config.height * 0.9,
      'uiicons',
      "cart.png"
    );

    this.menuButtons.push(
      this.inviteFriendsButton,
      this.inviteFriendsButtonIcon,
      this.loginButton,
      this.loginButtonIcon,
      this.shareButton,
      this.shareButtonIcon,
      this.shopButton,
      this.shopButtonIcon
    );
    if (this.closeButton) {
      this.menuButtons.push(this.closeButton, this.closeButtonIcon);
    }
    this.menuButtons.forEach(button => {
      if (button) {
        button.setScale(scalePercX, scalePercY);
      }
    });

    const iconSprites = [
      this.inviteFriendsButtonIcon,
      this.loginButtonIcon,
      this.shareButtonIcon,
      this.shopButtonIcon,
      this.closeButtonIcon,
    ];
    iconSprites.forEach((icon) => {
      if (icon) {
        icon.setDepth(2);
      }
    });

    if (this.closeButton) {
      this.addPointerEvents(this.closeButton, "gui", "blue_button07.png", "blue_button08.png", "blue_button09.png", "blue_button10.png", this.onCloseButtonDown.bind(this));
    }
    this.addPointerEvents(this.inviteFriendsButton, "gui", "blue_button07.png", "blue_button08.png", "blue_button09.png", "blue_button10.png", this.onInviteFriendsButtonDown.bind(this));
    this.addPointerEvents(this.loginButton, "gui", "blue_button07.png", "blue_button08.png", "blue_button09.png", "blue_button10.png", this.onLoginButtonDown.bind(this));
    this.addPointerEvents(this.shareButton, "gui", "blue_button07.png", "blue_button08.png", "blue_button09.png", "blue_button10.png", this.onShareButtonDown.bind(this));
    this.addPointerEvents(this.shopButton, "gui", "blue_button07.png", "blue_button08.png", "blue_button09.png", "blue_button10.png", this.onShopButtonDown.bind(this));

    this._setMenuUiVisible(true);

    if (this._useCordovaTaps) {
      this.bindMenuCordovaTaps();
    }

    this.ensureMenuForegroundInput();
  }

  bindMenuCordovaTaps() {
    if (!this._useCordovaTaps) {
      return;
    }

    const gameW = this.game.config.width;
    const gameH = this.game.config.height;

    bindCordovaSceneTaps(this, [
      {
        sprite: this.inviteFriendsButton,
        pad: 16,
        callback: this.onInviteFriendsButtonDown.bind(this),
      },
      {
        sprite: this.loginButton,
        pad: 16,
        callback: this.onLoginButtonDown.bind(this),
      },
      {
        sprite: this.shareButton,
        pad: 16,
        callback: this.onShareButtonDown.bind(this),
      },
      {
        sprite: this.shopButton,
        pad: 16,
        callback: this.onShopButtonDown.bind(this),
      },
      {
        region: {
          x: gameW * 0.5,
          y: gameH * 0.5,
          width: gameW * 0.55,
          height: Math.max(110, gameH * 0.22),
        },
        pad: 8,
        callback: () => this.tapPlay(),
      },
      {
        sprite: this.button_play,
        pad: 20,
        callback: () => this.tapPlay(),
      },
    ]);
  }

  refreshCordovaTaps() {
    this._startingGame = false;
    this.bindMenuCordovaTaps();
  }

  ensureMenuForegroundInput() {
    const sm = this.scene;
    if (
      sm.isActive('ShopScene') ||
      sm.isActive('MainScene') ||
      sm.isActive('GameOverScene')
    ) {
      return;
    }
    this._startingGame = false;
    this._setMenuUiVisible(true);
    if (this._useCordovaTaps) {
      this.refreshCordovaTaps();
    }
  }

  tapPlay() {
    this.startMainGame();
  }

  /**
   * @description Method called to add button events to the game object.
   * @function addPointerEvents
   * @returns {void}
   */
  addPointerEvents(obj, texture, overframe, outframe, downframe, upframe, callback) {
    if (!obj || this._useCordovaTaps) {
      return;
    }
    obj.setDepth(1);
    obj.setInteractive();

    obj.on('pointerover', function () {
      obj.setTexture(texture, overframe);
      this.sounds.button_over.play();
    }, this);
    obj.on('pointerout', function () {
      obj.setTexture(texture, outframe);
    });
    obj.on('pointerdown', function () {
      obj.setTexture(texture, downframe);
      this.sounds.button_down.play();
    }, this);
    obj.on('pointerup', function () {
      callback();
      obj.setTexture(texture, upframe);
    }, this);
  }

  /**
   * @description Method called on Close button down.
   * @function onCloseButtonDown
   * @returns {void}
   */
  onCloseButtonDown() {
    navigator.app.exitApp(); // Close the game.
  }

  /**
   * @description Method called on friends button down.
   * @function onInviteFriendsButtonDown
   * @returns {void}
   */
  onInviteFriendsButtonDown() {
    // Setting up configuration for the event.
    const options = {
      method: 'apprequests',
      message: 'Play GalacticShooter with me!'
    };

    // Event handlers.
    const onSuccess = () => {
      alert("Inviting friends successful.");
    };
    const onError = () => {
      alert("Inviting friends unsuccessful.");
    };

    facebookConnectPlugin.showDialog(options, onSuccess, onError); // Cordova plugin execution.
  }

  /**
   * @description Method called on login button down.
   * @function onLoginButtonDown
   * @returns {void}
   */
  onLoginButtonDown() {
    this.loginUsingFirebase();
  }

  /**
   * @description Login the user using Firebase Google authentication.
   * @function loginUsingFirebase
   * @returns {void}
   */
  loginUsingFirebase() {
    const auth = getAuth(); // Create an instance of the authentication object.

    // Sign in by redirecting to the sign-in page.
    signInWithRedirect(auth, new GoogleAuthProvider())
      .then(() => {
        alert('Authentication successful.')
        return getRedirectResult(auth);
      }).catch(() => {
        alert('Authentication unsuccessful.')
      });
  }

  /**
   * @description Method called on share button down.
   * @function onShareButtonDown
   * @returns {void}
   */
  onShareButtonDown() {
    // Setting up configuration for the event.
    const options = {
      message: 'Play GalacticShooter!', // not supported on some apps (Facebook, Instagram)
      subject: 'Cool game to be played :-)', // fi. for email
      files: ['assets/images/logo.webp'], // an array of filenames either locally or remotely
      url: 'https://doyban.com/games/galacticshooter',
    };

    // Event handlers.
    const onSuccess = () => {
      alert("Sharing successful.");
    };
    const onError = () => {
      alert("Sharing unsuccessful.");
    };

    window.plugins.socialsharing.shareWithOptions(options, onSuccess, onError); // Cordova plugin execution.
  }

  /**
   * @description Method called on shop button down.
   * @function onShopButtonDown
   * @returns {void}
   */
  /**
   * @description Hide or show main menu visuals (shop overlays the menu).
   */
  _setMenuUiVisible(visible = true) {
    this.children.each((child) => {
      child.visible = visible;
    });
  }

  /**
   * @description Leave menu and start gameplay; tear down shop if it was open.
   */
  startMainGame() {
    if (this._startingGame) {
      return;
    }
    this._startingGame = true;

    try {
      if (this.sounds && this.sounds.button_down) {
        this.sounds.button_down.play();
      }
    } catch (soundError) {
      // iOS WebView may block audio during scene transitions.
    }

    if (this.button_play) {
      this.button_play.setTexture('button_play_image');
    }
    this._setMenuUiVisible(false);

    const scenes = this.scene;
    const beginPlay = () => {
      scenes.stop('ShopScene');
      scenes.stop('MobileControls');
      scenes.stop('GameOverScene');
      scenes.stop('MainScene');
      scenes.pause('MainMenuScene');
      scenes.start('MainScene');
    };

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(beginPlay);
    } else {
      beginPlay();
    }
  }

  onShopButtonDown() {
    this._setMenuUiVisible(false);
    this.scene.pause();

    if (this.scene.isSleeping('ShopScene')) {
      this.scene.wake('ShopScene');
      this.scene.bringToTop('ShopScene');
      scheduleCordovaInputRecovery(this.game);
      return;
    }

    if (!this.scene.isActive('ShopScene')) {
      this.scene.launch('ShopScene');
    }
    this.scene.bringToTop('ShopScene');
    scheduleCordovaInputRecovery(this.game);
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
