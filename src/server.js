const app = require('./app');

const port = process.env.PORT || 3000;

app.listen(port, () => {
	console.log(`Listening on http://localhost:${port}`);
	console.log(`- Home: http://localhost:${port}/`);
	console.log(`- Hello page: http://localhost:${port}/hello`);
	console.log(`- DB page: http://localhost:${port}/db  (requires DATABASE_URL)`);
});
