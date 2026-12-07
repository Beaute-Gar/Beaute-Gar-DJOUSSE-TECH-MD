/* Bibliothèque QR locale (aucun réseau) — encodeur QR Code ISO/IEC 18004.
   Mode octet, niveaux L et M, versions 1 à 10.
   Expose window.DJQR.draw(canvas, text) et window.DJQR.matrix(text). */
(function () {
  'use strict';

  var ECC = {
    L: { formatBits: 1, codewordsPerBlock: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4] },
    M: { formatBits: 0, codewordsPerBlock: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], blocks: [1, 1, 1, 2, 2, 4, 4, 4, 4, 5] }
  };

  function numRawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function alignmentPositions(ver) {
    if (ver === 1) return [];
    var numAlign = Math.floor(ver / 7) + 2;
    var size = ver * 4 + 17;
    var step = (ver === 32) ? 26 : Math.floor((ver * 4 + numAlign * 2 + 1) / (numAlign * 2 - 2)) * 2;
    var result = [6];
    for (var pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  /* Corps de Galois GF(2^8), polynôme irréductible 0x11D */
  var EXP = new Array(512), LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
  })();
  function gmul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }

  function rsComputeDivisor(degree) {
    var result = new Array(degree); for (var i = 0; i < degree; i++) result[i] = 0;
    result[0] = 1;
    var root = 1;
    for (var k = 0; k < degree; k++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = gmul(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gmul(root, 2);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = new Array(divisor.length); for (var i = 0; i < result.length; i++) result[i] = 0;
    for (var k = 0; k < data.length; k++) {
      var factor = data[k] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) result[j] ^= gmul(divisor[j], factor);
    }
    return result;
  }

  function segmentBytes(text) {
    var utf8 = unescape(encodeURIComponent(text));
    var out = [];
    for (var i = 0; i < utf8.length; i++) out.push(utf8.charCodeAt(i) & 0xFF);
    return out;
  }

  function bitBuffer() { return { bits: [], push: function (val, len) { for (var i = len - 1; i >= 0; i--) this.bits.push((val >>> i) & 1); } }; }

  function encodeCodewords(text, ver, ecl) {
    var bb = bitBuffer();
    var data = segmentBytes(text);
    bb.push(4, 4);                                  /* mode octet */
    bb.push(data.length, ver <= 9 ? 8 : 16);        /* longueur */
    for (var i = 0; i < data.length; i++) bb.push(data[i], 8);

    var totalCodewords = Math.floor(numRawDataModules(ver) / 8);
    var dataCapacityBits = (totalCodewords - ECC[ecl].codewordsPerBlock[ver - 1] * ECC[ecl].blocks[ver - 1]) * 8;
    if (bb.bits.length > dataCapacityBits) return null;

    bb.push(0, Math.min(4, dataCapacityBits - bb.bits.length));   /* terminaison */
    bb.bits.push(0);                                              /* alignement sur octet */
    while (bb.bits.length % 8 !== 0) bb.bits.push(0);
    var pad = [0xEC, 0x11], p = 0;
    while (bb.bits.length < dataCapacityBits) { bb.push(pad[p % 2], 8); p++; }

    var bytes = [];
    for (var b = 0; b < bb.bits.length; b += 8) {
      var v = 0; for (var t = 0; t < 8; t++) v = (v << 1) | bb.bits[b + t];
      bytes.push(v);
    }

    var numBlocks = ECC[ecl].blocks[ver - 1];
    var blockEccLen = ECC[ecl].codewordsPerBlock[ver - 1];
    var rawCodewords = Math.floor(numRawDataModules(ver) / 8);
    var numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    var shortBlockLen = Math.floor(rawCodewords / numBlocks);
    var blocks = [], div = rsComputeDivisor(blockEccLen);
    for (var bl = 0, k = 0; bl < numBlocks; bl++) {
      var datLen = shortBlockLen - blockEccLen + (bl < numShortBlocks ? 0 : 1);
      var dat = bytes.slice(k, k + datLen); k += datLen;
      var ecc = rsRemainder(dat, div);
      if (bl < numShortBlocks) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var result = [];
    for (var idx = 0; idx < blocks[0].length; idx++) {
      for (var bl2 = 0; bl2 < blocks.length; bl2++) {
        if (idx < blocks[bl2].length) result.push(blocks[bl2][idx]);
      }
    }
    return result;
  }

  function drawFunction(ver) {
    var size = ver * 4 + 17;
    var modules = [], isFunction = [];
    for (var i = 0; i < size; i++) { modules.push(new Array(size).fill(false)); isFunction.push(new Array(size).fill(false)); }

    function setFunction(x, y, dark) { modules[y][x] = dark; isFunction[y][x] = true; }

    /* Motifs de repérage */
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        var x = cx + dx, y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) setFunction(x, y, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);

    /* Motifs d'alignement */
    var align = alignmentPositions(ver);
    for (var a = 0; a < align.length; a++) for (var b = 0; b < align.length; b++) {
      if ((a === 0 && b === 0) || (a === 0 && b === align.length - 1) || (a === align.length - 1 && b === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
        setFunction(align[a] + dx, align[b] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }

    /* Lignes de temporisation */
    for (var t = 8; t < size - 8; t++) { if (!isFunction[6][t]) setFunction(t, 6, t % 2 === 0); if (!isFunction[t][6]) setFunction(6, t, t % 2 === 0); }

    /* Zone d'alignement de calibrage (versions >= 7) */
    if (ver >= 7) {
      var remVer = ver;
      for (var r = 0; r < 12; r++) remVer = (remVer << 1) ^ ((remVer >>> 11) * 0x1F25);
      var bitsVer = (ver << 12) | remVer;
      for (var w = 0; w < 18; w++) {
        var bit = ((bitsVer >>> w) & 1) !== 0;
        var a1 = size - 11 + w % 3, b1 = Math.floor(w / 3);
        setFunction(a1, b1, bit); setFunction(b1, a1, bit);
      }
    }

    return { modules: modules, isFunction: isFunction, size: size, setFunction: setFunction };
  }

  function drawFormat(drawCtx, mask, ecl) {
    var size = drawCtx.size;
    var data = (ECC[ecl].formatBits << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function bit(j) { return ((bits >>> j) & 1) !== 0; }
    /* Autour du motif en haut à gauche */
    for (var j = 0; j <= 5; j++) drawCtx.setFunction(8, j, bit(j));
    drawCtx.setFunction(8, 7, bit(6));
    drawCtx.setFunction(8, 8, bit(7));
    drawCtx.setFunction(7, 8, bit(8));
    for (var j2 = 9; j2 < 15; j2++) drawCtx.setFunction(14 - j2, 8, bit(j2));
    /* Autour du motif en bas à droite */
    for (var k = 0; k < 8; k++) drawCtx.setFunction(size - 1 - k, 8, bit(k));
    for (var k2 = 8; k2 < 15; k2++) drawCtx.setFunction(8, size - 15 + k2, bit(k2));
    drawCtx.setFunction(8, size - 8, true); /* module sombre fixe */
  }

  function applyMask(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return x * y % 2 + x * y % 3 === 0;
      case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
      case 7: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
    return false;
  }

  function penalty(m, size) {
    var result = 0;
    /* Règle 1 : suites de 5 modules identiques */
    for (var y = 0; y < size; y++) {
      var runColor = false, runX = 0;
      for (var x = 0; x < size; x++) {
        if (m[y][x] === runColor) { runX++; if (runX === 5) result += 3; else if (runX > 5) result++; }
        else { runColor = m[y][x]; runX = 1; }
      }
    }
    for (var x2 = 0; x2 < size; x2++) {
      var runColor2 = false, runY = 0;
      for (var y2 = 0; y2 < size; y2++) {
        if (m[y2][x2] === runColor2) { runY++; if (runY === 5) result += 3; else if (runY > 5) result++; }
        else { runColor2 = m[y2][x2]; runY = 1; }
      }
    }
    /* Règle 3 : motif 1:1:3:1:1 avec 4 modules clairs autour */
    var pat = [true, false, true, true, true, false, true, false, false, false, false];
    var patRev = pat.slice().reverse();
    for (var py = 0; py < size; py++) for (var px = 0; px < size - 10; px++) {
      for (var which = 0; which < 2; which++) {
        var p = which === 0 ? pat : patRev, ok = true;
        for (var i = 0; i < 11; i++) if (m[py][px + i] !== p[i]) { ok = false; break; }
        if (ok) result += 40;
        ok = true;
        for (var i2 = 0; i2 < 11; i2++) if (m[px + i2][py] !== p[i2]) { ok = false; break; }
        if (ok) result += 40;
      }
    }
    /* Règle 4 : équilibre sombre/clair */
    var dark = 0;
    for (var yy = 0; yy < size; yy++) for (var xx = 0; xx < size; xx++) if (m[yy][xx]) dark++;
    var total = size * size;
    var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += k * 10;
    return result;
  }

  var bestEcl = null, bestVer = 0, bestMask = 0;
  function matrix(text) {
    var best = null, bestPenalty = Infinity;
    for (var ecl = 0; ecl < 2; ecl++) {
      var level = ecl === 0 ? 'L' : 'M';
      for (var ver = 1; ver <= 10; ver++) {
        var cw = encodeCodewords(text, ver, level);
        if (!cw) continue;
        var ctx = drawFunction(ver);
        var size = ctx.size;
        /* Placement en zigzag */
        var i = 0;
        for (var right = size - 1; right >= 1; right -= 2) {
          if (right === 6) right = 5;
          for (var vert = 0; vert < size; vert++) {
            for (var j = 0; j < 2; j++) {
              var x = right - j, upward = ((right + 1) & 2) === 0, y = upward ? size - 1 - vert : vert;
              if (!ctx.isFunction[y][x] && i < cw.length * 8) {
                ctx.modules[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
                i++;
              }
            }
          }
        }
        for (var mask = 0; mask < 8; mask++) {
          var trial = [];
          for (var r = 0; r < size; r++) {
            trial.push(new Array(size));
            for (var c = 0; c < size; c++) trial[r][c] = ctx.modules[r][c];
          }
          var trialCtx = { size: size, modules: trial, isFunction: ctx.isFunction, setFunction: function (x, y, d) { trial[y][x] = d; } };
          for (var my = 0; my < size; my++) for (var mx = 0; mx < size; mx++) {
            if (!ctx.isFunction[my][mx] && applyMask(mask, mx, my)) trial[my][mx] = !trial[my][mx];
          }
          drawFormat(trialCtx, mask, level);
          var p = penalty(trial, size);
          if (p < bestPenalty) { bestPenalty = p; best = trial; bestMask = mask; bestEcl = level; bestVer = ver; }
        }
        break; /* la première version qui suffit est la plus petite */
      }
      if (best) break;
    }
    return best;
  }

  window.DJQR_INFO = function () { return { ecl: bestEcl, ver: bestVer, mask: bestMask }; };

  function draw(canvas, text, opts) {
    opts = opts || {};
    var m = matrix(text);
    if (!m) return false;
    var size = m.length, margin = opts.margin != null ? opts.margin : 2, scale = opts.scale || 4;
    canvas.width = (size + margin * 2) * scale;
    canvas.height = (size + margin * 2) * scale;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = opts.light || '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = opts.dark || '#121212';
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      if (m[y][x]) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
    }
    return true;
  }

  window.DJQR = { matrix: matrix, draw: draw };
})();
