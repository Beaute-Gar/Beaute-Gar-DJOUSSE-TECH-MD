'use strict';
const config = require('../config/config');
const db = require('../lib/database');
const { phoneOf, pretty } = require('../lib/phone');

async function handleGroupJoin(sock, update) {
  const { id, participants, action } = update;
  const settings = db.getSetting(`protection_${id}`, {});
  if (settings.welcome === false) return;

  let groupMetadata;
  try { groupMetadata = await sock.groupMetadata(id); } catch (e) { return; }

  for (const participant of (participants || [])) {
    const jid = typeof participant === 'string' ? participant : participant.id;
    if (!jid) continue;
    const phone = phoneOf(sock, groupMetadata, jid, participant && participant.phoneNumber, participant && participant.pn, participant && participant.lid);
    const label = pretty(phone || jid);
    const phoneDigits = (phone || String(jid).split('@')[0].split(':')[0]);
    const memberCount = (groupMetadata.participants || []).length;
    const subject = String(groupMetadata.subject || 'le groupe').replace(/\s+/g, ' ').trim();

    try {
      if (action === 'add') {
        const text = [
          '╭┄┄『 BIENVENUE 』┄❍',
          '│',
          `│✦ Membre : @${phoneDigits}`,
          `│✦ Groupe : ${subject}`,
          `│✦ Membres : ${memberCount}`,
          '│✦ Aide : Tape .menu',
          '│',
          '╰┄┄┄┄┄┄┄┄┄┄┄┄⪼'
        ].join('\n');
        await sock.sendMessage(id, { text, mentions: [jid] });
      } else if (action === 'remove') {
        const text = [
          '╭┄┄『 AU REVOIR 』┄❍',
          '│',
          `│✦ Membre : @${phoneDigits}`,
          `│✦ Groupe : ${subject}`,
          `│✦ Membres : ${Math.max(0, memberCount)}`,
          '│✦ Statut : A quitté le groupe',
          '│',
          '╰┄┄┄┄┄┄┄┄┄┄┄┄⪼'
        ].join('\n');
        await sock.sendMessage(id, { text, mentions: [jid] });
      }
    } catch (error) {
      console.error(`[WELCOME ERROR] ${jid}:`, error.message);
    }
  }
}

module.exports = { handleGroupJoin };
