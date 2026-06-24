const jwt = require('jsonwebtoken');
const token = jwt.sign({
  id: 'ccfe1ca0-c9c5-4a55-8875-7e758184d03f',
  email: 'behrad.bru.far@gmail.com',
  role: 'admin'
}, 'A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024');
console.log(token);
