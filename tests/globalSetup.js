const { execSync } = require('child_process');

module.exports = () => {
  require('./env');
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
};
