const http = require('http');
const { execSync } = require('child_process');

function req(method, path, body, token, port) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, `http://localhost:${port}`);
    const options = { method, hostname: url.hostname, port: url.port, path: url.pathname + url.search, headers: { 'Content-Type': 'application/json' } };
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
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
  // Step 1: Get captcha from auth service
  const cap = await req('GET', '/auth/captcha', null, null, 3001);
  const captchaId = cap.headers['x-captcha-id'];
  console.log('Captcha ID:', captchaId);

  // Step 2: Get code immediately
  const code = execSync(`docker exec a1-redis redis-cli GET "captcha:${captchaId}"`).toString().trim();
  console.log('Captcha code:', code);

  // Step 3: Login
  const loginRes = await req('POST', '/auth/login', JSON.stringify({ email: 'user@a1platform.com', password: 'User@123', captchaId, captchaCode: code }), null, 3001);
  console.log('Login status:', loginRes.status);
  console.log('Login body:', loginRes.body);
  
  // If fails, check what the backend is actually checking
  if (loginRes.status !== 200) {
    // Try with a fresh captcha
    const cap2 = await req('GET', '/auth/captcha', null, null, 3001);
    const captchaId2 = cap2.headers['x-captcha-id'];
    const code2 = execSync(`docker exec a1-redis redis-cli GET "captcha:${captchaId2}"`).toString().trim();
    console.log('--- Second attempt ---');
    console.log('Captcha ID:', captchaId2);
    console.log('Captcha code:', code2);
    const loginRes2 = await req('POST', '/auth/login', JSON.stringify({ email: 'user@a1platform.com', password: 'User@123', captchaId: captchaId2, captchaCode: code2 }), null, 3001);
    console.log('Login2 status:', loginRes2.status);
    console.log('Login2 body:', loginRes2.body);
  }
})().catch(e => console.error('Error:', e.message));