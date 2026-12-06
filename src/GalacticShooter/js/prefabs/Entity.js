import Phaser from 'phaser';

/**
 * @class Entity
 * @description Define entity object on which rely all objects taking part in the actual gameplay actions. 
 * @extends Phaser.GameObjects.Sprite
 */
export default class Entity extends Phaser.GameObjects.Sprite {
  /**
   * @constructor
   * @param {Object} scene - scene object.
   * @param {Number} x - x (horizontal) position.
   * @param {Number} y - y (vertical) position.
   * @param {String} key - linked loaded image to a particular key phrase.
   * @param {String} type - entity type.
   */
  constructor(scene, x, y, key, type) {
    super(scene, x, y, key); // Create instance of an Entity with appropriate parameters.

    this.scene = scene; // Set up scene of the Entity.
    this.scene.add.existing(this); // Add to rendering queue of the scene.
    this.scene.physics.world.enableBody(this, 0); // Enable physics for the Entity class.

    // Scale the Entity accordingly to the desired platform. 
    if (!scene.game.device.os.desktop) {
      this.setScale(1.5);
    } else {
      this.setScale(0.8);
    }

    // Set up properties.
    this.setData('type', type); // Mark the object's type.
    this.setData('is_dead', false); // Mark the object as alive.
  }

  /**
   * @description Perform explosion for alive objects when collision occurs.
   * @function performExplosion
   * @param {Boolean} kill_object - kill the collided object. 
   * @param {Boolean} player_temporary_invisible - make the player temporary invisible. 
   * @returns {void}
   */
  performExplosion(kill_object, player_temporary_invisible) {
    if (player_temporary_invisible) {
      if (this.getData('hit_flash')) {
        return;
      }
    } else if (this.getData('is_dead') && kill_object) {
      return;
    }

    this.setTexture('explosion_spritesheet');
    this.play('explosion_spritesheet');

    const explosions = this.scene.sounds && this.scene.sounds.explosions;
    if (explosions && explosions.length) {
      const boom = explosions[Phaser.Math.Between(0, explosions.length - 1)];
      try {
        if (boom.isPlaying) {
          boom.stop();
        }
        boom.play();
      } catch (soundError) {
        // iOS WebView may reject stacked explosion sounds.
      }
    }

    if (this.shootTimer !== undefined && this.shootTimer) {
      this.shootTimer.remove(false);
    }

    if (player_temporary_invisible) {
      this.setData('hit_flash', true);
      this.once('animationcomplete', function () {
        this.setData('hit_flash', false);
        this.setTexture('player_image');
        this.setAngle(0);
        if (this.body) {
          this.body.enable = true;
          this.body.setVelocity(0, 0);
        }
      }, this);
      return;
    }

    if (this.body) {
      this.body.enable = false;
    }

    this.setAngle(45);

    this.once('animationcomplete', function () {
      if (kill_object) {
        this.destroy();
      } else {
        this.setVisible(false);
      }
    }, this);

    this.setData('is_dead', true);
  }
}