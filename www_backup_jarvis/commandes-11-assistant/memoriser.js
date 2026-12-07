'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'memoriser',
  aliases: ['remember', 'memorise'],
  category: 'assistant',
  description: DESCRIPTIONS.memoriser,
  execute: makeToolCommand('memoriser', null, true)
};
