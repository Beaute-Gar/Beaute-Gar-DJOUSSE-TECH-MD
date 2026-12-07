'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'image',
  aliases: ['img'],
  category: 'assistant',
  description: DESCRIPTIONS.image,
  execute: makeToolCommand('image', null, true)
};
