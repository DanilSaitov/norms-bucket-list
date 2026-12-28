// Points the app at <dev database>_test. Read .env directly rather than process.env,
// so running this twice in one process never yields <name>_test_test.
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const { DATABASE_URL } = dotenv.parse(fs.readFileSync(path.join(__dirname, '..', '.env')));
const url = new URL(DATABASE_URL);
url.pathname += '_test';

process.env.DATABASE_URL = url.toString();
process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_QUIET = 'true';
