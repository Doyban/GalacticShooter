import Entity from '../prefabs/Entity';
import GUI from '../prefabs/GUI';
import LaserPlayer from '../prefabs/LaserPlayer';

/**
 * @class Player
 * @description Define the player.
 * @extends Entity
 */
export default class Player extends Entity {
  /**
   * @constructor
   * @param {Object} scene - scene object.
   * @param {Number} x - x (horizontal) position.
   * @param {Number} y - y (vertical) position.
   */
  constructor(scene, x, y) {
    super(scene, x, y, 'player_image', 'Player'); // Create instance of a Player with appropriate parameters.

    this.setData('speed', 300); // Set up speed of a player.

    // Set up shooting of a player.
    this.setData('is_shooting', false); // Mark the object as not shooting.
    this.setData('shooting_delay', 10); // Mark the object's shooting delay.

    // Set up shooting delay.
    this.setData(
      'timerShootTick',
      this.getData('shooting_delay') - 1
    );

    if (this.body) {
      this.body.setCollideWorldBounds(true);
    }
  }

  /**
   * @description Reduce health of a player.
   * @function reduceHealth
   * @returns {void}
   */
  reduceHealth() {
    let isDead = this.scene.gui.setHealth(-10); // Check if player is dead after reducing its health by 10.

    // Check if player is dead.
    if (isDead) {
      if (this.body) {
        this.body.enable = false;
      }
      this.setData('is_shooting', false);
      this.performExplosion(false, false);
      this.gameOver();
    } else {
      // Player is not dead, perform explosion whenever player got hit.
      this.performExplosion(false, true);
    }
  }

  /**
   * @description Method to move down.
   * @function moveDown
   * @returns {void}
   */
  moveDown() {
    this.body.velocity.y = this.getData('speed');
  }

  /**
   * @description Method to move left.
   * @function moveLeft
   * @returns {void}
   */
  moveLeft() {
    this.body.velocity.x = -this.getData('speed');
  }

  /**
   * @description Method to move right.
   * @function moveRight
   * @returns {void}
   */
  moveRight() {
    this.body.velocity.x = this.getData('speed');
  }

  /**
   * @description Method to move up.
   * @function moveUp
   * @returns {void}
   */
  moveUp() {
    this.body.velocity.y = -this.getData('speed');
  }

  /**
   * @description Show AdMob ads.
   * @function showAdMobAds
   * @returns {void}
   */
  /**
   * @description After 2 seconds move the player game over scene.
   * @function gameOver
   * @returns {void}
   */
  gameOver() {
    if (typeof this.scene.onPlayerDeath === 'function') {
      this.scene.onPlayerDeath();
    }

    const sounds = this.scene.sounds;
    try {
      if (sounds && sounds.die) {
        sounds.die.play();
      }
    } catch (soundError) {
      // iOS WebView may reject audio during scene tear-down.
    }
    try {
      if (sounds && sounds.background) {
        sounds.background.stop();
      }
    } catch (soundError) {
      // ignore
    }

    let finalScore = 0;
    if (this.scene.gui && typeof this.scene.gui.flushFinalScore === 'function') {
      finalScore = this.scene.gui.flushFinalScore();
    } else if (this.scene.gui) {
      finalScore = this.scene.gui.getScore();
    }
    localStorage.score = String(finalScore);
    this.scene.registry.set('finalScore', finalScore);

    // Delayed animation, which redirects the user to the game over scene.
    this.scene.time.addEvent({
      delay: 2000, // Delay of 2 seconds.
      callback: function () {
        this.scene.scene.stop('MobileControls'); // Hide mobile controls.
        this.scene.scene.start('GameOverScene'); // Redirect player to the game over scene.
      },
      callbackScope: this, // Scope (this object) to call the function with.
      loop: false // Don't loop this state.
    });

    localStorage.scoreRate = 1; // Set to default scoreRate on game over.
  }

  /**
   * @description Method invoked all the time during the game.
   * @function update
   * @override `Phaser.Scene#update`
   * @returns {void}
   */
  update() {
    // Set up shooting for a player.
    if (this.getData('is_shooting')) {
      if (this.getData('timerShootTick') < this.getData('shooting_delay')) {
        this.setData(
          'timerShootTick',
          this.getData('timerShootTick') + 1
        );
      }
      // Set up manual shooting, to avoid delay in player laser shooting.
      else {
        // Create player laser.
        let laser = new LaserPlayer(this.scene, this.x, this.y);
        this.scene.player_lasers.add(laser);

        const laserSound = this.scene.sounds.laser;
        if (laserSound) {
          try {
            if (laserSound.isPlaying) {
              laserSound.stop();
            }
            laserSound.play();
          } catch (soundError) {
            // iOS WebView may block rapid audio replays.
          }
        }
        this.setData('timerShootTick', 0); // Reset timer shoot tick to 0.
      }
    }
  }

  /**
   * @description Changes the alpha value to the 0.5 if it is in revive state else to normal.
   * @function setReviveState
   * @param {Boolean} [false] - flag to revive the player (true) or not (false, a default one).
   * @returns {void}
   */
  setReviveState(flag = false) {
    if (flag) {
      this.setData('is_shooting', false);
      this.alpha = 0.5;
    } else {
      this.alpha = 1;
      this.setData('hit_flash', false);
      if (this.body) {
        this.body.enable = true;
        this.body.setVelocity(0, 0);
      }
    }
  }
}
