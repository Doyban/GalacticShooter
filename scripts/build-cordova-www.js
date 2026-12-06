const path = require('path');
const fs = require('fs-extra');
const webpack = require('webpack');

const root = path.join(__dirname, '..');
const cfg = require(path.join(root, 'webpack.config.js'));
cfg.watch = false;

webpack(cfg).run((err, stats) => {
  if (err || stats.hasErrors()) {
    console.error(err || stats.toString({ colors: true }));
    process.exit(1);
  }

  const dist = path.join(root, 'dist');
  const cordovaWww = path.join(root, 'cordova', 'www');
  fs.copySync(dist, cordovaWww, { filter: (src) => !src.includes(`${path.sep}hot${path.sep}`) });

  // Keep Cordova index (with cordova.js + bundle order), not webpack-injected dist/index.html.
  fs.copyFileSync(path.join(root, 'index.html'), path.join(cordovaWww, 'index.html'));

  console.log('Synced dist -> cordova/www (index.html from project root)');
});
