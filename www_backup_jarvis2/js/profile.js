(function () {
  'use strict';
  var PHOTO_KEY = 'dj_profile_photo';
  var NAME_KEY = 'dj_profile_name';

  function getPhoto() {
    try { return localStorage.getItem(PHOTO_KEY) || ''; } catch (e) { return ''; }
  }
  function getName() {
    try { return localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
  }
  function setPhoto(data) {
    try {
      if (data) localStorage.setItem(PHOTO_KEY, data);
      else localStorage.removeItem(PHOTO_KEY);
    } catch (e) {}
    renderAll();
  }
  function getInitials(name) {
    var n = String(name || getName() || 'DJOUSSE TECH MD').trim();
    var parts = n.split(/\s+/).filter(Boolean);
    var out = ((parts[0] || 'D')[0] || 'D') + (parts.length > 1 ? (parts[1][0] || '') : 'T');
    return out.toUpperCase().slice(0, 2);
  }
  function render(el, fallback) {
    if (!el) return;
    el.innerHTML = '';
    var photo = getPhoto();
    if (photo) {
      var img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      img.onerror = function () {
        /* Lien expire (ex. photo de profil WhatsApp) : on retombe sur l'initiale
           et on efface la photo stockee si elle vient de la session connectee. */
        var custom = false;
        try { custom = localStorage.getItem('dj_profile_photo_custom') === '1'; } catch (e) {}
        if (!custom) { try { localStorage.removeItem(PHOTO_KEY); } catch (e) {} }
        if (el) { el.innerHTML = ''; el.textContent = fallback || getInitials(); }
      };
      el.appendChild(img);
    } else {
      el.textContent = fallback || getInitials();
    }
  }
  function renderAll() {
    var nodes = document.querySelectorAll('[data-profile-avatar]');
    for (var i = 0; i < nodes.length; i++) {
      render(nodes[i], nodes[i].getAttribute('data-avatar-fallback') || undefined);
    }
  }
  /** Reduit une image choisie en carre 256px JPEG (localStorage limite). */
  function readAndResize(file, size, quality) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('Choisissez une image.')); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Lecture du fichier impossible.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Image invalide.')); };
        img.onload = function () {
          try {
            var s = size || 256;
            var canvas = document.createElement('canvas');
            canvas.width = s; canvas.height = s;
            var ctx = canvas.getContext('2d');
            var scale = Math.max(s / img.width, s / img.height);
            var w = img.width * scale, h = img.height * scale;
            ctx.drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality || 0.85));
          } catch (e) { reject(e); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.DJProfile = {
    getPhoto: getPhoto,
    getName: getName,
    setPhoto: setPhoto,
    getInitials: getInitials,
    render: render,
    renderAll: renderAll,
    readAndResize: readAndResize
  };
  if (document.readyState !== 'loading') renderAll();
  else document.addEventListener('DOMContentLoaded', renderAll);
})();
