'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'traduire',
  aliases: ['translate', 'traduction'],
  category: 'assistant',
  description: DESCRIPTIONS.traduire,
  execute: makeToolCommand('traduire', null, true)
};
