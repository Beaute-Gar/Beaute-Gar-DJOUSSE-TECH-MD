'use strict';
const { makeToolCommand, DESCRIPTIONS } = require('./_factory');

module.exports = {
  name: 'meteo',
  aliases: ['weather', 'temps'],
  category: 'assistant',
  description: DESCRIPTIONS.meteo,
  execute: makeToolCommand('meteo', null, true)
};
