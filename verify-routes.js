const fs = require('fs');
const content = fs.readFileSync('F:\\mya1\\backend-new\\api-gateway\\src\\config\\routes.config.ts', 'utf8');
const lines = content.split('\n');
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('/view') && lines[i].includes('resource')) {
    for (let j = Math.max(0, i-2); j <= Math.min(lines.length-1, i+6); j++) {
      console.log(`${j+1}: ${lines[j]}`);
    }
    console.log('---');
  }
}