// Usage: node cdp-touch.cjs <x> <y>  (CSS px)  — real touch events
const http = require('http'), crypto = require('crypto'), net = require('net');
const x = Number(process.argv[2]), y = Number(process.argv[3]);
http.get('http://localhost:9222/json', res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    const p = JSON.parse(d).find(x2 => x2.type === 'page');
    const u = new URL(p.webSocketDebuggerUrl);
    const sock = net.connect(9222, 'localhost');
    let buf = Buffer.alloc(0), hs = false;
    const key = crypto.randomBytes(16).toString('base64');
    const send = obj => {
      const s = JSON.stringify(obj);
      const pl = Buffer.from(s); const mask = crypto.randomBytes(4);
      const h = Buffer.from([0x81, 0x80 | pl.length]);
      sock.write(Buffer.concat([h, mask, Buffer.from(pl.map((b, j) => b ^ mask[j % 4]))]));
    };
    sock.on('connect', () => sock.write('GET ' + u.pathname + ' HTTP/1.1\r\nHost: localhost:9222\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + key + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
    sock.on('data', c => {
      buf = Buffer.concat([buf, c]);
      if (!hs) {
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        buf = buf.slice(i + 4); hs = true;
        const pt = { x, y, id: 1 };
        send({ id: 1, method: 'Input.dispatchTouchEvent', params: { type: 'touchStart', touchPoints: [pt] } });
        setTimeout(() => send({ id: 2, method: 'Input.dispatchTouchEvent', params: { type: 'touchEnd', touchPoints: [] } }), 120);
        setTimeout(() => { console.log('TOUCHED', x, y); process.exit(0); }, 500);
      }
    });
    setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 8000);
  });
});
