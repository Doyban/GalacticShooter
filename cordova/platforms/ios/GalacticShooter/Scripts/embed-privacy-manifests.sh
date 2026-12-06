#!/bin/sh
# ITMS-91061: Copy PrivacyInfo.xcprivacy into each SDK framework bundle after [CP] Embed Pods Frameworks

SOURCE="${PROJECT_DIR}/PrivacyInfo.xcprivacy"
[ -f "$SOURCE" ] || exit 0
for n in FBAEMKit FBSDKCoreKit FBSDKCoreKit_Basics FBSDKLoginKit FBSDKShareKit nanopb; do
  FRAMEWORK="${BUILT_PRODUCTS_DIR}/${FRAMEWORKS_FOLDER_PATH}/${n}.framework"
  [ -d "$FRAMEWORK" ] && cp "$SOURCE" "$FRAMEWORK/PrivacyInfo.xcprivacy"
done
