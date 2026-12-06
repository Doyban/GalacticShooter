/**
 * @class MobileControlsScene
 * @description Define mobile controls scene.
 * @extends Phaser.Scene
 */
export class MobileControlsScene extends Phaser.Scene {
  /**
   * @constructor
   */
  constructor() {
    super({
      key: 'MobileControls',
    })

    // Set up default moves to false.
    this.is_left = false;
    this.is_right = false;
    this.is_up = false;
    this.is_down = false;

    this.cursor_keys = ['left', 'right', 'down', 'up']; // Define cursor keys.
  }

  /**
   * @description Assets are preloaded in MainMenuScene.
   * @function preload
   * @override `Phaser.Scene#preload`
   * @returns {void}
   */
  preload() {
    // Joystick plugin and atlas load on the main menu (runs before play).
  }

  /**
   * @description Method called once scene is created.
   * @function create
   * @override `Phaser.Scene#create`
   * @returns {void}
   */
  create() {
    const main_scene = this.scene.get('MainScene');
    if (!main_scene || !main_scene.player) {
      console.warn('MobileControls: MainScene not ready');
      return;
    }

    this.player = main_scene.player;
    this.button_fire = this.createFireButtton();

    const plugin = this.plugins.get('rexvirtualjoystickplugin');
    if (!plugin) {
      console.warn('MobileControls: joystick plugin missing');
      return;
    }

    try {
      this.joystick = plugin.add(this, {
          x: 50,
          y: this.game.config.height - 100,
          radius: 60,
          base: this.add.sprite(0, 0, 'joystick', 'base'),
          thumb: this.add.sprite(0, 0, 'joystick', 'stick'),
          dir: 2,
        })
        .on('update', this.dumpJoystickState, this);
    } catch (joystickError) {
      console.warn('MobileControls: joystick init failed', joystickError);
    }

    this.input.on('pointerup', () => {
      this.clearMovement();
    });
    this.input.on('pointerupoutside', () => {
      this.clearMovement();
    });
  }

  clearMovement() {
    this.is_left = false;
    this.is_right = false;
    this.is_up = false;
    this.is_down = false;
    if (this.joystick && typeof this.joystick.reset === 'function') {
      this.joystick.reset();
    }
  }

  /**
   * @description Method invoked on joystick moves.
   * @function dumpJoystickState
   * @returns {void}
   */
  dumpJoystickState() {
    if (!this.joystick) {
      return;
    }
    const cursorKeys = this.joystick.createCursorKeys();

    this.is_left = !!cursorKeys.left && cursorKeys.left.isDown;
    this.is_right = !!cursorKeys.right && cursorKeys.right.isDown;
    this.is_up = !!cursorKeys.up && cursorKeys.up.isDown;
    this.is_down = !!cursorKeys.down && cursorKeys.down.isDown;
  }

  /**
   * @function setDirectionFlag setting the current cursor key flag to true.
   * @param {String} cursorkey - direction which flag should be set up.
   * @returns {void}
   */
  setDirectionFlag(cursorkey = "") {
    this.cursor_keys.forEach(key => {
      if (key === cursorkey) {
        this[`is_${key}`] = true;
      } else {
        this[`is_${key}`] = false;
      }
    });
  }

  /**
   * @description Method invoked all the time during the game.
   * @function update
   * @override `Phaser.Scene#update`
   * @returns {void}
   */
  update() {
    if (
      !this.player ||
      this.player.getData('is_dead') ||
      this.player.getData('hit_flash') ||
      !this.player.body
    ) {
      return;
    }

    this.player.body.setVelocity(0, 0);

    if (this.is_left) {
      this.player.moveLeft();
    }
    if (this.is_right) {
      this.player.moveRight();
    }
    if (this.is_down) {
      this.player.moveDown();
    }
    if (this.is_up) {
      this.player.moveUp();
    }
  }

  /**
   * @description Handle firing functionality of the player on mobile.
   * @function createFireButtton
   * @returns {Object} button_fire - fire button object.
   */
  createFireButtton() {
    let button_fire = this.add.sprite(this.game.config.width - 50, this.game.config.height - 100, 'joystick', 'button1-up');

    button_fire.setScale(1.4);
    button_fire.setInteractive();
    button_fire.setOrigin(0.5);
    button_fire.name = "fire";
    button_fire.setDepth(20);

    button_fire.on('pointerdown', () => this.fireTheBullet(true));
    button_fire.on('pointerup', () => this.fireTheBullet(false));
    button_fire.on('pointerout', () => this.fireTheBullet(false));

    return button_fire;
  }

  /**
   * @description Trigger the bullet as of flag given.
   * @function fireTheBullet
   * @param {Boolean} [false] - flag to fire bullet (true) or not (false, a default one).
   * @returns {void}
   */
  fireTheBullet(flag = false) {
    if (!this.player || !this.button_fire) {
      return;
    }

    if (!flag) {
      this.button_fire.setFrame('button1-up');
      this.player.setData(
        'timerShootTick',
        this.player.getData('shooting_delay') - 1
      );
    } else {
      this.button_fire.setFrame('button1-down');
    }
    this.player.setData('is_shooting', flag);
  }
}
