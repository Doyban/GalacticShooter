import { refreshCordovaInputAfterOverlay } from './cordovaInput';

let storeInitialized = false;
let handlersRegistered = false;

export function scoreRateFromProductId(productId) {
  const match = /scorex(\d+)$/i.exec(productId || '');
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

export function productIdForMultiplier(multiplier) {
  return `com.doyban.galacticshooter.scorex${multiplier}`;
}

/**
 * Register consumable score multipliers and wire a single approved handler.
 */
export function initScoreMultiplierStore(multipliers) {
  if (typeof CdvPurchase === 'undefined') {
    return;
  }

  const store = CdvPurchase.store;
  const { ProductType, Platform } = CdvPurchase;

  if (!handlersRegistered) {
    multipliers.forEach((multiplier) => {
      const id = productIdForMultiplier(multiplier);
      store.register({
        id,
        platform: Platform.APPLE_APPSTORE,
        type: ProductType.CONSUMABLE,
      });
      store.register({
        id,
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
      refreshCordovaInputAfterOverlay(window.game);
    });

    handlersRegistered = true;
  }

  if (!storeInitialized) {
    store.initialize([Platform.APPLE_APPSTORE, Platform.GOOGLE_PLAY]);
    storeInitialized = true;
  }
}

export function orderScoreMultiplier(multiplier) {
  if (typeof CdvPurchase === 'undefined') {
    return;
  }

  const platform = storePlatform();
  if (!platform) {
    return;
  }

  const store = CdvPurchase.store;
  const product = store.get(productIdForMultiplier(multiplier), platform);
  if (!product) {
    console.warn('IAP product not registered:', multiplier);
    return;
  }

  const offer = product.getOffer();
  if (!offer) {
    console.warn('IAP offer unavailable:', multiplier);
    return;
  }

  store.order(offer);
}