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
  // Step 1: Get captcha
  const cap = await req('GET', '/auth/captcha', null, null, 3001);
  const captchaId = cap.headers['x-captcha-id'];
  console.log('Captcha ID:', captchaId);

  // Step 2: Read ALL captcha keys from redis
  const allKeys = execSync('docker exec a1-redis redis-cli KEYS "captcha:*"').toString().trim();
  console.log('All redis captcha keys:', allKeys);
  
  // Step 3: Try to read the code for our specific captcha
  try {
    const code = execSync(`docker exec a1-redis redis-cli GET "captcha:${captchaId}"`).toString().trim();
    console.log('Captcha code for our ID:', code);
    
    // Step 4: Login
    const loginRes = await req('POST', '/auth/login', JSON.stringify({ email: 'user@a1platform.com', password: 'password123', captchaId, captchaCode: code }), null, 3001);
    console.log('Login:', loginRes.status, loginRes.body);
  } catch(e) {
    console.error('Redis error:', e.message);
  }
})().catch(e => console.error('Error:', e.message));