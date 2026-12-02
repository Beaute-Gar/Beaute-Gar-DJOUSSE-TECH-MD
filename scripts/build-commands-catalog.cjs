'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const cmdDir = path.join(root, 'www', 'nodejs', 'src', 'commandes');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.js') && !entry.name.startsWith('_')) out.push(full);
  }
  return out;
}

const commands = new Map();
const aliases = new Map();
const catalog = [];

for (const file of walk(cmdDir)) {
  try {
    const cmd = require(file);
    if (!cmd || !cmd.name || typeof cmd.execute !== 'function') continue;

    const name = cmd.name.toLowerCase();
    commands.set(name, cmd);
    (cmd.aliases || []).forEach(a => aliases.set(a.toLowerCase(), name));

    const cat = (cmd.category || 'divers').toLowerCase();
    const desc = cmd.description || ('Commande .' + name);
    const isOwner = Boolean(cmd.ownerOnly || cat === 'owner');

    let status = 'dispo';
    let statusText = 'Disponible (Local)';
    if (isOwner) {
      status = 'owner';
      statusText = 'Réservé au propriétaire';
    }

    catalog.push({
      name: '.' + name,
      cat: cat,
      desc: desc,
      status: status,
      statusText: statusText
    });
  } catch (err) {
    // ignore
  }
}

catalog.sort((a, b) => a.name.localeCompare(b.name));

console.log('Commandes chargées (registre) :', commands.size);
console.log('Alias enregistrés :', aliases.size);

const outPath = path.join(root, 'www', 'js', 'commands-catalog.js');
const jsContent = '/* Catalogue réel des commandes scannées au build */\nwindow.DJS_CATALOG = ' + JSON.stringify(catalog, null, 2) + ';\nwindow.DJS_STATS = { commands: ' + commands.size + ', aliases: ' + aliases.size + ' };\n';
fs.writeFileSync(outPath, jsContent, 'utf8');
console.log('Fichier écrit :', outPath);
