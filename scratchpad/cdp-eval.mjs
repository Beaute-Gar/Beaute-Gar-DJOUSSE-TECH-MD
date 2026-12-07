// Usage: node cdp-eval.mjs "<expression>"
import http from 'http';
import crypto from 'crypto';

const expr = process.argv[2] || 'document.title';
const wsUrl = await new Promise((resolve, reject) => {
  http.get('http://localhost:9222/json', res => {
    let d = '';
    res.on('data', c => d += c);
    res.on('end', () => {
      const pages = JSON.parse(d).filter(p => p.type === 'page');
      resolve(pages[0].webSocketDebuggerUrl);
    });
  }).on('error', reject);
});

const key = crypto.randomBytes(16).toString('base64');
const guid = crypto.randomUUID().replace(/-/g, '');
const raw = `GET ${wsUrl.pathname} HTTP/1.1\r\nHost: localhost:9222\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`;

const net = await import('net');
const sock = net.connect(9222, 'localhost');
let handshaken = false;
let buf = Buffer.alloc(0);
const pending = new Map();
let msgId = 0;

function encodeFrame(str) {
  const payload = Buffer.from(str, 'utf8');
  const mask = crypto.randomBytes(4);
  let header;
  if (payload.length < 126) header = Buffer.from([0x81, 0x80 | payload.length]);
  else if (payload.length < 65536) { header = Buffer.alloc(4); header[0]=0x81; header[1]=0x80|126; header.writeUInt16BE(payload.length,2); }
  else { header = Buffer.alloc(10); header[0]=0x81; header[1]=0x80|127; header.writeBigUInt64BE(BigInt(payload.length),2); }
  const masked = Buffer.from(payload.map((b,i)=>b^mask[i%4]));
  return Buffer.concat([header, mask, masked]);
}

function send(obj) {
  sock.write(encodeFrame(JSON.stringify(obj)));
}

sock.on('data', chunk => {
  buf = Buffer.concat([buf, chunk]);
  if (!handshaken) {
    const idx = buf.indexOf('\r\n\r\n');
    if (idx === -1) return;
    buf = buf.slice(idx + 4);
    handshaken = true;
    send({ id: ++msgId, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } });
  }
  while (true) {
    if (buf.length < 2) return;
    let len = buf[1] & 0x7f, off = 2;
    if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (buf.length < off + len) return;
    const text = buf.slice(off, off + len).toString('utf8');
    buf = buf.slice(off + len);
    try {
      const msg = JSON.parse(text);
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    } catch {}
  }
});

const result = await new Promise((resolve) => {
  pending.set(1, resolve);
  setTimeout(() => resolve({ timeout: true }), 15000);
});
console.log(JSON.stringify(result.result ?? result, null, 2).slice(0, 4000));
sock.end();
process.exit(0);
