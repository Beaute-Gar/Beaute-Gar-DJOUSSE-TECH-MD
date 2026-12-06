(function () {
  'use strict';
  var listeners = {};
  var nodeReady = false;
  function getNodeJS() {
    if (window.CapacitorNodeJS) return window.CapacitorNodeJS;
    var cap = window.Capacitor;
    if (!cap) return null;
    var P = cap.Plugins || {};
    if (P.NodeJS) return P.NodeJS;
    if (P.CapacitorNodeJS) return P.CapacitorNodeJS;
    if (typeof cap.registerPlugin === 'function') {
      try { return cap.registerPlugin('CapacitorNodeJS'); } catch (e) {}
    }
    return null;
  }
  function getAppPlugin() {
    var cap = window.Capacitor;
    if (!cap) return null;
    var P = cap.Plugins || {};
    if (P.App) return P.App;
    if (typeof cap.registerPlugin === 'function') {
      try { return cap.registerPlugin('App'); } catch (e) {}
    }
    return null;
  }
  function on(name, fn) {
    var N = getNodeJS();
    if (!N || !N.addListener) return;
    try {
      N.addListener(name, function (e) {
        var a = (e && e.args && e.args[0] !== undefined) ? e.args[0] : e;
        try { fn(a || {}); } catch (x) { console.error('[bridge:on]', name, x); }
      });
    } catch (e) { console.error('[bridge:addListener]', name, e); }
  }
  function send(name, payload) {
    var N = getNodeJS();
    if (!N || !N.send) return Promise.resolve();
    try {
      return Promise.resolve(N.send({ eventName: name, args: [payload || {}] }))
        .catch(function (e) { console.error('[bridge:send]', name, e); });
    } catch (e) { console.error('[bridge:send]', name, e); return Promise.resolve(); }
  }
  async function startNode() {
    var N = getNodeJS();
    if (!N) return false;
    try { await N.start(); } catch (e) { console.warn('[bridge:start]', e); }
    try { if (N.whenReady) await N.whenReady(); nodeReady = true; } catch (e) { console.warn('[bridge:whenReady]', e); }
    return nodeReady;
  }
  window.DJBridge = { getNodeJS: getNodeJS, getAppPlugin: getAppPlugin, on: on, send: send, startNode: startNode, isReady: function(){return nodeReady;} };
})();
