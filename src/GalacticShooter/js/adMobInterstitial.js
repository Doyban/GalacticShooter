import { refreshCordovaInputAfterOverlay } from './cordovaInput';

/**
 * AdMob interstitial ad units are per platform (separate apps in AdMob).
 * Using an Android unit on iOS attributes impressions to the Android app.
 *
 * Android: AdMob → GalacticShooter (Android) → "Game over" interstitial.
 * iOS: AdMob → GalacticShooter (iOS) → create interstitial "Game over" and paste its ID below.
 */
const INTERSTITIAL_AD_UNITS = {
  android: 'ca-app-pub-4865595196880143/2111764922',
  ios: '', // TODO: paste iOS "Game over" interstitial from AdMob (iOS app → Ad units)
};

function isIosCordova() {
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
    (window.cordova && window.cordova.platformId === 'ios')
  );
}

function gameOverInterstitialAdUnitId() {
  if (isIosCordova()) {
    return INTERSTITIAL_AD_UNITS.ios;
  }
  if (/android/i.test(navigator.userAgent)) {
    return INTERSTITIAL_AD_UNITS.android;
  }
  return INTERSTITIAL_AD_UNITS.android;
}

export function showDeathInterstitialAd(onDone) {
  const finish = () => {
    refreshCordovaInputAfterOverlay(window.game);
    if (typeof onDone === 'function') {
      onDone();
    }
  };

  if (typeof admob === 'undefined' || !admob.InterstitialAd) {
    finish();
    return;
  }

  const adUnitId = gameOverInterstitialAdUnitId();
  if (!adUnitId) {
    console.warn(
      '[AdMob] Missing iOS interstitial ad unit ID. Create one under GalacticShooter (iOS) in AdMob and set INTERSTITIAL_AD_UNITS.ios in adMobInterstitial.js.'
    );
    finish();
    return;
  }

  try {
    const interstitial = new admob.InterstitialAd({
      adUnitId,
    });
    interstitial.on('dismiss', () => {
      setTimeout(finish, 50);
      setTimeout(finish, 300);
      interstitial.load().catch(() => {});
    });
    interstitial
      .load()
      .then(() => interstitial.show())
      .catch(finish);
  } catch (adError) {
    finish();
  }
}