import { refreshCordovaInputAfterOverlay } from './cordovaInput';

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

  try {
    const interstitial = new admob.InterstitialAd({
      adUnitId: 'ca-app-pub-4865595196880143/2111764922',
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
