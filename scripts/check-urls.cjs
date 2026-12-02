'use strict';

const https = require('https');

const urls = [
  'https://djoussetech.com',
  'https://djoussetech.com/politique.html',
  'https://djoussetech.com/conditions-generales.html'
];

function check(url) {
  return new Promise((resolve) => {
    https.get(url, (res) => {
      resolve({ url, status: res.statusCode });
    }).on('error', (err) => {
      resolve({ url, error: err.message });
    });
  });
}

async function run() {
  console.log('Vérification des URLs officielles...');
  for (const u of urls) {
    const r = await check(u);
    console.log(r);
  }
}

run();
