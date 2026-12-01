const http = require('http');

// Test raw path matching
function testFindRoute(path, method) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:3000/routes`, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        const d = JSON.parse(data);
        const routes = d.routes || d;
        const found = routes.find(r => {
          if (r.method !== method) return false;
          const routePath = r.path.replace(/:\w+/g, '[^/]+').replace('*', '.*');
          const regex = new RegExp(`^${routePath}$`);
          return regex.test(path);
        });
        resolve(found ? `${found.method} ${found.path}` : 'NOT FOUND');
      });
    }).on('error', reject);
  });
}

(async () => {
  console.log('/auth/login POST:', await testFindRoute('/auth/login', 'POST'));
  console.log('/auth/captcha GET:', await testFindRoute('/auth/captcha', 'GET'));
  console.log('/api/v1/projects/abc/views POST:', await testFindRoute('/api/v1/projects/abc/views', 'POST'));
  console.log('/api/v1/activities/abc/views POST:', await testFindRoute('/api/v1/activities/abc/views', 'POST'));
})();