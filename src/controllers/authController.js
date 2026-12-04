// Authentication Controller
// Handles all authentication business logic: signup, login, logout
// Request bodies are validated and normalized by the schemas in routes/authRoutes.js.

const bcrypt = require('bcrypt');
const prisma = require('../config/database');
const { signToken } = require('../middleware/auth');

function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  // In local development (http://localhost), SameSite=None without Secure is rejected by modern browsers.
  // Use Lax for dev and None+Secure for production cross-site deployments.
  return {
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
    path: '/'
  };
}

/**
 * SIGNUP - Create a new user account
 *
 * Process:
 * 1. Check if user already exists
 * 2. Hash the password with bcrypt (salt rounds = 10)
 * 3. Create user in database
 * 4. Generate JWT token
 * 5. Send token in cookie
 */
async function signup(req, res) {
  const { username, first_name, last_name, email, password, graduation_year } = req.body;

  // Check if user already exists (username or email)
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

  // Hash password with bcrypt (10 salt rounds = secure but fast)
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create user in database
  const newUser = await prisma.user.create({
    data: {
      username,
      first_name,
      last_name,
      email,
      password: hashedPassword,
      role: 'student', // Default role
      graduation_year
    }
  });

  // Send token in HTTP-only cookie (more secure than localStorage)
  res.cookie('auth_token', signToken(newUser.user_id), getAuthCookieOptions());

  // Return success (don't send password!)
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

/**
 * LOGIN - Authenticate existing user
 *
 * Process:
 * 1. Find user by email
 * 2. Compare password with stored hash using bcrypt
 * 3. Generate JWT token
 * 4. Send token in cookie
 */
async function login(req, res) {
  const { email, password } = req.body;

  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email }
  });

  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  // Compare password with hashed password in database
  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  // Send token in cookie
  res.cookie('auth_token', signToken(user.user_id), getAuthCookieOptions());

  // Return success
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

/**
 * LOGOUT - Clear authentication
 *
 * Simply clears the auth cookie
 */
function logout(req, res) {
  res.clearCookie('auth_token', {
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  });
  res.json({ message: 'Logged out successfully' });
}

/**
 * GET_CURRENT_USER - Get currently logged-in user info
 *
 * Uses the authentication middleware to verify token
 * then returns user data
 */
async function getCurrentUser(req, res) {
  try {
    // req.userId is set by authentication middleware
    const user = await prisma.user.findUnique({
      where: { user_id: req.userId },
      select: {
        user_id: true,
        username: true,
        first_name: true,
        last_name: true,
        email: true,
        role: true,
        graduation_year: true,
        profile_image_url: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });

  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
}

/**
 * PATCH_PROFILE - Update editable fields for the current user
 * Body: { first_name?, last_name?, username?, graduation_year?, profile_image_url? | null }
 */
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
    select: {
      user_id: true,
      username: true,
      first_name: true,
      last_name: true,
      email: true,
      role: true,
      graduation_year: true,
      profile_image_url: true,
    },
  });

  res.json({ message: 'Profile updated', user });
}

/**
 * CHANGE_PASSWORD - Update password for the current user
 * Body: { current_password, new_password }
 */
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

  const hashed = await bcrypt.hash(new_password, 10);
  await prisma.user.update({
    where: { user_id: req.userId },
    data: { password: hashed },
  });

  res.json({ message: 'Password updated successfully' });
}

module.exports = {
  signup,
  login,
  logout,
  getCurrentUser,
  updateProfile,
  changePassword,
};
