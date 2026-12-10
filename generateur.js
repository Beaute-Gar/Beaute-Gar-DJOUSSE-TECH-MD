// Générateur de clés d'activation hors ligne (Node 18+). Garde-le pour toi.
//   node generateur.js init            (une seule fois)
//   node generateur.js DTM-XXXX-XXXX-XXXX   (tirets optionnels à la saisie)
//   node generateur.js                 (mode interactif : saisie guidée)
//   node generateur.js lot <fichier>        (un DTM par ligne → <fichier>-codes.txt)
//   node generateur.js signer <fichier>     (produit <fichier>.sig, ex. activation.sig)
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const priv = path.join(__dirname, 'private.pem'), pub = path.join(__dirname, 'public.pem');
const rawArg = (process.argv[2] || '').trim();
const arg = rawArg.toUpperCase();

function normalizeDtm(s) {
  const t = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^DTM[2-9A-HJKMNP-Z]{12}$/.test(t)) return null;
  return t.slice(0, 3) + '-' + t.slice(3, 7) + '-' + t.slice(7, 11) + '-' + t.slice(11, 15);
}
function signedCode(dtm) {
  return crypto.sign(null, Buffer.from('DTM1|' + dtm), fs.readFileSync(priv)).toString('base64url');
}
function signDtm(dtm) {
  console.log(signedCode(dtm));
}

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
} else if (arg === 'LOT') {
  const file = process.argv[3];
  if (!file) { console.error('Usage: node generateur.js lot <fichier>'); process.exit(1); }
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  const out = []; let okN = 0, koN = 0;
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const dtm = normalizeDtm(t);
    if (!dtm) { koN++; out.push(t + ' -> ERREUR format'); continue; }
    okN++; out.push(dtm + ' -> ' + signedCode(dtm));
  }
  const outFile = path.join(path.dirname(path.resolve(file)), path.parse(file).name + '-codes.txt');
  fs.writeFileSync(outFile, out.join('\n') + '\n');
  console.log('Lot terminé: ' + okN + ' codes, ' + koN + ' erreurs -> ' + outFile);
} else if (arg) {
  const dtm = normalizeDtm(rawArg);
  if (!dtm) { console.error('Code appareil invalide (format attendu: DTM-XXXX-XXXX-XXXX)'); process.exit(1); }
  signDtm(dtm);
} else {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
  rl.question('Code appareil (tirets optionnels) : ', (answer) => {
    rl.close();
    const dtm = normalizeDtm(answer);
    if (!dtm) { console.error('Code appareil invalide (format attendu: DTM-XXXX-XXXX-XXXX)'); process.exit(1); }
    signDtm(dtm);
  });
}
