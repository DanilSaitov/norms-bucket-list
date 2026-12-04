// Authentication Routes
// Defines all authentication API endpoints

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { loginLimiter, signupLimiter } = require('../middleware/rateLimits');

const username = z.string({ error: 'Username is required' })
  .trim()
  .toLowerCase()
  .regex(/^\w{3,15}$/, 'Username must be 3–15 letters, digits or underscores');
const firstName = z.string({ error: 'First name is required' })
  .trim()
  .min(1, 'First name must be 1–32 characters')
  .max(32, 'First name must be 1–32 characters');
const lastName = z.string({ error: 'Last name is required' })
  .trim()
  .min(1, 'Last name must be 1–32 characters')
  .max(32, 'Last name must be 1–32 characters');
const graduationYear = z.coerce.number({ error: 'Please enter a valid graduation year' })
  .int('Please enter a valid graduation year')
  .refine((year) => {
    const now = new Date().getFullYear();
    return year >= now && year <= now + 10;
  }, 'Please enter a valid graduation year');
const email = z.string({ error: 'Email is required' }).trim().toLowerCase();
// bcrypt ignores everything after the first 72 bytes.
const fitsBcrypt = (password) => Buffer.byteLength(password) <= 72;
const newPassword = z.string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .refine(fitsBcrypt, 'Password is too long');

const signupSchema = z.object({
  username,
  first_name: firstName,
  last_name: lastName,
  email: email
    .max(255, 'Email must be at most 255 characters')
    .regex(/^[a-z0-9._%+-]+@charlotte\.edu$/, 'Only UNCC emails (@charlotte.edu) are allowed'),
  password: newPassword,
  graduation_year: graduationYear,
});

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Password is required' })
    .min(1, 'Password is required')
    .refine(fitsBcrypt, 'Password is too long'),
});

const profileSchema = z.object({
  username: username.optional(),
  first_name: firstName.optional(),
  last_name: lastName.optional(),
  graduation_year: graduationYear.optional(),
  profile_image_url: z.string({ error: 'Profile image must be an image' })
    .startsWith('data:image/', 'Profile image must be an image')
    .max(2_000_000, 'Profile image data is too large')
    .nullable()
    .optional(),
}).refine((body) => Object.keys(body).length > 0, 'No changes provided');

const passwordSchema = z.object({
  current_password: z.string({ error: 'Current password is required' }).min(1, 'Current password is required'),
  new_password: newPassword,
});

/**
 * POST /api/auth/signup
 * Create new user account
 *
 * Body: { username, first_name, last_name, email, password, graduation_year }
 * Returns: { message, user }
 */
router.post('/signup', validate(signupSchema), signupLimiter, authController.signup);

/**
 * POST /api/auth/login
 * Login existing user
 *
 * Body: { email, password }
 * Returns: { message, user }
 */
router.post('/login', validate(loginSchema), loginLimiter, authController.login);

/**
 * POST /api/auth/logout
 * Logout current user
 *
 * Returns: { message }
 */
router.post('/logout', authController.logout);

/**
 * GET /api/auth/me
 * Get current logged-in user info
 * Protected route - requires authentication
 *
 * Returns: { user }
 */
router.get('/me', authenticate, authController.getCurrentUser);

/**
 * PATCH /api/auth/me
 * Update profile fields for the current user (requires auth)
 */
router.patch('/me', authenticate, validate(profileSchema), authController.updateProfile);

/**
 * PATCH /api/auth/password
 * Change password (requires auth)
 */
router.patch('/password', authenticate, validate(passwordSchema), authController.changePassword);

module.exports = router;
