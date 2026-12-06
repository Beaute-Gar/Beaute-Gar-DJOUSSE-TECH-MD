(function () {
  'use strict';
  var state = {
    runtime: { state: 'needs_pairing', number: null, message: '' },
    sessions: [],
    groups: [],
    modules: [],
    ownerSettings: [],
    logs: [],
    premium: { plan: 'FREE' },
    ui: { activeTab: 'home', sidebarOpen: false, overlayPage: null, history: [] }
  };
  var subs = [];
  function get() { return state; }
  function set(path, value) {
    var parts = path.split('.');
    var cur = state;
    for (var i = 0; i < parts.length - 1; i++) { if (!cur[parts[i]]) cur[parts[i]] = {}; cur = cur[parts[i]]; }
    cur[parts[parts.length - 1]] = value;
    subs.forEach(function (fn) { try { fn(state, path, value); } catch (e) {} });
  }
  function patch(obj) { Object.keys(obj||{}).forEach(function(k){ state[k]=obj[k]; }); subs.forEach(function(fn){ try{fn(state,'*',obj);}catch(e){} }); }
  function subscribe(fn) { subs.push(fn); return function(){ subs = subs.filter(function(s){return s!==fn;}); }; }
  window.DJStore = { get: get, set: set, patch: patch, subscribe: subscribe };
})();
