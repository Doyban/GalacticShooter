'use strict';

var fs = require('fs');
var path = require('path');
var spawn = require('child_process').spawnSync;

module.exports = function (context) {
  // Only run for iOS
  if (!context.opts.platforms || context.opts.platforms.indexOf('ios') === -1) {
    return;
  }

  var getPreferenceValueFromConfig = function (config, name) {
      var value = config.match(new RegExp('name="' + name + '" value="(.*?)"', "i"))
      if(value && value[1]) {
          return value[1]
      } else {
          return null
      }
  }

  var getPreferenceValueFromPackageJson = function (packageJson, name) {
      var value = packageJson.match(new RegExp('"' + name + '":\\s"(.*?)"', "i"))
      if(value && value[1]) {
          return value[1]
      } else {
          return null
      }
  }
  
  var getPreferenceValue = function (name) {
      var config = fs.readFileSync("config.xml").toString()
      var preferenceValue = getPreferenceValueFromConfig(config, name)
      if(!preferenceValue) {
        var packageJson = fs.readFileSync("package.json").toString()
        preferenceValue = getPreferenceValueFromPackageJson(packageJson, name)
      }
      return preferenceValue
  }

  var FACEBOOK_URL_SCHEME_SUFFIX = ' '
  if(process.argv.join("|").indexOf("FACEBOOK_URL_SCHEME_SUFFIX=") > -1) {
  	FACEBOOK_URL_SCHEME_SUFFIX = process.argv.join("|").match(/FACEBOOK_URL_SCHEME_SUFFIX=(.*?)(\||$)/)[1]
  } else {
  	FACEBOOK_URL_SCHEME_SUFFIX = getPreferenceValue("FACEBOOK_URL_SCHEME_SUFFIX")
  }
  if(!FACEBOOK_URL_SCHEME_SUFFIX || FACEBOOK_URL_SCHEME_SUFFIX === ' ') {
    FACEBOOK_URL_SCHEME_SUFFIX = ''
  }

  var OTHER_APP_SCHEMES = ' '
  if(process.argv.join("|").indexOf("OTHER_APP_SCHEMES=") > -1) {
  	OTHER_APP_SCHEMES = process.argv.join("|").match(/OTHER_APP_SCHEMES=(.*?)(\||$)/)[1]
  } else {
  	OTHER_APP_SCHEMES = getPreferenceValue("OTHER_APP_SCHEMES")
  }
  if(!OTHER_APP_SCHEMES || OTHER_APP_SCHEMES === ' ') {
    OTHER_APP_SCHEMES = ''
  }

  var FACEBOOK_AUTO_LOG_APP_EVENTS = 'true'
  if(process.argv.join("|").indexOf("FACEBOOK_AUTO_LOG_APP_EVENTS=") > -1) {
  	FACEBOOK_AUTO_LOG_APP_EVENTS = process.argv.join("|").match(/FACEBOOK_AUTO_LOG_APP_EVENTS=(.*?)(\||$)/)[1]
  } else {
  	FACEBOOK_AUTO_LOG_APP_EVENTS = getPreferenceValue("FACEBOOK_AUTO_LOG_APP_EVENTS")
  }
  if(typeof FACEBOOK_AUTO_LOG_APP_EVENTS == 'string' && FACEBOOK_AUTO_LOG_APP_EVENTS.toLowerCase() == 'false') {
    FACEBOOK_AUTO_LOG_APP_EVENTS = 'false'
  } else {
    FACEBOOK_AUTO_LOG_APP_EVENTS = 'true'
  }

  var FACEBOOK_ADVERTISER_ID_COLLECTION = 'true'
  if(process.argv.join("|").indexOf("FACEBOOK_ADVERTISER_ID_COLLECTION=") > -1) {
    FACEBOOK_ADVERTISER_ID_COLLECTION = process.argv.join("|").match(/FACEBOOK_ADVERTISER_ID_COLLECTION=(.*?)(\||$)/)[1]
  } else {
    FACEBOOK_ADVERTISER_ID_COLLECTION = getPreferenceValue("FACEBOOK_ADVERTISER_ID_COLLECTION")
  }
  if(typeof FACEBOOK_ADVERTISER_ID_COLLECTION == 'string' && FACEBOOK_ADVERTISER_ID_COLLECTION.toLowerCase() == 'false') {
    FACEBOOK_ADVERTISER_ID_COLLECTION = 'false'
  } else {
    FACEBOOK_ADVERTISER_ID_COLLECTION = 'true'
  }

  var getPlistPath = function () {
    var common = context.requireCordovaModule('cordova-common'), 
    util = context.requireCordovaModule('cordova-lib/src/cordova/util'), 
    projectName = new common.ConfigParser(util.projectConfig(util.isCordova())).name(), 
    plistPath = './platforms/ios/' + projectName + '/' + projectName + '-Info.plist'
    return plistPath
  }

  var plistPath = getPlistPath()

  var updatePlistContent = function () {
    fs.stat(plistPath, function (error, stat) {
      if(error) {
        return
      }

      var plistContent = fs.readFileSync(plistPath, 'utf8')

      if(FACEBOOK_URL_SCHEME_SUFFIX === '') {
        plistContent = plistContent.replace('<key>FacebookUrlSchemeSuffix</key>', '').replace('<string>FACEBOOK_URL_SCHEME_SUFFIX_PLACEHOLDER</string>', '')
      }
      plistContent = plistContent.replace(/FACEBOOK_URL_SCHEME_SUFFIX_PLACEHOLDER/g, FACEBOOK_URL_SCHEME_SUFFIX)

      if(OTHER_APP_SCHEMES === '') {
        plistContent = plistContent.replace('<string>OTHER_APP_SCHEMES_PLACEHOLDER</string>', '')
      } else {
        var otherAppSchemeStrings = OTHER_APP_SCHEMES.replace(/,/g, '</string><string>')
        plistContent = plistContent.replace('OTHER_APP_SCHEMES_PLACEHOLDER', otherAppSchemeStrings)
      }

      if(plistContent.indexOf('<key>FacebookAutoLogAppEventsEnabled</key>') == -1) {
        plistContent = plistContent.replace('<key>FacebookAutoLogAppEventsEnabled_PLACEHOLDER</key>', '<key>FacebookAutoLogAppEventsEnabled</key>').replace('<string>FACEBOOK_AUTO_LOG_APP_EVENTS_PLACEHOLDER</string>', '<' + FACEBOOK_AUTO_LOG_APP_EVENTS + ' />')
      } else {
        plistContent = plistContent.replace('<key>FacebookAutoLogAppEventsEnabled_PLACEHOLDER</key>', '').replace('<string>FACEBOOK_AUTO_LOG_APP_EVENTS_PLACEHOLDER</string>', '')
      }

      if(plistContent.indexOf('<key>FacebookAdvertiserIDCollectionEnabled</key>') == -1) {
        plistContent = plistContent.replace('<key>FacebookAdvertiserIDCollectionEnabled_PLACEHOLDER</key>', '<key>FacebookAdvertiserIDCollectionEnabled</key>').replace('<string>FACEBOOK_ADVERTISER_ID_COLLECTION_PLACEHOLDER</string>', '<' + FACEBOOK_ADVERTISER_ID_COLLECTION + ' />')
      } else {
        plistContent = plistContent.replace('<key>FacebookAdvertiserIDCollectionEnabled_PLACEHOLDER</key>', '').replace('<string>FACEBOOK_ADVERTISER_ID_COLLECTION_PLACEHOLDER</string>', '')
      }

      fs.writeFileSync(plistPath, plistContent, 'utf8')
    })
  }

  updatePlistContent();

  // ITMS-91061: Add privacy manifest to Facebook/Google SDK pods for App Store
  var pluginDir = path.join(context.opts.projectRoot, 'plugins', 'cordova-plugin-facebook-connect');
  var scriptsIos = path.join(pluginDir, 'scripts', 'ios');
  var platformsIos = path.join(context.opts.projectRoot, 'platforms', 'ios');
  var podfilePath = path.join(platformsIos, 'Podfile');
  var privacySource = path.join(scriptsIos, 'PrivacyInfo.xcprivacy');
  var privacyDest = path.join(platformsIos, 'PrivacyInfo.xcprivacy');

  if (!fs.existsSync(platformsIos) || !fs.existsSync(podfilePath)) {
    return;
  }
  if (fs.existsSync(privacySource)) {
    fs.copyFileSync(privacySource, privacyDest);
  }

  var podfileContent = fs.readFileSync(podfilePath, 'utf8');
  var postInstallMarker = '# ITMS-91061 privacy manifest post_install';
  // Re-apply post_install every time (Cordova may overwrite Podfile); avoid duplicate block
  if (podfileContent.indexOf(postInstallMarker) === -1) {
    var postInstallBlock = '\n' + postInstallMarker + '\n' + [
      'post_install do |installer|',
      "  require 'fileutils'",
      "  manifest_src = File.join(File.dirname(__FILE__), 'PrivacyInfo.xcprivacy')",
      '  next unless File.exist?(manifest_src)',
      '  pods_project = installer.pods_project',
      '  sandbox_root = installer.sandbox.root',
      '  %w[FBAEMKit FBSDKCoreKit FBSDKCoreKit_Basics FBSDKLoginKit FBSDKShareKit nanopb].each do |name|',
      '    target = pods_project.targets.find { |t| t.name == name }',
      '    next unless target',
      "    pod_dir = File.join(sandbox_root, name)",
      '    FileUtils.mkdir_p(pod_dir)',
      "    manifest_dest = File.join(pod_dir, 'PrivacyInfo.xcprivacy')",
      '    FileUtils.cp(manifest_src, manifest_dest, force: true)',
      "    file_ref = pods_project.new_file(manifest_dest)",
      '    unless target.resources_build_phase.files.any? { |f| f.file_ref && f.file_ref.path && f.file_ref.path.to_s.include?("PrivacyInfo.xcprivacy") }',
      '      target.resources_build_phase.add_file_reference(file_ref)',
      '    end',
      '  end',
      'end'
    ].join('\n') + '\n';
    fs.writeFileSync(podfilePath, podfileContent.trimRight() + postInstallBlock, 'utf8');
    var result = spawn('pod', ['install'], { cwd: platformsIos, stdio: 'inherit' });
    if (result.status !== 0) {
      console.warn('Facebook Connect plugin: pod install (for privacy manifests) exited with code ' + result.status);
    }
  }

  // ITMS-91061: Run Script build phase to copy PrivacyInfo.xcprivacy into each framework bundle after Embed Pods Frameworks
  var xcodeProjDir = path.join(platformsIos, 'GalacticShooter.xcodeproj');
  var pbxPath = path.join(xcodeProjDir, 'project.pbxproj');
  var scriptsDir = path.join(platformsIos, 'GalacticShooter', 'Scripts');
  var embedScriptPath = path.join(scriptsDir, 'embed-privacy-manifests.sh');
  var embedScriptContent = '#!/bin/sh\n# ITMS-91061: Copy PrivacyInfo.xcprivacy into each SDK framework bundle after [CP] Embed Pods Frameworks\n\nSOURCE="${PROJECT_DIR}/PrivacyInfo.xcprivacy"\n[ -f "$SOURCE" ] || exit 0\nfor n in FBAEMKit FBSDKCoreKit FBSDKCoreKit_Basics FBSDKLoginKit FBSDKShareKit nanopb; do\n  FRAMEWORK="${BUILT_PRODUCTS_DIR}/${FRAMEWORKS_FOLDER_PATH}/${n}.framework"\n  [ -d "$FRAMEWORK" ] && cp "$SOURCE" "$FRAMEWORK/PrivacyInfo.xcprivacy"\ndone\n';
  if (fs.existsSync(pbxPath)) {
    if (!fs.existsSync(scriptsDir)) {
      fs.mkdirSync(scriptsDir, { recursive: true });
    }
    fs.writeFileSync(embedScriptPath, embedScriptContent, 'utf8');
    try { fs.chmodSync(embedScriptPath, 0o755); } catch (e) {}
    var pbx = fs.readFileSync(pbxPath, 'utf8');
    var embedPrivacyPhaseId = 'A1B2C3D4E5F6789012345678';
    var embedPrivacyPhaseName = '[CP] Embed Privacy Manifests';
    if (pbx.indexOf(embedPrivacyPhaseName) === -1) {
      var newPhase = '\t\t' + embedPrivacyPhaseId + ' /* ' + embedPrivacyPhaseName + ' */ = {\n' +
        '\t\t\tisa = PBXShellScriptBuildPhase;\n' +
        '\t\t\tbuildActionMask = 2147483647;\n' +
        '\t\t\tfiles = (\n' +
        '\t\t\t);\n' +
        '\t\t\tinputPaths = (\n' +
        '\t\t\t);\n' +
        '\t\t\tname = "' + embedPrivacyPhaseName + '";\n' +
        '\t\t\toutputPaths = (\n' +
        '\t\t\t);\n' +
        '\t\t\trunOnlyForDeploymentPostprocessing = 0;\n' +
        '\t\t\tshellPath = /bin/sh;\n' +
        '\t\t\tshellScript = "\\"$SRCROOT/GalacticShooter/Scripts/embed-privacy-manifests.sh\\"\\n";\n' +
        '\t\t\tshowEnvVarsInLog = 0;\n' +
        '\t\t};\n' +
        '\t\t';
      pbx = pbx.replace(
        'AC3BBED016ADF732C948AC36 /* [CP] Embed Pods Frameworks */ = {',
        newPhase + 'AC3BBED016ADF732C948AC36 /* [CP] Embed Pods Frameworks */ = {'
      );
      pbx = pbx.replace(
        '\t\t\t\tAC3BBED016ADF732C948AC36 /* [CP] Embed Pods Frameworks */,\n\t\t\t);',
        '\t\t\t\tAC3BBED016ADF732C948AC36 /* [CP] Embed Pods Frameworks */,\n\t\t\t\t' + embedPrivacyPhaseId + ' /* ' + embedPrivacyPhaseName + ' */,\n\t\t\t);'
      );
      fs.writeFileSync(pbxPath, pbx, 'utf8');
    }
  }
}