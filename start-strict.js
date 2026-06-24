const detect = require('detect-port').default;
const { execSync } = require('child_process');

const PORT = process.env.PORT || 3000;

(async () => {
  const _port = await detect(PORT);
  if (Number(_port) !== Number(PORT)) {
    console.error(`\n[ERROR] Port ${PORT} is already in use. Please free the port and try again.\n`);
    process.exit(1);
  } else {
    // Start React app only on 3000 using npm run start:react (cross-env)
    execSync('npm run start:react', { stdio: 'inherit' });
  }
})();
