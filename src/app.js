require('dotenv').config();

const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

const app = express();

app.use(helmet());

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

		return callback(Object.assign(new Error('Origin not allowed'), { status: 403, expose: true }));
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
		// The interface on another localhost port loads these images.
		res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
	},
}));

// API Routes
app.use('/api/auth', authRoutes);

app.use('/api/traditions', dbRoutes);
app.use('/api/feedback', feedbackRoutes);

app.use('/api', (req, res) => {
	res.status(404).json({ error: 'Not found' });
});

// Express 5 sends errors thrown or rejected in any handler here.
// `expose` marks client errors (body-parser's 4xx, the CORS rejection) whose message is safe to show.
app.use((err, req, res, next) => {
	if (err.type === 'entity.parse.failed') {
		return res.status(400).json({ error: 'Invalid JSON' });
	}
	if (err.expose) {
		return res.status(err.status).json({ error: err.message });
	}
	// Prisma's unique-constraint error: two requests raced past a uniqueness check.
	if (err.code === 'P2002') {
		return res.status(409).json({ error: 'Already taken' });
	}
	console.error(err);
	res.status(500).json({ error: 'Server error' });
});

module.exports = app;