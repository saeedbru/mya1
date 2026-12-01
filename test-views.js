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

async function getAuthToken(email, password) {
  const cap = await req('GET', '/auth/captcha', null, null, 3001);
  const captchaId = cap.headers['x-captcha-id'];
  const code = execSync(`docker exec a1-redis redis-cli GET "captcha:${captchaId}"`).toString().trim();
  const loginRes = await req('POST', '/auth/login', JSON.stringify({ email, password, captchaId, captchaCode: code }), null, 3001);
  if (loginRes.status === 200) return JSON.parse(loginRes.body).access_token;
  throw new Error('Login failed: ' + loginRes.body);
}

(async () => {
  const token = await getAuthToken('user@a1platform.com', 'User@123');
  console.log('Logged in as user');

  // Test activities
  const actRes = await req('GET', '/api/v1/activities?limit=2', null, token, 3000);
  const activities = JSON.parse(actRes.body);
  console.log('Activities:', activities.map(a => ({ id: a.id, title: a.title || a.name, views: a.views })));

  for (const act of activities) {
    const detailRes = await req('GET', `/api/v1/activities/${act.id}`, null, token, 3000);
    const detail = JSON.parse(detailRes.body);
    console.log(`\nActivity ${act.id} views:`, detail.views);

    const gwView = await req('POST', `/api/v1/activities/${act.id}/views`, '{}', token, 3000);
    console.log(`  View POST:`, gwView.status, gwView.body);
    
    const detailRes2 = await req('GET', `/api/v1/activities/${act.id}`, null, token, 3000);
    const detail2 = JSON.parse(detailRes2.body);
    console.log(`  Views after:`, detail2.views);
  }

  // Test resources
  const resRes = await req('GET', '/api/v1/resources?limit=2', null, token, 3000);
  const resources = JSON.parse(resRes.body);
  console.log('\nResources:', resources.map(r => ({ id: r.id, title: r.title || r.name, views: r.views })));

  for (const res of resources) {
    const detailRes = await req('GET', `/api/v1/resources/${res.id}`, null, token, 3000);
    const detail = JSON.parse(detailRes.body);
    console.log(`\nResource ${res.id} views:`, detail.views);

    const gwView = await req('POST', `/api/v1/resources/${res.id}/view`, '{}', token, 3000);
    console.log(`  View POST:`, gwView.status, gwView.body);
    
    const detailRes2 = await req('GET', `/api/v1/resources/${res.id}`, null, token, 3000);
    const detail2 = JSON.parse(detailRes2.body);
    console.log(`  Views after:`, detail2.views);
  }
})().catch(e => console.error('Error:', e.message));