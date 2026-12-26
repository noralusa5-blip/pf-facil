const fs=require('node:fs'),path=require('node:path');
const sharp=require('sharp');
const source=path.dirname(require.resolve('qrcode-terminal/package.json'));
const vendor=path.join(source,'vendor','QRCode');
const bundle=fs.readdirSync(vendor).filter(f=>f.endsWith('.js')).map(f=>{
  const body=fs.readFileSync(path.join(vendor,f),'utf8').replace(/\r/g,'');
  return JSON.stringify('./'+path.basename(f,'.js'))+':function(require,module){\n'+body+'\n}';
});
fs.writeFileSync('extension/qr.js','// Adapted for local extension use from qrcode-terminal 0.12.0. See THIRD_PARTY.txt\n'+
  'globalThis.QRCode=(()=>{const lib={'+bundle.join(',\n')+'};const cache={};function load(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};lib[id](load,m);return m.exports}return load("./index")})();\n');
fs.writeFileSync('extension/THIRD_PARTY.txt','QRCode for JavaScript (c) 2009 Kazuhiko Arase · MIT\nBundled from qrcode-terminal 0.12.0 (Gord Tanner and contributors), modified module wrapper.\nhttps://github.com/gtanner/qrcode-terminal\n\n'+fs.readFileSync('LICENSE','utf8').replace('Copyright (c) 2026 PF Fácil contributors','Copyright (c) 2009 Kazuhiko Arase')+'\n'+fs.readFileSync(path.join(source,'LICENSE'),'utf8'));
const svg='<svg width="128" height="128" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="126" height="126" rx="31" fill="#095444"/><g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><rect x="24" y="31" width="80" height="74" rx="12"/><path d="M45 20v20m38-20v20M26 52h76"/><path stroke="#d7f590" d="M45 77l12 11 25-24"/></g></svg>';
Promise.all([16,48,128].map(n=>sharp(Buffer.from(svg)).resize(n).png().toFile('extension/icon'+n+'.png')));
