const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/database');

async function resetDb() {
  const database = new URL(process.env.DATABASE_URL).pathname.slice(1);
  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to empty ${database}: not a test database`);
  }
  await prisma.$executeRawUnsafe(
    'TRUNCATE users, traditions, tags, tradition_submissions, tradition_suggestions, feedback, notifications RESTART IDENTITY CASCADE'
  );
}

async function loginAs(role, password = 'password123') {
  const user = await prisma.user.create({
    data: {
      username: role,
      first_name: 'Test',
      last_name: 'User',
      email: `${role}@charlotte.edu`,
      password: await bcrypt.hash(password, 10),
      role,
      graduation_year: new Date().getFullYear() + 2,
    },
  });

  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: user.email, password }).expect(200);
  return agent;
}

module.exports = { resetDb, loginAs };
