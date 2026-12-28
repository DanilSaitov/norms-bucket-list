const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = () => {
  require('./env');
  const uploads = path.dirname(require('../src/photos').PHOTOS_DIR);
  if (!uploads.startsWith(os.tmpdir())) {
    throw new Error(`Refusing to delete ${uploads}: not a temporary folder`);
  }
  fs.rmSync(uploads, { recursive: true, force: true });
};
