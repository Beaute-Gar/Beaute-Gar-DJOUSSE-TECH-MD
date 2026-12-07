'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'resume',
  aliases: ['resumer', 'résume'],
  category: 'assistant',
  description: DESCRIPTIONS.resume,
  execute: makeToolCommand('resume', null, true)
};
