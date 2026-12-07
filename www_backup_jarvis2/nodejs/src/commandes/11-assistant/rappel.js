'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'rappel',
  aliases: ['remind', 'rappelle'],
  category: 'assistant',
  description: DESCRIPTIONS.rappel,
  execute: makeToolCommand('rappel', null, true)
};
