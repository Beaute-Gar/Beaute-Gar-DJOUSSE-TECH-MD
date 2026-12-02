'use strict';

const https = require('https');

const urls = [
  'https://beaute-gar-djousse-tech-md-web.vercel.app/',
  'https://beaute-gar-djousse-tech-md-web.vercel.app/politique-de-confidentialite.html',
  'https://beaute-gar-djousse-tech-md-web.vercel.app/conditions-generales.html',
  'https://beaute-gar-djousse-tech-md-web.vercel.app/politique.html',
  'https://beaute-gar-djousse-tech-md-web.vercel.app/mentions-legales.html'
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
  console.log('Vérification des liens Vercel du site officiel...');
  for (const u of urls) {
    const r = await check(u);
    console.log(r);
  }
}

run();
