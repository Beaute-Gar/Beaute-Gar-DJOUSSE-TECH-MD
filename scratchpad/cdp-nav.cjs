// Usage: node cdp-nav.cjs <b64:openSel> <b64:clickSel>
// Opens clickSel menu then clicks the item matching clickSel (first match).
const http = require('http'), crypto = require('crypto'), net = require('net');
const sels = process.argv.slice(2).map(a => Buffer.from(a, 'base64').toString('utf8'));
http.get('http://localhost:9222/json', res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    const p = JSON.parse(d).find(x => x.type === 'page');
    const u = new URL(p.webSocketDebuggerUrl);
    const sock = net.connect(9222, 'localhost');
    let buf = Buffer.alloc(0), hs = false, step = 0, root = null, results = [];
    const key = crypto.randomBytes(16).toString('base64');
    const send = obj => {
      const s = JSON.stringify(obj);
      const pl = Buffer.from(s); const mask = crypto.randomBytes(4);
      const h = Buffer.from([0x81, 0x80 | pl.length]);
      sock.write(Buffer.concat([h, mask, Buffer.from(pl.map((b, j) => b ^ mask[j % 4]))]));
    };
    const clickAt = (x, y, id) => {
      send({ id, method: 'Input.dispatchMouseEvent', params: { type: 'mousePressed', x, y, button: 'left', clickCount: 1, pointerType: 'touch' } });
      setTimeout(() => send({ id: id + 100, method: 'Input.dispatchMouseEvent', params: { type: 'mouseReleased', x, y, button: 'left', clickCount: 1, pointerType: 'touch' } }), 150);
    };
    sock.on('connect', () => sock.write('GET ' + u.pathname + ' HTTP/1.1\r\nHost: localhost:9222\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + key + '\r\nSec-WebSocket-Version: 13\r\n\r\n'));
    sock.on('data', c => {
      buf = Buffer.concat([buf, c]);
      if (!hs) {
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) return;
        buf = buf.slice(i + 4); hs = true;
        send({ id: 1, method: 'DOM.getDocument' });
      }
      for (; ;) {
        if (buf.length < 2) break;
        let len = buf[1] & 127, off = 2;
        if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) break;
        const msg = JSON.parse(buf.slice(off, off + len).toString());
        buf = buf.slice(off + len);
        const id = msg.id || 0;
        if (id === 1) {
          root = msg.result.root.nodeId;
          send({ id: 2, method: 'DOM.querySelectorAll', params: { nodeId: root, selector: sels[0] } });
        } else if (id === 2) {
          if (!msg.result.nodeIds.length) { console.log('NOT FOUND:', sels[0]); process.exit(1); }
          send({ id: 3, method: 'DOM.getBoxModel', params: { nodeId: msg.result.nodeIds[0] } });
        } else if (id === 3) {
          const q = String(msg.result.model.content).split(",").map(Number);
          const x = (q[0] + q[4]) / 2, y = (q[1] + q[5]) / 2;
          console.log('click1 at', Math.round(x), Math.round(y));
          clickAt(x, y, 4);
          setTimeout(() => {
            send({ id: 5, method: 'DOM.getDocument' });
          }, 600);
        } else if (id === 5) {
          root = msg.result.root.nodeId;
          send({ id: 6, method: 'DOM.querySelectorAll', params: { nodeId: root, selector: sels[1] } });
        } else if (id === 6) {
          if (!msg.result.nodeIds.length) { console.log('NOT FOUND2:', sels[1]); process.exit(1); }
          send({ id: 7, method: 'DOM.getBoxModel', params: { nodeId: msg.result.nodeIds[0] } });
        } else if (id === 7) {
          const q = String(msg.result.model.content).split(",").map(Number);
          const x = (q[0] + q[4]) / 2, y = (q[1] + q[5]) / 2;
          console.log('click2 at', Math.round(x), Math.round(y));
          clickAt(x, y, 8);
          setTimeout(() => { console.log('DONE'); process.exit(0); }, 900);
        } else if (msg.error) {
          console.log('ERR', JSON.stringify(msg.error).slice(0, 300));
        }
      }
    });
    setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 60000);
  });
});
