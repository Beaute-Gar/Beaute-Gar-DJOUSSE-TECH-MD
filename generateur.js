// Générateur de clés d'activation hors ligne (Node 18+). Garde-le pour toi.
//   node generateur.js init            (une seule fois)
//   node generateur.js DTM-XXXX-XXXX
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const priv = path.join(__dirname, 'private.pem'), pub = path.join(__dirname, 'public.pem');
const arg = (process.argv[2] || '').trim().toUpperCase();

if (arg === 'INIT') {
  if (fs.existsSync(priv)) { console.error('Les clés existent déjà'); process.exit(1); }
  const k = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  fs.writeFileSync(priv, k.privateKey, { mode: 0o600 });
  fs.writeFileSync(pub, k.publicKey);
  console.log(k.publicKey);
} else if (arg === 'SIGNER') {
  const file = process.argv[3];
  if (!file) { console.error('Usage: node generateur.js signer <fichier>'); process.exit(1); }
  const data = fs.readFileSync(file);
  const sig = crypto.sign(null, data, fs.readFileSync(priv)).toString('base64url');
  const out = path.join(path.dirname(path.resolve(file)), path.parse(file).name + '.sig');
  fs.writeFileSync(out, sig + '\n');
  console.log('Signature écrite: ' + out);
} else if (/^DTM(-[2-9A-HJKMNP-Z]{4}){2}$/.test(arg)) {
  console.log(crypto.sign(null, Buffer.from('DTM1|' + arg), fs.readFileSync(priv)).toString('base64url'));
} else {
  console.error('Code appareil invalide');
  process.exit(1);
}
