'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'recherche',
  aliases: ['search', 'chercher'],
  category: 'assistant',
  description: DESCRIPTIONS.recherche,
  execute: makeToolCommand('recherche', null, true)
};
