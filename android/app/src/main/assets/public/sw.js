/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "fb281321d833373ac1444addfe22f271"
  }, {
    "url": "pwa-512x512.png",
    "revision": "157f72aff65e8ad173c67f9aa056bf09"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6a31cffc7f4e262fd60c8bf4df48307b"
  }, {
    "url": "index.html",
    "revision": "37783aeaab5b861178a5fbdfe3029966"
  }, {
    "url": "icon.svg",
    "revision": "6c4de804e7c85c0e8c68c9995effe6a0"
  }, {
    "url": "favicon.png",
    "revision": "00ff9136072a6377cf1e36040d4fac08"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "101349d8d7197565988334c0688d8cf0"
  }, {
    "url": "assets/index-CVNlITc6.css",
    "revision": null
  }, {
    "url": "assets/index-6vd9xUnF.js",
    "revision": null
  }, {
    "url": "assets/Modo blindado - KRAYZ-IA Ft Eacy-A (Audio Oficial)-BXkAcshb.mp3",
    "revision": null
  }, {
    "url": "assets/Del polvo al diamante - KRAYZ-IA Ft KING Rec (Audio Oficial)-B5itsj8h.mp3",
    "revision": null
  }, {
    "url": "assets/Cholo(MP3_160K)-DDrCjlnc.mp3",
    "revision": null
  }, {
    "url": "assets/Antes que el tiempo - KRAYZ-IA -BwHLmri8.mp3",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "101349d8d7197565988334c0688d8cf0"
  }, {
    "url": "favicon.png",
    "revision": "00ff9136072a6377cf1e36040d4fac08"
  }, {
    "url": "icon.svg",
    "revision": "6c4de804e7c85c0e8c68c9995effe6a0"
  }, {
    "url": "pwa-192x192.png",
    "revision": "6a31cffc7f4e262fd60c8bf4df48307b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "157f72aff65e8ad173c67f9aa056bf09"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "fb281321d833373ac1444addfe22f271"
  }, {
    "url": "manifest.webmanifest",
    "revision": "25efef88e32211caf865874f1871a96a"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 15,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
