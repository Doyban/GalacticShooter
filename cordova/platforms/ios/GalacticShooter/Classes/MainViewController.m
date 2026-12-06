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

#import "MainViewController.h"
#import <Cordova/CDVPlugin.h>
#import <WebKit/WebKit.h>

@implementation MainViewController

- (id)initWithNibName:(NSString*)nibNameOrNil bundle:(NSBundle*)nibBundleOrNil
{
    self = [super initWithNibName:nibNameOrNil bundle:nibBundleOrNil];
    if (self) {
    }
    return self;
}

- (id)init
{
    self = [super init];
    if (self) {
    }
    return self;
}

- (void)didReceiveMemoryWarning
{
    [super didReceiveMemoryWarning];
}

#pragma mark View lifecycle

- (void)viewDidLoad
{
    [super viewDidLoad];

    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(onWebContentReady)
                                                 name:CDVPageDidLoadNotification
                                               object:nil];
}

- (void)dealloc
{
    [[NSNotificationCenter defaultCenter] removeObserver:self name:CDVPageDidLoadNotification object:nil];
}

- (void)viewWillAppear:(BOOL)animated
{
    [super viewWillAppear:animated];
}

- (void)viewDidAppear:(BOOL)animated
{
    [super viewDidAppear:animated];
    [self configureWebViewForGameInput];
    [self dismissBlockingOverlay];
    [self scheduleOverlayDismissalRetries];
}

- (void)viewDidLayoutSubviews
{
    [super viewDidLayoutSubviews];
    [self configureWebViewForGameInput];
}

- (void)scheduleOverlayDismissalRetries
{
    __weak MainViewController* weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.15 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        [weakSelf dismissBlockingOverlay];
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        [weakSelf dismissBlockingOverlay];
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1.0 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        [weakSelf dismissBlockingOverlay];
    });
}

- (void)onWebContentReady
{
    if (self.webView) {
        self.webView.hidden = NO;
    }
    [self configureWebViewForGameInput];
    [self dismissBlockingOverlay];
    [self scheduleOverlayDismissalRetries];
}

- (void)configureWebViewForGameInput
{
    UIView* engineView = self.webView ?: self.webViewEngine.engineWebView;
    if (!engineView) {
        return;
    }

    engineView.userInteractionEnabled = YES;
    engineView.multipleTouchEnabled = YES;
    engineView.exclusiveTouch = NO;
    [self.view bringSubviewToFront:engineView];

    if ([engineView isKindOfClass:[WKWebView class]]) {
        WKWebView* wk = (WKWebView*)engineView;
        wk.opaque = NO;
        wk.scrollView.scrollEnabled = NO;
        wk.scrollView.bounces = NO;
        wk.scrollView.alwaysBounceVertical = NO;
        wk.scrollView.alwaysBounceHorizontal = NO;
        wk.scrollView.delaysContentTouches = NO;
        wk.scrollView.canCancelContentTouches = NO;
        if (@available(iOS 11.0, *)) {
            wk.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
        }
    }

    if (self.launchView) {
        self.launchView.userInteractionEnabled = NO;
        self.launchView.hidden = YES;
    }
}

- (void)dismissBlockingOverlay
{
    if (self.launchView) {
        self.launchView.userInteractionEnabled = NO;
        self.launchView.hidden = YES;
        self.launchView.alpha = 0;
        [self.launchView removeFromSuperview];
    }

    [self configureWebViewForGameInput];
}

- (void)showLaunchScreen:(BOOL)visible
{
    if (visible) {
        [super showLaunchScreen:visible];
        if (self.launchView) {
            self.launchView.hidden = NO;
            self.launchView.userInteractionEnabled = YES;
        }
        return;
    }

    [self dismissBlockingOverlay];
}

- (BOOL)prefersStatusBarHidden
{
    return YES;
}

@end

@implementation MainCommandDelegate

- (id)getCommandInstance:(NSString*)className
{
    return [super getCommandInstance:className];
}

- (NSString*)pathForResource:(NSString*)resourcepath
{
    return [super pathForResource:resourcepath];
}

@end

@implementation MainCommandQueue

- (BOOL)execute:(CDVInvokedUrlCommand*)command
{
    return [super execute:command];
}

@end
