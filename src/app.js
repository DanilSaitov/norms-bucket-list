require('dotenv').config();

const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const path = require('path');

const app = express();

// Import routes
const authRoutes = require('./routes/authRoutes');
const dbRoutes = require('./routes/traditionsDbRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');

// Middleware
// CORS - Allow frontend dev servers on localhost to communicate with backend
app.use(cors({
	origin: (origin, callback) => {
		// Allow non-browser tools (no Origin header) and localhost/127.0.0.1 dev ports.
		if (!origin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
			return callback(null, true);
		}

		return callback(new Error('Not allowed by CORS'));
	},
  credentials: true // Allow cookies to be sent
}));

// Parse JSON request bodies (for POST requests)
app.use(express.json({ limit: '4mb' }));

// Parse cookies from requests
app.use(cookieParser());

// Serve uploaded files (including tradition images) without cache to avoid stale local assets.
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
	etag: false,
	lastModified: false,
	setHeaders: (res) => {
		res.setHeader('Cache-Control', 'no-store');
	},
}));

// API Routes
app.use('/api/auth', authRoutes);

app.use('/api/traditions', dbRoutes);
app.use('/api/feedback', feedbackRoutes);

module.exports = app;