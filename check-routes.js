const http = require('http');
http.get('http://localhost:3000/routes', (res) => {
  let data = '';
  res.on('data', c => data += c);
  res.on('end', () => {
    const d = JSON.parse(data);
    const routes = d.routes || d;
    if (Array.isArray(routes)) {
      const authRoutes = routes.filter(r => r.path.startsWith('/auth'));
      const viewRoutes = routes.filter(r => r.path.includes('views') || r.path.includes('/view'));
      console.log('Total routes:', routes.length);
      console.log('Auth routes:', authRoutes.length);
      authRoutes.slice(0,8).forEach(r => console.log('  ', r.method, r.path));
      console.log('View routes:', viewRoutes.length);
      viewRoutes.forEach(r => console.log('  ', r.method, r.path));
    } else {
      console.log('Keys:', Object.keys(d));
    }
  });
}).on('error', e => console.error(e.message));