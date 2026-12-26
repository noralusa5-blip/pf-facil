// Optional regeneration of the three checked-in alert icons.
const sharp=require('sharp'),path=require('node:path');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">'+
'<rect x="1" y="1" width="126" height="126" rx="32" fill="#006367"/>'+
'<path fill="#ffffff" d="M58 27a6 6 0 0 1 12 0v3c15 3 24 14 24 31v7c0 12 12 16 12 22 0 3-3 5-6 5H28c-3 0-6-2-6-5 0-6 12-10 12-22v-7c0-17 9-28 24-31z"/>'+
'<path fill="#ffda81" d="M52 101h24a12 12 0 0 1-24 0"/>'+
'<circle cx="94" cy="34" r="16" stroke="#006367" stroke-width="6" fill="#ffda81"/></svg>';
Promise.all([16,48,128].map(n=>sharp(Buffer.from(svg)).resize(n).png()
  .toFile(path.resolve(__dirname,'..','alerts','icon'+n+'.png')))).catch(e=>{console.error(e);process.exitCode=1});
