import { scheduleCordovaInputRecovery } from './cordovaInput';

let storeInitialized = false;
let handlersRegistered = false;

/**
 * Product IDs in Google Play Console (one-time products). Must match exactly.
 * Note: x2 is registered as "score2" in Play Console (not scorex2).
 */
const GOOGLE_PLAY_SCORE_PRODUCT_IDS = {
  2: 'score2',
  3: 'scorex3',
  4: 'scorex4',
  6: 'scorex6',
};

const SCORE_MULTIPLIERS = [2, 3, 4, 6];

export function scoreRateFromProductId(productId) {
  if (!productId) {
    return 1;
  }
  // iOS: com.doyban.galacticshooter.scorex6 — Android: scorex6 or score2
  const match = productId.match(/(?:^|\.)scorex?(\d+)$/i);
  return match ? parseInt(match[1], 10) : 1;
}

function storePlatform() {
  if (typeof CdvPurchase === 'undefined') {
    return null;
  }
  const { Platform } = CdvPurchase;
  if (/android/i.test(navigator.userAgent)) {
    return Platform.GOOGLE_PLAY;
  }
  return Platform.APPLE_APPSTORE;
}

export function productIdForMultiplier(multiplier, platform) {
  const m = Number(multiplier);
  const isGoogle =
    platform === 'android-playstore' ||
    (typeof CdvPurchase !== 'undefined' &&
      platform === CdvPurchase.Platform.GOOGLE_PLAY);
  if (isGoogle) {
    return GOOGLE_PLAY_SCORE_PRODUCT_IDS[m] || `scorex${m}`;
  }
  return `com.doyban.galacticshooter.scorex${m}`;
}

/**
 * Register consumable score multipliers and wire a single approved handler.
 */
export function initScoreMultiplierStore(multipliers = SCORE_MULTIPLIERS) {
  if (typeof CdvPurchase === 'undefined') {
    return;
  }

  const store = CdvPurchase.store;
  const { ProductType, Platform } = CdvPurchase;

  if (!handlersRegistered) {
    multipliers.forEach((multiplier) => {
      store.register({
        id: productIdForMultiplier(multiplier, Platform.APPLE_APPSTORE),
        platform: Platform.APPLE_APPSTORE,
        type: ProductType.CONSUMABLE,
      });
      store.register({
        id: productIdForMultiplier(multiplier, Platform.GOOGLE_PLAY),
        platform: Platform.GOOGLE_PLAY,
        type: ProductType.CONSUMABLE,
      });
    });

    store.when().approved((transaction) => {
      const productId =
        transaction.products && transaction.products[0] && transaction.products[0].id;
      const rate = scoreRateFromProductId(productId);
      if (rate > 0) {
        localStorage.scoreRate = String(rate);
      }
      transaction.finish();
      scheduleCordovaInputRecovery(window.game);
    });

    store.when().productUpdated((product) => {
      if (product && product.platform === Platform.GOOGLE_PLAY && product.id) {
        console.log('[IAP] product updated:', product.id, product.title, product.offers?.length);
      }
    });

    handlersRegistered = true;
  }

  if (!storeInitialized) {
    const platform = storePlatform();
    if (platform) {
      store.initialize([platform]);
    }
    storeInitialized = true;
  }
}

function orderWhenReady(callback) {
  const store = CdvPurchase.store;
  if (store.isReady) {
    callback();
    return;
  }
  store.ready(callback);
}

export function orderScoreMultiplier(multiplier) {
  if (typeof CdvPurchase === 'undefined') {
    return;
  }

  initScoreMultiplierStore();

  const platform = storePlatform();
  if (!platform) {
    return;
  }

  const store = CdvPurchase.store;
  const productId = productIdForMultiplier(multiplier, platform);

  orderWhenReady(() => {
    const product = store.get(productId, platform);
    if (!product) {
      console.warn('[IAP] product not found after init:', productId, platform);
      store.update();
      return;
    }

    const offer = product.getOffer();
    if (!offer) {
      console.warn('[IAP] no offer for product (still loading or misconfigured):', productId);
      store.update();
      return;
    }

    scheduleCordovaInputRecovery(window.game, [0, 600, 1500]);
    store.order(offer);
  });
}