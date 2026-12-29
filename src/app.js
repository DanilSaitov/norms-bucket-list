require('dotenv').config();

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { BANNERS_DIR } = require('./photos');

// The built website. Tests serve a two-file stand-in, so they need no frontend build.
const SITE_DIR = process.env.NODE_ENV === 'test'
	? path.join(__dirname, '..', 'tests', 'site')
	: path.join(__dirname, '..', 'frontend', 'dist');

const app = express();

// The number of proxies in front of the app, so req.ip is the student's address. Never `true`:
// that would let any client name its own address and dodge the per-address limits.
const trustProxy = Number(process.env.TRUST_PROXY || 0);
if (!Number.isInteger(trustProxy) || trustProxy < 0) {
	throw new Error('TRUST_PROXY must be the number of proxies in front of the app, or unset for none.');
}
app.set('trust proxy', trustProxy);

app.use(helmet({
	contentSecurityPolicy: {
		// Chosen photos are previewed from blob: addresses before they are sent.
		directives: { 'img-src': ["'self'", 'data:', 'blob:'] },
	},
}));

const authRoutes = require('./routes/auth');
const traditionRoutes = require('./routes/traditions');
const entryRoutes = require('./routes/entries');
const suggestionRoutes = require('./routes/suggestions');
const feedbackRoutes = require('./routes/feedback');
const photoRoutes = require('./routes/photos');

// SameSite=Lax still sends the cookie from a sibling subdomain or another port, so a request that
// changes something must come from this host. The scheme is not compared: TLS ends at the host's proxy.
app.use((req, res, next) => {
	const { origin } = req.headers;
	if (req.method === 'GET' || req.method === 'HEAD' || origin === undefined) {
		return next();
	}
	if (URL.canParse(origin) && new URL(origin).host === req.headers.host) {
		return next();
	}
	res.status(403).json({ error: 'Origin not allowed' });
});

app.use(express.json());

app.use(cookieParser());

// Tradition banners are public. Students' photos are not here; they go through /api/photos.
app.use('/uploads/traditions', express.static(BANNERS_DIR));

app.use('/api/auth', authRoutes);
app.use('/api/photos', photoRoutes);
app.use('/api/traditions', suggestionRoutes);
app.use('/api/traditions', traditionRoutes);
app.use('/api/entries', entryRoutes);
app.use('/api/feedback', feedbackRoutes);

// Vite names these after their content, so a changed file is a new address.
app.use('/assets', express.static(path.join(SITE_DIR, 'assets'), { immutable: true, maxAge: '1y' }));

const noCache = (res) => res.setHeader('Cache-Control', 'no-cache');
app.use(express.static(SITE_DIR, { setHeaders: noCache }));

// Any other GET is a screen of the website, which routes in the browser. No screen's address has a
// dot in its last segment, so a missing file is not answered with the page.
app.use((req, res) => {
	const page = (req.method === 'GET' || req.method === 'HEAD')
		&& !/^\/(api|uploads|assets)(\/|$)|\.[^/]*$/.test(req.path);
	if (!page) {
		return res.status(404).json({ error: 'Not found' });
	}
	noCache(res);
	res.sendFile(path.join(SITE_DIR, 'index.html'));
});

// Express 5 sends errors thrown or rejected in any handler here.
// `expose` marks client errors (body-parser's 4xx) whose message is safe to show.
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
	// Prisma's "record to update or delete does not exist".
	if (err.code === 'P2025') {
		return res.status(404).json({ error: 'Not found' });
	}
	console.error(err);
	res.status(500).json({ error: 'Server error' });
});

module.exports = app;
