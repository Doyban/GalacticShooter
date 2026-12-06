#!/usr/bin/env node

/**
 * iOS 27 / Xcode 27 require UIScene lifecycle. Cordova iOS 6.x does not ship it.
 * Ensures scene sources and AppDelegate are applied after each prepare.
 */

const fs = require('fs');
const path = require('path');

const SCENE_BUILD_FILE_ID = 'A1B2C3D41E2F3A4B5C6D7E81';
const SCENE_FILE_REF_ID = 'A1B2C3D61E2F3A4B5C6D7E81';

function ensureSceneDelegateMInCompileSources(pbxPath) {
    if (!fs.existsSync(pbxPath)) {
        return;
    }
    let pbx = fs.readFileSync(pbxPath, 'utf8');
    if (pbx.includes('SceneDelegate.m in Sources')) {
        return;
    }

    const buildFileLine =
        `\t\t${SCENE_BUILD_FILE_ID} /* SceneDelegate.m in Sources */ = {isa = PBXBuildFile; fileRef = ${SCENE_FILE_REF_ID} /* SceneDelegate.m */; };\n`;

    const sourcesMarker = '/* Begin PBXBuildFile section */';
    if (!pbx.includes(sourcesMarker)) {
        console.warn('[010-ios-scene-lifecycle] Could not patch PBXBuildFile for SceneDelegate.m');
        return;
    }
    pbx = pbx.replace(sourcesMarker, sourcesMarker + '\n' + buildFileLine);

    const sourcesPhaseMarker = '1D3623260D0F684500981E51 /* AppDelegate.m in Sources */,';
    if (!pbx.includes(sourcesPhaseMarker)) {
        console.warn('[010-ios-scene-lifecycle] Could not patch Compile Sources for SceneDelegate.m');
        return;
    }
    pbx = pbx.replace(
        sourcesPhaseMarker,
        `${SCENE_BUILD_FILE_ID} /* SceneDelegate.m in Sources */,\n\t\t\t\t${sourcesPhaseMarker}`
    );

    fs.writeFileSync(pbxPath, pbx, 'utf8');
}

function ensureIosDeploymentTarget(pbxPath, minVersion) {
    if (!fs.existsSync(pbxPath)) {
        return;
    }
    let pbx = fs.readFileSync(pbxPath, 'utf8');
    const before = pbx;
    pbx = pbx.replace(/IPHONEOS_DEPLOYMENT_TARGET = 8\.0;/g, `IPHONEOS_DEPLOYMENT_TARGET = ${minVersion};`);
    if (pbx !== before) {
        fs.writeFileSync(pbxPath, pbx, 'utf8');
    }
}

function assertSceneLifecycle(appDelegatePath, plistPath) {
    const appDelegate = fs.readFileSync(appDelegatePath, 'utf8');
    if (!appDelegate.includes('configurationForConnectingSceneSession')) {
        throw new Error(
            '[010-ios-scene-lifecycle] AppDelegate.m is missing UIScene methods. Run cordova prepare ios after pulling res/ios sources.'
        );
    }
  if (
        appDelegate.includes('@implementation SceneDelegate') &&
        fs.existsSync(path.join(path.dirname(appDelegatePath), 'SceneDelegate.m'))
    ) {
        throw new Error(
            '[010-ios-scene-lifecycle] SceneDelegate is defined in both AppDelegate.m and SceneDelegate.m. Remove the duplicate @implementation from AppDelegate.m.'
        );
    }

    const plist = fs.readFileSync(plistPath, 'utf8');
    if (!plist.includes('<key>UIApplicationSceneManifest</key>')) {
        throw new Error(
            '[010-ios-scene-lifecycle] Info.plist is missing UIApplicationSceneManifest (required for iOS 27 SDK builds).'
        );
    }
}

module.exports = function (context) {
    const platformPath = path.join(context.opts.projectRoot, 'platforms', 'ios');
    if (!fs.existsSync(platformPath)) {
        return;
    }

    const resIos = path.join(context.opts.projectRoot, 'res', 'ios');
    const classesDir = path.join(platformPath, 'GalacticShooter', 'Classes');
    if (!fs.existsSync(classesDir)) {
        return;
    }

    const copyIfExists = (name) => {
        const src = path.join(resIos, name);
        const dest = path.join(classesDir, name);
        if (fs.existsSync(src)) {
            fs.copyFileSync(src, dest);
        }
    };

    copyIfExists('SceneDelegate.h');
    copyIfExists('SceneDelegate.m');
    copyIfExists('AppDelegate.h');
    copyIfExists('AppDelegate.m');
    copyIfExists('MainViewController.m');

    const pbxPath = path.join(platformPath, 'GalacticShooter.xcodeproj', 'project.pbxproj');
    ensureSceneDelegateMInCompileSources(pbxPath);
    ensureIosDeploymentTarget(pbxPath, '15.0');

    const plistCandidates = fs
        .readdirSync(path.join(platformPath, 'GalacticShooter'))
        .filter((f) => f.endsWith('-Info.plist'));
    if (plistCandidates.length === 0) {
        return;
    }

    const plistPath = path.join(platformPath, 'GalacticShooter', plistCandidates[0]);
    let plist = fs.readFileSync(plistPath, 'utf8');

    if (!plist.includes('<key>UIApplicationSceneManifest</key>')) {
        const sceneManifest = `
    <key>UIApplicationSceneManifest</key>
    <dict>
        <key>UIApplicationSupportsMultipleScenes</key>
        <false/>
        <key>UISceneConfigurations</key>
        <dict>
            <key>UIWindowSceneSessionRoleApplication</key>
            <array>
                <dict>
                    <key>UISceneConfigurationName</key>
                    <string>Default Configuration</string>
                    <key>UISceneDelegateClassName</key>
                    <string>SceneDelegate</string>
                </dict>
            </array>
        </dict>
    </dict>`;

        const anchor = '<key>UILaunchStoryboardName</key>';
        if (plist.includes(anchor)) {
            plist = plist.replace(anchor, sceneManifest + '\n    ' + anchor);
            fs.writeFileSync(plistPath, plist, 'utf8');
        }
    }

    assertSceneLifecycle(path.join(classesDir, 'AppDelegate.m'), plistPath);
};