const http = require('http');

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, 'http://localhost:3000');
    const options = { method, hostname: url.hostname, port: url.port, pathname: url.pathname, headers: { 'Content-Type': 'application/json' } };
    const r = http.request(options, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
    if (body) { r.write(body); }
    r.end();
  });
}

(async () => {
  // Test various paths through gateway
  const tests = [
    ['/auth/captcha', 'GET'],
    ['/auth/login', 'POST'],
    ['/health', 'GET'],
    ['/api/v1/projects', 'GET'],
    ['/api/v1/projects/abc/views', 'POST'],
  ];
  for (const [path, method] of tests) {
    const r = await req(method, path, '{}');
    console.log(`${method} ${path} => ${r.status} ${r.body.substring(0, 120)}`);
  }
})().catch(e => console.error(e));