'use strict';

/* Test du wrapper FFmpegKit sans Android :
   on simule le binding natif `nativeBridge` et on vérifie
   le démarrage asynchrone, l'attente et les erreurs. */

const assert = require('assert');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WRAPPER = path.join(ROOT, 'www', 'nodejs', 'lib', 'ffmpeg-wrapper.js');

process.env.MOBILE = '1';

let statusCalls = 0;
const fakeBinding = {
  runFfmpeg(json) {
    const args = JSON.parse(json);
    assert.deepStrictEqual(args, ['-i', 'in.mp4', 'out.mp3']);
    return JSON.stringify({ ok: true, id: 42 });
  },
  ffmpegStatus(id) {
    assert.strictEqual(id, '42');
    statusCalls += 1;
    if (statusCalls < 2) return JSON.stringify({ ok: true, done: false });
    return JSON.stringify({
      ok: true,
      done: true,
      success: true,
      code: 0,
      output: 'conversion terminee',
      error: ''
    });
  }
};

const originalLinkedBinding = process._linkedBinding;
process._linkedBinding = function (name) {
  if (name === 'nativeBridge') return fakeBinding;
  return originalLinkedBinding.call(process, name);
};

(async function main() {
  const wrapper = require(WRAPPER);

  assert.strictEqual(wrapper.getFfmpegPath(), wrapper.NATIVE_FFMPEG, 'chemin natif non detecte');

  const output = await wrapper.runFfmpeg(['-i', 'in.mp4', 'out.mp3'], 5000);
  assert.strictEqual(output, 'conversion terminee');
  assert.ok(statusCalls >= 2, 'le statut natif n a pas ete interroge');

  const failingBinding = {
    runFfmpeg() { return JSON.stringify({ ok: true, id: 7 }); },
    ffmpegStatus() {
      return JSON.stringify({
        ok: true, done: true, success: false, code: 1,
        output: 'Invalid data found when processing input', error: 'Invalid data'
      });
    }
  };
  process._linkedBinding = function (name) {
    if (name === 'nativeBridge') return failingBinding;
    return originalLinkedBinding.call(process, name);
  };

  // Le cache du binding est interne : on recharge le module dans un nouveau contexte.
  delete require.cache[require.resolve(WRAPPER)];
  const wrapper2 = require(WRAPPER);
  await assert.rejects(
    () => wrapper2.runFfmpeg(['-bad'], 2000),
    /ffmpeg code 1:/
  );

  console.log('FFMPEG_WRAPPER_OK');
})().catch((e) => {
  console.error('FFMPEG_WRAPPER_KO', e);
  process.exitCode = 1;
});
