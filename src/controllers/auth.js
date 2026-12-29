// Request bodies are validated and normalized by the schemas in routes/auth.js.

const bcrypt = require('bcrypt');
const prisma = require('../config/database');
const { signToken, readToken } = require('../middleware/auth');
const { savePhoto, deletePhoto } = require('../photos');

const AVATAR_SIZE = 512;

const userFields = {
  user_id: true,
  username: true,
  first_name: true,
  last_name: true,
  email: true,
  role: true,
  graduation_year: true,
  avatar: true,
};

// The set and the clear share these, or the browser keeps the cookie. Lax: a form posted from
// another site does not carry the session.
function authCookie() {
  return {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

async function signup(req, res) {
  const { username, first_name, last_name, email, password, graduation_year } = req.body;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { username: username },
        { email: email }
      ]
    }
  });

  if (existingUser) {
    return res.status(409).json({ error: 'Username or email already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const newUser = await prisma.user.create({
    data: {
      username,
      first_name,
      last_name,
      email,
      password: hashedPassword,
      role: 'student',
      graduation_year
    }
  });

  res.cookie('auth_token', signToken(newUser.user_id, newUser.session_version), authCookie());

  res.status(201).json({
    message: 'Account created successfully',
    user: {
      user_id: newUser.user_id,
      username: newUser.username,
      first_name: newUser.first_name,
      last_name: newUser.last_name,
      email: newUser.email,
      role: newUser.role,
      graduation_year: newUser.graduation_year
    }
  });
}

async function login(req, res) {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  res.cookie('auth_token', signToken(user.user_id, user.session_version), authCookie());

  res.json({
    message: 'Login successful',
    user: {
      user_id: user.user_id,
      username: user.username,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      role: user.role,
      graduation_year: user.graduation_year
    }
  });
}

// Ends the session everywhere: a copy of the token taken before would otherwise work until it expires.
// Only a token that is still current moves the version on, so a stale one or a second logout at the
// same moment changes nothing. 200 whatever the cookie holds: the interface takes a failed logout as
// still signed in.
async function logout(req, res) {
  const session = readToken(req.cookies.auth_token);
  if (session) {
    await prisma.user.updateMany({
      where: { user_id: session.userId, session_version: session.ver },
      data: { session_version: { increment: 1 } },
    });
  }
  res.clearCookie('auth_token', authCookie());
  res.json({ message: 'Logged out successfully' });
}

async function getCurrentUser(req, res) {
  const user = await prisma.user.findUnique({
    where: { user_id: req.userId },
    select: userFields,
  });

  res.json({ user });
}

async function updateProfile(req, res) {
  const userId = req.userId;

  if (req.body.username !== undefined) {
    const taken = await prisma.user.findFirst({
      where: {
        username: req.body.username,
        user_id: { not: userId },
      },
    });
    if (taken) {
      return res.status(409).json({ error: 'Username already taken' });
    }
  }

  const user = await prisma.user.update({
    where: { user_id: userId },
    data: req.body,
    select: userFields,
  });

  res.json({ message: 'Profile updated', user });
}

async function setAvatar(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'Photo is required' });
  }

  const avatar = await savePhoto(req.file.buffer, { maxSize: AVATAR_SIZE });
  return changeAvatar(req, res, avatar);
}

function removeAvatar(req, res) {
  return changeAvatar(req, res, null);
}

// Writes only if the avatar is still the one read here: of two racing changes, the loser gets P2025,
// removes the files it wrote and is asked to retry, so no pair is left without a row.
async function changeAvatar(req, res, avatar) {
  const { avatar: old } = await prisma.user.findUnique({ where: { user_id: req.userId }, select: { avatar: true } });

  let user;
  try {
    user = await prisma.user.update({
      where: { user_id: req.userId, avatar: old },
      data: { avatar },
      select: userFields,
    });
  } catch (err) {
    if (avatar) await deletePhoto(avatar);
    if (err.code === 'P2025') {
      return res.status(409).json({ error: 'Try again.' });
    }
    throw err;
  }

  if (old) await deletePhoto(old);
  return res.json({ user });
}

async function changePassword(req, res) {
  const { current_password, new_password } = req.body;

  const record = await prisma.user.findUnique({
    where: { user_id: req.userId },
    select: { password: true },
  });

  const valid = await bcrypt.compare(current_password, record.password);
  if (!valid) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  // Writes only if the hash is still the one checked: of two racing changes, the loser gets P2025 and
  // no cookie, since the winner has ended this session.
  const hashed = await bcrypt.hash(new_password, 10);
  let user;
  try {
    user = await prisma.user.update({
      where: { user_id: req.userId, password: record.password },
      data: { password: hashed, session_version: { increment: 1 } },
      select: { session_version: true },
    });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(409).json({ error: 'Try again.' });
    }
    throw err;
  }

  res.cookie('auth_token', signToken(req.userId, user.session_version), authCookie());
  res.json({ message: 'Password updated successfully' });
}

module.exports = {
  signup,
  login,
  logout,
  getCurrentUser,
  updateProfile,
  setAvatar,
  removeAvatar,
  changePassword,
};
