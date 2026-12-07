'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'oublier',
  aliases: ['forget'],
  category: 'assistant',
  description: DESCRIPTIONS.oublier,
  execute: makeToolCommand('oublier', null, true)
};
