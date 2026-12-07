// Usage: node cdp-eval.cjs "<expression>"
const http = require('http'), crypto = require('crypto'), net = require('net');
const expr = Buffer.from(process.argv[2] || '', 'base64').toString('utf8') || 'document.title';
http.get('http://localhost:9222/json', res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    const p = JSON.parse(d).find(x => x.type === 'page');
    const u = new URL(p.webSocketDebuggerUrl);
    const sock = net.connect(9222, 'localhost');
    let buf = Buffer.alloc(0), hs = false;
    const key = crypto.randomBytes(16).toString('base64');
    sock.on('connect', () => sock.write('GET ' + u.pathname + ' HTTP/1.1\r\nHost: localhost:9222\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + key + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
    sock.on('data', c => {
      buf = Buffer.concat([buf, c]);
      if (!hs) {
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        buf = buf.slice(i + 4); hs = true;
        const s = JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } });
        const pl = Buffer.from(s); const mask = crypto.randomBytes(4);
        const h = Buffer.from([0x81, 0x80 | pl.length]);
        sock.write(Buffer.concat([h, mask, Buffer.from(pl.map((b, j) => b ^ mask[j % 4]))]));
      }
      for (; ;) {
        if (buf.length < 2) break;
        let len = buf[1] & 127, off = 2;
        if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) break;
        const text = buf.slice(off, off + len).toString();
        buf = buf.slice(off + len);
        let msg; try { msg = JSON.parse(text); } catch { console.log('BADFRAME', text.slice(0, 200)); continue; }
        if (msg.id === 1) {
          const r = msg.result && msg.result.result ? msg.result.result : msg.result;
          console.log(typeof (r && r.value) === 'string' ? r.value : JSON.stringify(r, null, 2));
          process.exit(0);
        } else if (process.env.DBG) {
          console.log('OTHER:', text.slice(0, 200));
        }
      }
    });
    setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 60000);
  });
});
