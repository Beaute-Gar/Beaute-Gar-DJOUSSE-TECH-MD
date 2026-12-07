'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'actus',
  aliases: ['news', 'actualites'],
  category: 'assistant',
  description: DESCRIPTIONS.actus,
  execute: makeToolCommand('actus', null, false)
};
