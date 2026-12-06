/*
 Licensed to the Apache Software Foundation (ASF) under one
 or more contributor license agreements.  See the NOTICE file
 distributed with this work for additional information
 regarding copyright ownership.  The ASF licenses this file
 to you under the Apache License, Version 2.0 (the
 "License"); you may not use this file except in compliance
 with the License.  You may obtain a copy of the License at

 http://www.apache.org/licenses/LICENSE-2.0

 Unless required by applicable law or agreed to in writing,
 software distributed under the License is distributed on an
 "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 KIND, either express or implied.  See the License for the
 specific language governing permissions and limitations
 under the License.
*/

#import "SceneDelegate.h"
#import "AppDelegate.h"
#import "MainViewController.h"
#import <Cordova/CDVPlugin.h>

@interface SceneDelegate ()

@property (nonatomic, strong, nullable) NSSet<UIOpenURLContext *> *launchURLContexts;
@property (nonatomic, strong, nullable) NSUserActivity *launchUserActivity;
@property (nonatomic, weak, nullable) UIScene *launchScene;
@property (nonatomic, assign) BOOL didReplayFinishLaunchingNotification;

@end

@implementation SceneDelegate

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)connectionOptions
{
    if (![scene isKindOfClass:[UIWindowScene class]]) {
        return;
    }

    UIWindowScene *windowScene = (UIWindowScene *)scene;
    self.window = [[UIWindow alloc] initWithWindowScene:windowScene];
    self.window.autoresizesSubviews = YES;

    AppDelegate *appDelegate = (AppDelegate *)UIApplication.sharedApplication.delegate;
    if (appDelegate.viewController == nil) {
        appDelegate.viewController = [[MainViewController alloc] initWithNibName:@"MainViewController" bundle:nil];
    }

    self.window.rootViewController = appDelegate.viewController;
    appDelegate.window = self.window;
    [self.window makeKeyAndVisible];

    // Plugins register in -pluginInitialize during view load; with UIScene that happens
    // after UIApplicationDidFinishLaunchingNotification has already been posted.
    (void)appDelegate.viewController.view;
    if (!self.didReplayFinishLaunchingNotification) {
        self.didReplayFinishLaunchingNotification = YES;
        [[NSNotificationCenter defaultCenter] postNotificationName:UIApplicationDidFinishLaunchingNotification
                                                            object:UIApplication.sharedApplication
                                                          userInfo:appDelegate.cordovaLaunchOptions ?: @{}];
    }

    if (connectionOptions.URLContexts.count > 0) {
        self.launchScene = scene;
        self.launchURLContexts = connectionOptions.URLContexts;
    }

    if (connectionOptions.userActivities.count > 0) {
        self.launchScene = scene;
        self.launchUserActivity = connectionOptions.userActivities.anyObject;
    }

    if (self.launchURLContexts != nil || self.launchUserActivity != nil) {
        [[NSNotificationCenter defaultCenter] addObserver:self
                                                 selector:@selector(pageDidLoad:)
                                                     name:CDVPageDidLoadNotification
                                                   object:nil];
    }
}

- (void)pageDidLoad:(NSNotification *)notification
{
    [[NSNotificationCenter defaultCenter] removeObserver:self name:CDVPageDidLoadNotification object:nil];

    UIScene *scene = self.launchScene;
    NSSet<UIOpenURLContext *> *contexts = self.launchURLContexts;
    NSUserActivity *userActivity = self.launchUserActivity;
    self.launchScene = nil;
    self.launchURLContexts = nil;
    self.launchUserActivity = nil;

    if (scene != nil && contexts != nil) {
        [self scene:scene openURLContexts:contexts];
    }

    if (scene != nil && userActivity != nil) {
        [self scene:scene continueUserActivity:userActivity];
    }
}

- (void)sceneDidDisconnect:(UIScene *)scene
{
    if (self.launchURLContexts != nil || self.launchUserActivity != nil) {
        [[NSNotificationCenter defaultCenter] removeObserver:self name:CDVPageDidLoadNotification object:nil];
        self.launchScene = nil;
        self.launchURLContexts = nil;
        self.launchUserActivity = nil;
    }
}

- (void)scene:(UIScene *)scene openURLContexts:(NSSet<UIOpenURLContext *> *)URLContexts
{
    for (UIOpenURLContext *context in URLContexts) {
        NSURL *url = context.URL;
        NSMutableDictionary *options = [[NSMutableDictionary alloc] init];
        [options setValue:context.options.sourceApplication forKey:@"sourceApplication"];
        [options setValue:context.options.annotation forKey:@"annotation"];
        [options setValue:@(context.options.openInPlace) forKey:@"openInPlace"];

        [[NSNotificationCenter defaultCenter] postNotificationName:CDVPluginHandleOpenURLNotification object:url];

        NSMutableDictionary *openURLData = [[NSMutableDictionary alloc] init];
        [openURLData setValue:url forKey:@"url"];
        if (context.options.sourceApplication) {
            [openURLData setValue:context.options.sourceApplication forKey:@"sourceApplication"];
        }
        if (context.options.annotation) {
            [openURLData setValue:context.options.annotation forKey:@"annotation"];
        }
        [[NSNotificationCenter defaultCenter] postNotificationName:CDVPluginHandleOpenURLWithAppSourceAndAnnotationNotification object:openURLData];
    }
}

- (void)scene:(UIScene *)scene continueUserActivity:(NSUserActivity *)userActivity
{
    AppDelegate *appDelegate = (AppDelegate *)UIApplication.sharedApplication.delegate;
    [appDelegate application:UIApplication.sharedApplication
        continueUserActivity:userActivity
          restorationHandler:^(NSArray<id<UIUserActivityRestoring>> * _Nullable restorableObjects) {
    }];
}

@end
