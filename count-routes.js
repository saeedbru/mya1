const fs = require('fs');
const content = fs.readFileSync('F:\\mya1\\backend-new\\api-gateway\\src\\config\\routes.config.ts', 'utf8');
const matches = content.match(/^\s*path:/gm);
console.log('Source route count:', matches ? matches.length : 0);

const distContent = fs.readFileSync('F:\\mya1\\backend-new\\api-gateway\\dist\\config\\routes.config.js', 'utf8');
const distMatches = distContent.match(/^\s*path:/gm);
console.log('Dist route count:', distMatches ? distMatches.length : 0);

// Check if dist has the views routes
console.log('Dist has projects views:', distContent.includes("'/api/v1/projects/:id/views'"));
console.log('Dist has activities views:', distContent.includes("'/api/v1/activities/:id/views'"));