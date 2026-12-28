import { StrictMode } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import api from './api';

const student = {
  user_id: 1,
  username: 'sam',
  first_name: 'Sam',
  last_name: 'Lee',
  email: 'sam@charlotte.edu',
  role: 'student',
  graduation_year: 2027,
  avatar: null,
};
const admin = { ...student, user_id: 2, username: 'admin', role: 'admin' };

const pickaxe = {
  tradition_id: 1,
  title: 'Pass the Pickaxe',
  description: 'Touch the pickaxe before a game.',
  image: '/uploads/traditions/pickaxe.webp',
  tags: [{ tag: 'oncampus' }],
};
const fountain = { ...pickaxe, tradition_id: 2, title: 'Fountain Dip', description: 'Jump in the fountain.' };
const lightRail = {
  ...pickaxe,
  tradition_id: 3,
  title: 'Ride the Light Rail',
  description: 'Take the train uptown.',
  tags: [{ tag: 'offcampus' }],
};
const game = { ...pickaxe, tradition_id: 4, title: 'Go to a Game', description: 'Cheer on the Niners.', tags: [{ tag: 'sports' }] };
const pickaxeEntry = {
  entry_id: 7,
  tradition_id: 1,
  photo: 'a1b2.webp',
  note: null,
  created_at: '2026-10-01T12:00:00.000Z',
  tradition: { title: pickaxe.title, image: pickaxe.image },
};

// The user whose cookie the fake server would accept, or null.
let signedIn;
let routes;
let requests;
// The bodies of the uploads a test chose to record.
let sent;
// The object URLs revoked so far.
let revoked;
// Each window.scrollTo call's arguments.
let scrolls;

const defaultRoutes = {
  'get /auth/me': () => (signedIn ? [200, { user: signedIn }] : [401, { error: 'Not authenticated' }]),
  'post /auth/logout': () => {
    signedIn = null;
    return [200, {}];
  },
  'get /traditions': () => [200, []],
  'get /entries': () => [200, { entries: [] }],
  'get /feedback': () => [200, { feedback: [] }],
  'get /traditions/suggestions': () => [200, { suggestions: [] }],
  'get /traditions/all': () => [200, []],
  'get /traditions/tags': () => [200, { tags: ['oncampus', 'offcampus', 'event', 'sports'] }],
};

// jsdom has no showModal; these do what the app relies on, giving focus back on close as browsers do.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
  this.opener = document.activeElement;
};
HTMLDialogElement.prototype.close = function close() {
  this.open = false;
  this.opener.focus();
  this.dispatchEvent(new Event('close'));
};
// Nor object URLs.
URL.createObjectURL = (file) => `blob:${file.name}`;
URL.revokeObjectURL = (url) => revoked.push(url);
// Nor scrolling.
window.scrollTo = (x, y) => scrolls.push([x, y]);

beforeEach(() => {
  signedIn = null;
  routes = { ...defaultRoutes };
  requests = [];
  sent = [];
  revoked = [];
  scrolls = [];

  api.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`;
    requests.push(key);
    const [status, data] = routes[key] ? await routes[key](config) : [404, { error: 'Not found' }];
    const response = { status, data, statusText: '', headers: {}, config };
    if (status >= 400) {
      throw Object.assign(new Error(`Request failed with status code ${status}`), { config, response });
    }
    return response;
  };
});

function renderAt(path) {
  window.history.pushState({}, '', path);
  render(<App />);
}

function expectPath(path) {
  return waitFor(() => expect(window.location.pathname).toBe(path));
}

test('signed out, protected pages end on login', async () => {
  renderAt('/home');
  await expectPath('/login');
});

const adminPaths = [
  '/admin', '/admin/traditions/new', '/admin/traditions/1',
  '/admin/inbox', '/admin/inbox/suggestions/1', '/admin/inbox/feedback/1',
];

test.each(adminPaths)('signed out, %s ends on login', async (path) => {
  renderAt(path);
  await expectPath('/login');
});

test.each(adminPaths)('a student at %s ends on /home', async (path) => {
  signedIn = student;
  renderAt(path);
  await expectPath('/home');
});

test('an admin at /home ends on /admin', async () => {
  signedIn = admin;
  renderAt('/home');
  await expectPath('/admin');
});

test.each(['/staff', '/help', '/admin/anything', '/admin/manage-traditions', '/completed', '/admin/suggestions', '/admin/feedback'])('%s ends on the landing page', async (path) => {
  signedIn = admin;
  renderAt(path);
  await expectPath('/');
});

test.each([
  ['student', student],
  ['admin', admin],
])('logout from Profile ends the session for an %s', async (_role, user) => {
  signedIn = user;
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
  await expectPath('/login');
  expect(requests).toContain('post /auth/logout');
});

test('a failed logout stays on Profile and says so', async () => {
  signedIn = student;
  routes['post /auth/logout'] = () => [500, { error: 'Server error' }];
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));

  expect((await screen.findByRole('alert')).textContent).toBe("Couldn't log out. Try again.");
  expect(window.location.pathname).toBe('/profile');
});

test.each([
  ['/home', student, ['Traditions', 'Profile'], ['Log'], 'Traditions'],
  ['/admin', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Traditions'],
  ['/admin/traditions/new', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Traditions'],
  ['/admin/traditions/1', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Traditions'],
  ['/admin/inbox', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Inbox'],
  ['/admin/inbox/suggestions/1', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Inbox'],
  ['/admin/inbox/feedback/1', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Inbox'],
  ['/profile/details', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Profile'],
  ['/profile/photos', student, ['Traditions', 'Profile'], ['Log'], 'Profile'],
  ['/suggest', student, ['Traditions', 'Profile'], ['Log'], 'Profile'],
  ['/feedback', student, ['Traditions', 'Profile'], ['Log'], 'Profile'],
  ['/suggest', admin, ['Traditions', 'Inbox', 'Profile'], [], 'Profile'],
])('%s shows the tabs for its role with the current one marked', async (path, user, tabs, buttons, current) => {
  signedIn = user;
  renderAt(path);
  const nav = await screen.findByRole('navigation', { name: 'Main' });
  const links = within(nav).getAllByRole('link');

  expect(links.map((link) => link.textContent)).toEqual(tabs);
  expect(within(nav).queryAllByRole('button').map((button) => button.textContent)).toEqual(buttons);
  const marked = links.filter((link) => link.getAttribute('aria-current') === 'page');
  expect(marked.map((link) => link.textContent)).toEqual([current]);
});

test('a new screen starts at the top; the browser\'s back button leaves the scroll to the browser', async () => {
  signedIn = student;
  renderAt('/profile');

  await userEvent.click(await screen.findByRole('link', { name: /Edit details/ }));
  await screen.findByRole('heading', { name: 'Edit details' });
  expect(scrolls).toEqual([[0, 0]]);

  await act(async () => window.history.back());
  await expectPath('/profile');
  await screen.findByRole('link', { name: /Edit details/ });
  expect(scrolls).toEqual([[0, 0]]);
});

test('on Home a logged tradition says Done and an unlogged one does not', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/home');

  const logged = await screen.findByRole('button', { name: /Pass the Pickaxe/ });
  await waitFor(() => expect(within(logged).queryByText('Done')).toBeTruthy());
  expect(within(screen.getByRole('button', { name: /Fountain Dip/ })).queryByText('Done')).toBeNull();
});

test('a done tile shows the student\'s own photo and the date, the others the banner', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/home');

  const logged = await screen.findByRole('button', { name: /Pass the Pickaxe/ });
  await waitFor(() => expect(logged.querySelector('img').getAttribute('src')).toBe('/api/photos/a1b2.webp?size=thumb'));
  expect(within(logged).getByText('Oct 1')).toBeTruthy();
  const other = screen.getByRole('button', { name: /Fountain Dip/ });
  expect(other.querySelector('img').getAttribute('src')).toBe(fountain.image);
});

test('Home says nothing about an empty list before the traditions answer', async () => {
  signedIn = student;
  let answer;
  routes['get /traditions'] = () => new Promise((resolve) => {
    answer = () => resolve([200, []]);
  });
  renderAt('/home');

  await screen.findByRole('heading', { name: 'Traditions' });
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  expect(screen.queryByText('No traditions available yet.')).toBeNull();
  await act(async () => answer());
  expect(await screen.findByText('No traditions available yet.')).toBeTruthy();
});

test('Home says the traditions could not load when the request fails', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [500, { error: 'Server error' }];
  renderAt('/home');

  await screen.findByText("Couldn't load the traditions.");
  expect(screen.queryByText('No traditions available yet.')).toBeNull();
});

test('Home fails the same way when the entries cannot load, rather than show every tile not done', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain]];
  routes['get /entries'] = () => [500, { error: 'Server error' }];
  renderAt('/home');

  await screen.findByText("Couldn't load the traditions.");
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  expect(screen.queryByText(/to go/)).toBeNull();
});

// The text of each card on Home, in order.
function cards() {
  return screen.queryAllByRole('listitem').map((item) => item.textContent);
}

test('Home counts the student entries, and searching changes neither the count nor the requests', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/home');

  await screen.findByText('1 of 3 done');
  await userEvent.type(screen.getByLabelText('Search traditions'), 'rail');

  expect(cards()).toEqual([expect.stringContaining('Ride the Light Rail')]);
  expect(screen.getByText('1 of 3 done')).toBeTruthy();
  expect(requests.filter((r) => r === 'get /traditions')).toHaveLength(1);
});

test('an entry for a retired tradition is not counted', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry, { ...pickaxeEntry, entry_id: 9, tradition_id: 99 }] }];
  renderAt('/home');

  await screen.findByText('1 of 2 done');
});

test('the tag filter lists the matching traditions, says how many, and Clear resets it', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, lightRail, game]];
  renderAt('/home');
  await userEvent.click(await screen.findByRole('button', { name: 'Filter by tag' }));

  const dialog = screen.getByRole('dialog', { name: 'Filter by tag' });
  const offCampus = within(dialog).getByRole('button', { name: 'Off campus' });
  expect(offCampus.getAttribute('aria-pressed')).toBe('false');
  await userEvent.click(offCampus);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Sports' }));

  expect(offCampus.getAttribute('aria-pressed')).toBe('true');
  expect(cards()).toEqual([expect.stringContaining('Ride the Light Rail'), expect.stringContaining('Go to a Game')]);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Clear' }));
  expect(cards()).toHaveLength(3);

  await userEvent.click(within(dialog).getByRole('button', { name: 'Off campus' }));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Show 1' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(cards()).toEqual([expect.stringContaining('Ride the Light Rail')]);
  expect(screen.getByRole('button', { name: 'Filter by tag, 1 selected' })).toBeTruthy();
});

test('the All, To do and Done switch counts and filters the list', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/home');

  const all = await screen.findByRole('radio', { name: 'All 3' });
  expect(all.checked).toBe(true);
  expect(screen.getByText('2 to go')).toBeTruthy();

  await userEvent.click(screen.getByRole('radio', { name: 'To do 2' }));
  expect(cards()).toEqual([expect.stringContaining('Fountain Dip'), expect.stringContaining('Ride the Light Rail')]);

  await userEvent.click(screen.getByRole('radio', { name: 'Done 1' }));
  expect(cards()).toEqual([expect.stringContaining('Pass the Pickaxe')]);
  await userEvent.type(screen.getByLabelText('Search traditions'), 'rail');
  expect(screen.getByText('"rail" not found.')).toBeTruthy();
});

test('Done says when nothing is logged yet', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe]];
  renderAt('/home');

  await userEvent.click(await screen.findByRole('radio', { name: 'Done 0' }));
  expect(screen.getByText('Nothing logged yet.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
});

test('To do says when nothing is left', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/home');

  await userEvent.click(await screen.findByRole('radio', { name: 'To do 0' }));
  expect(screen.getByText('Nothing left. All 1 done.')).toBeTruthy();
  expect(screen.getByText('All done.')).toBeTruthy();
});

test.each(['uptown', 'offcampus', 'Off campus'])('searching "%s" finds the off-campus tradition', async (term) => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, lightRail, game]];
  renderAt('/home');
  await screen.findByRole('button', { name: /Pass the Pickaxe/ });

  await userEvent.type(screen.getByLabelText('Search traditions'), term);

  expect(cards()).toEqual([expect.stringContaining('Ride the Light Rail')]);
});

test('a card shows its tags as labels, not stored names', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [lightRail]];
  renderAt('/home');

  const card = await screen.findByRole('button', { name: /Ride the Light Rail/ });
  expect(within(card).getByText('Off campus')).toBeTruthy();
  expect(within(card).queryByText(/offcampus/)).toBeNull();
});

test('a search with no match says so and can be cleared', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe]];
  renderAt('/home');
  await screen.findByRole('button', { name: /Pass the Pickaxe/ });

  await userEvent.type(screen.getByLabelText('Search traditions'), 'zzz');
  expect(screen.getByText('"zzz" not found.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

  expect(cards()).toEqual([expect.stringContaining('Pass the Pickaxe')]);
});

test('a tradition opens in a named dialog that closes with its button', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe]];
  renderAt('/home');
  await userEvent.click(await screen.findByRole('button', { name: /Pass the Pickaxe/ }));

  const dialog = screen.getByRole('dialog', { name: 'Pass the Pickaxe' });
  expect(within(dialog).getByText('Touch the pickaxe before a game.')).toBeTruthy();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

const fountainEntry = { ...pickaxeEntry, entry_id: 8, tradition_id: fountain.tradition_id, photo: 'c3d4.webp' };
const dip = new File(['photo'], 'dip.jpg', { type: 'image/jpeg' });

// Entries the fake server holds; logging adds to them, so a page that loads afresh sees the new one.
function serveEntries(entries) {
  routes['get /entries'] = () => [200, { entries }];
  routes['post /entries'] = (config) => {
    sent.push(config.data);
    entries = [fountainEntry, ...entries];
    return [201, { entry: fountainEntry }];
  };
}

async function logFromSheet() {
  await userEvent.click(await screen.findByRole('button', { name: 'Log' }));
  const sheet = screen.getByRole('dialog', { name: 'Log a tradition' });
  await userEvent.upload(await within(sheet).findByLabelText('Add photo for Fountain Dip'), dip);
  return screen.getByRole('dialog', { name: 'Log Fountain Dip' });
}

async function expectLoggedOnHome() {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const tile = await screen.findByRole('button', { name: /Fountain Dip/ });
  await waitFor(() => expect(tile.querySelector('img').getAttribute('src')).toBe('/api/photos/c3d4.webp?size=thumb'));
  expect(screen.getByText('2 of 3 done')).toBeTruthy();
  expect(screen.getByText('1 to go')).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'Done 2' })).toBeTruthy();
}

test('Log lists only the traditions not done yet, and a chosen photo is confirmed, logged and celebrated', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  renderAt('/home');
  await userEvent.click(await screen.findByRole('button', { name: 'Log' }));

  const sheet = screen.getByRole('dialog', { name: 'Log a tradition' });
  const rows = await within(sheet).findAllByLabelText(/^Add photo for/);
  expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual(['Add photo for Fountain Dip', 'Add photo for Ride the Light Rail']);
  await userEvent.upload(rows[0], dip);

  const confirm = screen.getByRole('dialog', { name: 'Log Fountain Dip' });
  expect(within(confirm).getByAltText('Your photo').getAttribute('src')).toBe('blob:dip.jpg');
  expect(requests).not.toContain('post /entries');
  await userEvent.type(within(confirm).getByLabelText('Note (optional)'), 'Cold.');
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));

  expect(sent[0].get('tradition_id')).toBe('2');
  expect(sent[0].get('photo').name).toBe('dip.jpg');
  expect(sent[0].get('note')).toBe('Cold.');
  const moment = await screen.findByRole('dialog', { name: 'Logged. Tradition 2 of 3.' });
  expect(within(moment).getByText('Logged.')).toBeTruthy();
  await userEvent.click(within(moment).getByRole('button', { name: 'Done' }));

  await expectLoggedOnHome();
  expect(window.location.pathname).toBe('/home');
});

test('logging from the Log sheet on another page ends on Home with the tradition done', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  renderAt('/profile');

  const confirm = await logFromSheet();
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));
  const moment = await screen.findByRole('dialog', { name: 'Logged. Tradition 2 of 3.' });
  await userEvent.click(within(moment).getByRole('button', { name: 'Done' }));

  await expectPath('/home');
  await expectLoggedOnHome();
});

test('a tradition not done is logged from its own Add photo', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  renderAt('/home');
  await userEvent.click(await screen.findByRole('button', { name: /Fountain Dip/ }));

  const detail = screen.getByRole('dialog', { name: 'Fountain Dip' });
  await userEvent.upload(within(detail).getByLabelText('Add photo for Fountain Dip'), dip);
  const confirm = screen.getByRole('dialog', { name: 'Log Fountain Dip' });
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));
  const moment = await screen.findByRole('dialog', { name: 'Logged. Tradition 2 of 3.' });
  await userEvent.click(within(moment).getByRole('button', { name: 'Done' }));

  await expectLoggedOnHome();
});

test('closing the confirm step before logging goes back to the detail and sends nothing', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [fountain]];
  renderAt('/home');
  await userEvent.click(await screen.findByRole('button', { name: /Fountain Dip/ }));
  await userEvent.upload(screen.getByLabelText('Add photo for Fountain Dip'), dip);

  await userEvent.click(within(screen.getByRole('dialog', { name: 'Log Fountain Dip' })).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: 'Log Fountain Dip' })).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Fountain Dip' })).toBeTruthy();
  expect(requests).not.toContain('post /entries');
});

test('a failed upload keeps the photo and note, and trying again logs it', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  const succeed = routes['post /entries'];
  routes['post /entries'] = () => [400, { error: 'That file is not a photo we can read. Use a JPEG or PNG.' }];
  renderAt('/home');

  const confirm = await logFromSheet();
  await userEvent.type(within(confirm).getByLabelText('Note (optional)'), 'Cold.');
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));

  expect((await within(confirm).findByRole('alert')).textContent).toBe('That file is not a photo we can read. Use a JPEG or PNG.');
  expect(within(confirm).getByAltText('Your photo').getAttribute('src')).toBe('blob:dip.jpg');
  expect(within(confirm).getByLabelText('Note (optional)').value).toBe('Cold.');

  routes['post /entries'] = succeed;
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));
  await screen.findByRole('dialog', { name: 'Logged. Tradition 2 of 3.' });
  expect(sent[0].get('note')).toBe('Cold.');
});

test('the confirm step cannot be closed while the photo uploads', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  let answer;
  routes['post /entries'] = () => new Promise((resolve) => {
    answer = () => resolve([201, { entry: fountainEntry }]);
  });
  renderAt('/home');

  const confirm = await logFromSheet();
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));

  expect(within(confirm).getByRole('button', { name: 'Logging...' }).disabled).toBe(true);
  expect(within(confirm).getByRole('button', { name: 'Close' }).disabled).toBe(true);
  // Escape: closedby where the browser knows it, and a refused cancel where it does not.
  expect(confirm.getAttribute('closedby')).toBe('none');
  expect(fireEvent(confirm, new Event('cancel', { cancelable: true }))).toBe(false);
  await act(async () => answer());
  await screen.findByRole('dialog', { name: 'Logged. Tradition 1 of 3.' });
});

test('when another tab logged it first, the confirm step says so and closing shows it done', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  routes['post /entries'] = () => {
    routes['get /entries'] = () => [200, { entries: [fountainEntry, pickaxeEntry] }];
    return [409, { error: 'Already logged.' }];
  };
  renderAt('/home');

  const confirm = await logFromSheet();
  await userEvent.click(within(confirm).getByRole('button', { name: 'Log it' }));

  expect((await within(confirm).findByRole('alert')).textContent).toBe('Already logged.');
  expect(within(confirm).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Close']);
  expect(within(confirm).queryByText('Choose another')).toBeNull();
  await userEvent.click(within(confirm).getByRole('button', { name: 'Close' }));

  await expectLoggedOnHome();
});

test('a first read of the entries answering after a log does not undo it', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  const serve = routes['get /entries'];
  let answerFirstRead;
  routes['get /entries'] = () => {
    routes['get /entries'] = serve;
    return new Promise((resolve) => {
      answerFirstRead = () => resolve([200, { entries: [pickaxeEntry] }]);
    });
  };
  renderAt('/home');

  await userEvent.click(await screen.findByRole('button', { name: /Fountain Dip/ }));
  await userEvent.upload(screen.getByLabelText('Add photo for Fountain Dip'), dip);
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Log Fountain Dip' })).getByRole('button', { name: 'Log it' }));
  const moment = await screen.findByRole('dialog', { name: /^Logged/ });
  await userEvent.click(within(moment).getByRole('button', { name: 'Done' }));
  await act(async () => answerFirstRead());

  await expectLoggedOnHome();
});

test('when the read asked again after a log fails, Home fails to load rather than count the log alone', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  serveEntries([pickaxeEntry]);
  let answerFirstRead;
  routes['get /entries'] = () => {
    routes['get /entries'] = () => [500, { error: 'Server error' }];
    return new Promise((resolve) => {
      answerFirstRead = () => resolve([200, { entries: [pickaxeEntry] }]);
    });
  };
  renderAt('/home');

  await userEvent.click(await screen.findByRole('button', { name: /Fountain Dip/ }));
  await userEvent.upload(screen.getByLabelText('Add photo for Fountain Dip'), dip);
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Log Fountain Dip' })).getByRole('button', { name: 'Log it' }));
  await userEvent.click(within(await screen.findByRole('dialog', { name: /^Logged/ })).getByRole('button', { name: 'Done' }));
  await act(async () => answerFirstRead());

  await screen.findByText("Couldn't load the traditions.");
  expect(screen.queryByText(/of 3 done/)).toBeNull();
});

async function openDone(entry) {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain]];
  routes['get /entries'] = () => [200, { entries: [entry] }];
  renderAt('/home');
  await screen.findByText('1 of 2 done');
  await userEvent.click(screen.getByRole('button', { name: /Pass the Pickaxe/ }));
  return screen.getByRole('dialog', { name: 'Pass the Pickaxe' });
}

test('replacing the photo sends it at once and shows the new one', async () => {
  routes['patch /entries/7'] = (config) => {
    sent.push(config.data);
    return [200, { entry: { ...pickaxeEntry, photo: 'e5f6.webp' } }];
  };
  const detail = await openDone(pickaxeEntry);

  await userEvent.upload(within(detail).getByLabelText('Replace photo'), dip);

  expect(sent[0].get('photo').name).toBe('dip.jpg');
  expect(sent[0].has('note')).toBe(false);
  await waitFor(() => expect(within(detail).getByAltText('Your photo').getAttribute('src')).toBe('/api/photos/e5f6.webp'));
  expect(screen.queryByRole('dialog', { name: /^Logged/ })).toBeNull();
  await userEvent.click(within(detail).getByRole('button', { name: 'Close' }));
  const tile = screen.getByRole('button', { name: /Pass the Pickaxe/ });
  expect(tile.querySelector('img').getAttribute('src')).toBe('/api/photos/e5f6.webp?size=thumb');
});

test('a failed replacement says why and keeps the old photo', async () => {
  routes['patch /entries/7'] = () => [400, { error: 'That file is not a photo we can read. Use a JPEG or PNG.' }];
  const detail = await openDone(pickaxeEntry);

  await userEvent.upload(within(detail).getByLabelText('Replace photo'), dip);

  expect((await within(detail).findByRole('alert')).textContent).toBe('That file is not a photo we can read. Use a JPEG or PNG.');
  expect(within(detail).getByAltText('Your photo').getAttribute('src')).toBe('/api/photos/a1b2.webp');
});

test('the note can be edited and emptied', async () => {
  routes['patch /entries/7'] = (config) => {
    sent.push(config.data);
    return [200, { entry: { ...pickaxeEntry, note: config.data.get('note') || null } }];
  };
  const detail = await openDone({ ...pickaxeEntry, note: 'Cold.' });
  expect(within(detail).getByText('Cold.')).toBeTruthy();

  await userEvent.click(within(detail).getByRole('button', { name: 'Edit note' }));
  const note = within(detail).getByLabelText('Note');
  expect(note.value).toBe('Cold.');
  await userEvent.clear(note);
  await userEvent.type(note, 'Freezing.');
  await userEvent.click(within(detail).getByRole('button', { name: 'Save' }));

  expect(await within(detail).findByText('Freezing.')).toBeTruthy();
  expect(sent[0].get('note')).toBe('Freezing.');
  expect(sent[0].has('photo')).toBe(false);

  await userEvent.click(within(detail).getByRole('button', { name: 'Edit note' }));
  await userEvent.clear(within(detail).getByLabelText('Note'));
  await userEvent.click(within(detail).getByRole('button', { name: 'Save' }));

  await within(detail).findByRole('button', { name: 'Add a note' });
  expect(sent[1].get('note')).toBe('');
  expect(within(detail).queryByText('Freezing.')).toBeNull();
});

test('Cancel leaves the note as it was', async () => {
  const detail = await openDone(pickaxeEntry);

  await userEvent.click(within(detail).getByRole('button', { name: 'Add a note' }));
  await userEvent.type(within(detail).getByLabelText('Note'), 'Cold.');
  await userEvent.click(within(detail).getByRole('button', { name: 'Cancel' }));

  expect(within(detail).queryByLabelText('Note')).toBeNull();
  expect(within(detail).queryByText('Cold.')).toBeNull();
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);
});

test('Remove asks first; Keep keeps the entry and Remove deletes it', async () => {
  routes['delete /entries/7'] = () => [204, ''];
  const detail = await openDone(pickaxeEntry);

  await userEvent.click(within(detail).getByRole('button', { name: 'Remove' }));
  expect(within(detail).getByText('Remove this entry? The photo is deleted.')).toBeTruthy();
  await userEvent.click(within(detail).getByRole('button', { name: 'Keep' }));
  expect(within(detail).queryByText('Remove this entry? The photo is deleted.')).toBeNull();
  expect(requests).not.toContain('delete /entries/7');

  await userEvent.click(within(detail).getByRole('button', { name: 'Remove' }));
  await userEvent.click(within(detail).getByRole('button', { name: 'Remove' }));

  await within(detail).findByLabelText('Add photo for Pass the Pickaxe');
  expect(requests).toContain('delete /entries/7');
  expect(screen.getByText('0 of 2 done')).toBeTruthy();
  await userEvent.click(within(detail).getByRole('button', { name: 'Close' }));
  const tile = screen.getByRole('button', { name: /Pass the Pickaxe/ });
  expect(tile.querySelector('img').getAttribute('src')).toBe(pickaxe.image);
});

test('Log says when everything is done', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('button', { name: 'Log' }));

  await within(screen.getByRole('dialog', { name: 'Log a tradition' })).findByText('Nothing left. All 1 done.');
});

test('an admin has no Log button', async () => {
  signedIn = admin;
  renderAt('/admin');
  await screen.findByRole('navigation', { name: 'Main' });
  expect(screen.queryByRole('button', { name: 'Log' })).toBeNull();
});

test('a signed-in student loading /profile stays there', async () => {
  signedIn = student;
  renderAt('/profile');
  await screen.findByRole('heading', { name: 'Sam Lee' });
  expect(window.location.pathname).toBe('/profile');
});

test('logging in lands on /home', async () => {
  routes['post /auth/login'] = () => {
    signedIn = student;
    return [200, { user: student }];
  };
  renderAt('/login');

  await userEvent.type(screen.getByLabelText('UNCC email'), student.email);
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

  await expectPath('/home');
});

test('signing up with a capitalised UNCC email is sent, as the server takes it', async () => {
  routes['post /auth/signup'] = (config) => {
    sent.push(JSON.parse(config.data));
    signedIn = student;
    return [201, { user: student }];
  };
  renderAt('/signup');

  await userEvent.type(screen.getByLabelText('First name'), 'Sam');
  await userEvent.type(screen.getByLabelText('Last name'), 'Lee');
  await userEvent.type(screen.getByLabelText('Username'), 'sam');
  await userEvent.type(screen.getByLabelText('UNCC email'), 'Sam@Charlotte.edu');
  await userEvent.type(screen.getByLabelText('Graduation year'), '2027');
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.type(screen.getByLabelText('Confirm password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Sign up' }));

  await expectPath('/home');
  expect(sent[0].email).toBe('Sam@Charlotte.edu');
});

test('a data request answering 401 for an expired session ends on login', async () => {
  signedIn = student;
  routes['get /entries'] = () => {
    signedIn = null;
    return [401, { error: 'Not authenticated' }];
  };
  renderAt('/profile');
  await expectPath('/login');
});

async function openPassword() {
  signedIn = student;
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('link', { name: 'Change password' }));
  await screen.findByRole('heading', { name: 'Change password' });
  expect(window.location.pathname).toBe('/profile/password');
}

async function fillPassword(current, next, confirm) {
  await userEvent.type(screen.getByLabelText('Current password'), current);
  await userEvent.type(screen.getByLabelText('New password'), next);
  await userEvent.type(screen.getByLabelText('Confirm new password'), confirm);
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
}

test('a wrong current password shows the message and stays signed in', async () => {
  routes['patch /auth/password'] = () => [401, { error: 'Current password is incorrect' }];
  await openPassword();

  await fillPassword('wrong-password', 'new-password', 'new-password');

  expect((await screen.findByRole('alert')).textContent).toBe('Current password is incorrect');
  // Read on load, on moving to the screen, and again after the 401.
  await waitFor(() => expect(requests.filter((r) => r === 'get /auth/me')).toHaveLength(3));
  expect(window.location.pathname).toBe('/profile/password');
  expect(screen.getByRole('heading', { name: 'Change password' })).toBeTruthy();
});

test('new passwords that differ are caught before sending', async () => {
  await openPassword();

  await fillPassword('old-password', 'new-password', 'new-passwork');

  expect(screen.getByRole('alert').textContent).toBe("Passwords don't match.");
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);
});

test('a changed password says so on the screen and clears the fields', async () => {
  routes['patch /auth/password'] = (config) => {
    sent.push(JSON.parse(config.data));
    return [200, { message: 'Password updated successfully' }];
  };
  await openPassword();

  await fillPassword('old-password', 'new-password', 'new-password');

  expect((await screen.findByRole('status')).textContent).toBe('Password changed. Other devices are signed out.');
  expect(window.location.pathname).toBe('/profile/password');
  expect(sent[0]).toEqual({ current_password: 'old-password', new_password: 'new-password' });
  for (const label of ['Current password', 'New password', 'Confirm new password']) {
    expect(screen.getByLabelText(label).value).toBe('');
  }
});

test('while the password change is out, the form and the back arrow are disabled', async () => {
  let answer;
  routes['patch /auth/password'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { message: 'Password updated successfully' }]);
  });
  await openPassword();

  await fillPassword('old-password', 'new-password', 'new-password');

  const back = screen.getByRole('link', { name: 'Back' });
  expect(back.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByLabelText('Current password').disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Changing...' }).disabled).toBe(true);
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(true);
  await userEvent.click(back);
  expect(window.location.pathname).toBe('/profile/password');

  await act(async () => answer());
  await screen.findByRole('status');
  expect(back.getAttribute('aria-disabled')).toBeNull();
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(false);
  await userEvent.click(back);
  await expectPath('/profile');
});

test('moving to another signed-in page re-reads the session without a loading screen', async () => {
  signedIn = student;
  renderAt('/home');
  await userEvent.click(await screen.findByRole('link', { name: 'Profile' }));

  expect(screen.getByRole('heading', { name: 'Sam Lee' })).toBeTruthy();
  await waitFor(() => expect(requests.filter((r) => r === 'get /auth/me')).toHaveLength(2));
});

test('a different account signed in elsewhere remounts the page with its details', async () => {
  signedIn = student;
  renderAt('/home');
  const profileLink = await screen.findByRole('link', { name: 'Profile' });

  signedIn = { ...student, user_id: 3, username: 'alex', first_name: 'Alex' };
  await userEvent.click(profileLink);

  await screen.findByRole('heading', { name: 'Alex Lee' });
});

test('a re-read from a failed login cannot undo the login that followed it', async () => {
  let answerFirstRead;
  routes['get /auth/me'] = () => {
    routes['get /auth/me'] = defaultRoutes['get /auth/me'];
    return new Promise((resolve) => {
      answerFirstRead = () => resolve([401, { error: 'Not authenticated' }]);
    });
  };
  routes['post /auth/login'] = () => [401, { error: 'Invalid email or password' }];
  renderAt('/login');

  await userEvent.type(screen.getByLabelText('UNCC email'), student.email);
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByText('Invalid email or password');

  routes['post /auth/login'] = () => {
    signedIn = student;
    return [200, { user: student }];
  };
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await expectPath('/home');

  await act(async () => answerFirstRead());
  expect(window.location.pathname).toBe('/home');
});

const sessionFailures = [
  ['a server error', () => [500, { error: 'Server error' }]],
  ['no network', (config) => {
    throw Object.assign(new Error('Network Error'), { config });
  }],
];

test.each(sessionFailures)('a session re-read failing with %s keeps the student on their screen', async (_name, fail) => {
  signedIn = student;
  renderAt('/home');
  const profileLink = await screen.findByRole('link', { name: 'Profile' });

  let answer;
  routes['get /auth/me'] = (config) => new Promise((resolve) => {
    answer = resolve;
  }).then(() => fail(config));
  await userEvent.click(profileLink);
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer());

  expect(window.location.pathname).toBe('/profile');
  expect(screen.getByRole('heading', { name: 'Sam Lee' })).toBeTruthy();
});

test.each(sessionFailures)('a first session read failing with %s says so, and Try again reads it again', async (_name, fail) => {
  signedIn = student;
  routes['get /auth/me'] = fail;
  renderAt('/home');

  await screen.findByText("Couldn't reach the server.");
  expect(window.location.pathname).toBe('/home');

  routes['get /auth/me'] = defaultRoutes['get /auth/me'];
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Traditions' });
});

test('a login whose session read fails without a 401 goes on and offers to try again', async () => {
  routes['post /auth/login'] = () => {
    signedIn = student;
    return [200, { user: student }];
  };
  routes['get /auth/me'] = () => [500, { error: 'Server error' }];
  renderAt('/login');

  await userEvent.type(screen.getByLabelText('UNCC email'), student.email);
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

  await expectPath('/home');
  await screen.findByText("Couldn't reach the server.");
  routes['get /auth/me'] = defaultRoutes['get /auth/me'];
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('heading', { name: 'Traditions' });
});

test('logging in as another account forgets the one known before, even when the read after it fails', async () => {
  signedIn = student;
  renderAt('/profile');
  await screen.findByRole('heading', { name: 'Sam Lee' });
  act(() => {
    window.history.pushState({}, '', '/login');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });

  const alex = { ...student, user_id: 3, username: 'alex', first_name: 'Alex' };
  routes['post /auth/login'] = () => {
    signedIn = alex;
    return [200, { user: alex }];
  };
  routes['get /auth/me'] = () => [500, { error: 'Server error' }];
  await userEvent.type(await screen.findByLabelText('UNCC email'), 'alex@charlotte.edu');
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

  await expectPath('/home');
  await screen.findByText("Couldn't reach the server.");
  routes['get /auth/me'] = defaultRoutes['get /auth/me'];
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await userEvent.click(await screen.findByRole('link', { name: 'Profile' }));
  await screen.findByRole('heading', { name: 'Alex Lee' });
});

test('a profile save answering 401 for an expired session ends on login', async () => {
  signedIn = student;
  routes['patch /auth/me'] = () => {
    signedIn = null;
    return [401, { error: 'Not authenticated' }];
  };
  renderAt('/profile/details');
  await userEvent.type(await screen.findByLabelText('First name'), 'my');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await expectPath('/login');
});

const dipEntry = {
  ...fountainEntry,
  created_at: '2026-10-05T12:00:00.000Z',
  tradition: { title: fountain.title, image: fountain.image },
};
const retiredEntry = {
  ...pickaxeEntry,
  entry_id: 9,
  tradition_id: 99,
  photo: 'g7h8.webp',
  created_at: '2026-09-03T12:00:00.000Z',
  tradition: { title: 'Old Tradition', image: '/uploads/traditions/old.webp' },
};
const railEntry = {
  ...pickaxeEntry,
  entry_id: 10,
  tradition_id: lightRail.tradition_id,
  photo: 'i9j0.webp',
  created_at: '2026-11-20T12:00:00.000Z',
  tradition: { title: lightRail.title, image: lightRail.image },
};

function serveCollection(entries) {
  signedIn = student;
  routes['get /traditions'] = () => [200, [pickaxe, fountain, lightRail]];
  routes['get /entries'] = () => [200, { entries }];
}

async function openProfile(entries) {
  serveCollection(entries);
  renderAt('/profile');
  await screen.findByRole('heading', { name: 'Sam Lee' });
}

// The groups and rows on Profile, in order.
function profileRows() {
  return [...document.querySelectorAll('.group-label, .row')].map((el) => el.textContent);
}

test('the profile header shows the name, the username and the class', async () => {
  await openProfile([]);
  expect(screen.getByText('@sam · Class of 2027')).toBeTruthy();
  expect(screen.getByText('SL')).toBeTruthy();
});

test('a student\'s profile has the groups and rows, each leading to its screen', async () => {
  await openProfile([]);
  await waitFor(() => expect(screen.getByRole('link', { name: /^Photos/ }).textContent).toBe('Photos0'));

  expect(profileRows()).toEqual([
    'Your traditions', 'Photos0', 'Collage',
    'Account', 'Edit details', 'Change password',
    'Help us', 'Suggest a tradition', 'Send feedback',
    'Log out',
  ]);
  const hrefs = [...document.querySelectorAll('a.row')].map((link) => link.getAttribute('href'));
  expect(hrefs).toEqual(['/profile/photos', '/profile/collage', '/profile/details', '/profile/password', '/suggest', '/feedback']);
  expect(document.querySelector('.profile-stack')).toBeNull();
});

test('an admin\'s profile has the account rows and Suggest, without photos, numbers or feedback', async () => {
  signedIn = admin;
  routes['get /traditions'] = () => [200, [pickaxe]];
  routes['get /entries'] = () => [200, { entries: [pickaxeEntry] }];
  renderAt('/profile');
  await screen.findByRole('heading', { name: 'Sam Lee' });
  // The fake server answers within the same turn, so after one more anything the page fetched has shown.
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

  expect(profileRows()).toEqual(['Account', 'Edit details', 'Change password', 'Help us', 'Suggest a tradition', 'Log out']);
  expect(screen.queryByText(/done/)).toBeNull();
  expect(requests).not.toContain('get /entries');
});

test('with nothing logged, the numbers line has no start date', async () => {
  await openProfile([]);
  await waitFor(() => expect(document.querySelector('.profile-numbers').textContent).toBe('0 done 3 to go'));
});

test('the numbers count active traditions and start at the oldest entry; Photos shows the newest three', async () => {
  await openProfile([railEntry, dipEntry, pickaxeEntry, retiredEntry]);

  await waitFor(() => expect(document.querySelector('.profile-numbers').textContent).toBe('3 done 0 to go started Sep 2026'));
  const row = screen.getByRole('link', { name: /^Photos/ });
  expect(row.textContent).toBe('Photos4');
  expect([...row.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([
    '/api/photos/i9j0.webp?size=thumb',
    '/api/photos/c3d4.webp?size=thumb',
    '/api/photos/a1b2.webp?size=thumb',
  ]);
});

// The Photos screen by month: each label followed by its photos' names.
function photosByMonth() {
  return [...document.querySelectorAll('.photos .group-label, .photos-grid a')].map(
    (el) => el.getAttribute('aria-label') ?? el.textContent,
  );
}

test('Photos lists every photo by month, newest first, with how many there are', async () => {
  await openProfile([railEntry, dipEntry, pickaxeEntry, retiredEntry]);
  await userEvent.click(screen.getByRole('link', { name: /^Photos/ }));

  await expectPath('/profile/photos');
  await screen.findByText('4 photos');
  expect(photosByMonth()).toEqual([
    'November 2026', 'Ride the Light Rail, Nov 20',
    'October 2026', 'Fountain Dip, Oct 5', 'Pass the Pickaxe, Oct 1',
    'September 2026', 'Old Tradition, Sep 3',
  ]);
  const nav = screen.getByRole('navigation', { name: 'Main' });
  expect(within(nav).getByRole('link', { name: 'Profile' }).getAttribute('aria-current')).toBe('page');
});

test('with nothing logged, Photos says so', async () => {
  serveCollection([]);
  renderAt('/profile/photos');
  await screen.findByText('No photos yet. Log a tradition and it shows up here.');
  expect(screen.getByText('0 photos')).toBeTruthy();
  expect(photosByMonth()).toEqual([]);
});

test('Photos says when the photos could not load', async () => {
  signedIn = student;
  routes['get /entries'] = () => [500, { error: 'Server error' }];
  renderAt('/profile/photos');
  await screen.findByText("Couldn't load your photos.");
});

test('a photo opens on its own screen with its title, date, note and actions', async () => {
  serveCollection([dipEntry, { ...pickaxeEntry, note: 'Cold.' }]);
  renderAt('/profile/photos');
  await userEvent.click(await screen.findByRole('link', { name: 'Pass the Pickaxe, Oct 1' }));

  await expectPath('/profile/photos/7');
  expect(await screen.findByRole('heading', { name: 'Pass the Pickaxe' })).toBeTruthy();
  expect(screen.getByAltText('Your photo').getAttribute('src')).toBe('/api/photos/a1b2.webp');
  expect(screen.getByText('Logged Oct 1, 2026')).toBeTruthy();
  expect(screen.getByText('Cold.')).toBeTruthy();
  expect(screen.getByLabelText('Replace photo')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit note' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/profile/photos');
});

async function openPhoto(entries) {
  serveCollection(entries);
  renderAt('/profile/photos/7');
  await screen.findByRole('heading', { name: 'Pass the Pickaxe' });
}

test('a photo replaced on its screen shows at once', async () => {
  routes['patch /entries/7'] = (config) => {
    sent.push(config.data);
    return [200, { entry: { ...pickaxeEntry, photo: 'e5f6.webp' } }];
  };
  await openPhoto([pickaxeEntry]);

  await userEvent.upload(screen.getByLabelText('Replace photo'), dip);

  expect(sent[0].get('photo').name).toBe('dip.jpg');
  await waitFor(() => expect(screen.getByAltText('Your photo').getAttribute('src')).toBe('/api/photos/e5f6.webp'));
});

test('a note added on the photo screen shows under the date', async () => {
  routes['patch /entries/7'] = (config) => [200, { entry: { ...pickaxeEntry, note: config.data.get('note') } }];
  await openPhoto([pickaxeEntry]);

  await userEvent.click(screen.getByRole('button', { name: 'Add a note' }));
  await userEvent.type(screen.getByLabelText('Note'), 'Cold.');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByText('Cold.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit note' })).toBeTruthy();
});

test('removing a photo asks first, then lands on Photos without it', async () => {
  routes['delete /entries/7'] = () => {
    routes['get /entries'] = () => [200, { entries: [dipEntry] }];
    return [204, ''];
  };
  await openPhoto([dipEntry, pickaxeEntry]);

  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
  expect(screen.getByText('Remove this entry? The photo is deleted.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

  await expectPath('/profile/photos');
  await screen.findByText('1 photo');
  expect(photosByMonth()).toEqual(['October 2026', 'Fountain Dip, Oct 5']);
  expect(requests).toContain('delete /entries/7');
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Photos' }));
});

test.each(['/profile/photos/999', '/profile/photos/abc'])('%s says Not found. with the way back', async (path) => {
  serveCollection([pickaxeEntry]);
  renderAt(path);

  await screen.findByText('Not found.');
  expect(screen.queryByAltText('Your photo')).toBeNull();
  await userEvent.click(screen.getByRole('link', { name: 'Back' }));
  await expectPath('/profile/photos');
});

test.each([
  ['/profile/photos', 'Photos'],
  ['/profile/details', 'Edit details'],
  ['/profile/password', 'Change password'],
])('the back arrow on %s goes to the profile', async (path, title) => {
  serveCollection([]);
  renderAt(path);
  await screen.findByRole('heading', { name: title });

  await userEvent.click(screen.getByRole('link', { name: 'Back' }));
  await expectPath('/profile');
  await screen.findByRole('heading', { name: 'Sam Lee' });
});

test.each(['/profile/photos', '/profile/photos/7', '/profile/collage'])('an admin opening %s lands on /admin', async (path) => {
  signedIn = admin;
  renderAt(path);
  await expectPath('/admin');
});

test('signed out, the collage ends on login', async () => {
  renderAt('/profile/collage');
  await expectPath('/login');
});

test('the Collage row opens the student\'s collage with the count over active traditions', async () => {
  await openProfile([dipEntry, pickaxeEntry, retiredEntry]);
  await userEvent.click(screen.getByRole('link', { name: 'Collage' }));

  await expectPath('/profile/collage');
  expect(await screen.findByRole('heading', { name: "Sam's Collage" })).toBeTruthy();
  expect(await screen.findByText('2 of 3')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/profile');
});

test('the collage pins every photo oldest first with its title', async () => {
  serveCollection([railEntry, dipEntry, pickaxeEntry, retiredEntry]);
  renderAt('/profile/collage');

  await screen.findByRole('button', { name: 'Old Tradition' });
  const board = [...document.querySelectorAll('.collage-print')];
  expect(board.map((print) => print.textContent)).toEqual([
    'Old Tradition', 'Pass the Pickaxe', 'Fountain Dip', 'Ride the Light Rail',
  ]);
  expect(board[0].querySelector('img').getAttribute('src')).toBe('/api/photos/g7h8.webp?size=thumb');
});

test('a print opens the photo with its date and note, and focus goes back to it on close', async () => {
  serveCollection([dipEntry, { ...pickaxeEntry, note: 'Cold.' }]);
  renderAt('/profile/collage');
  const print = await screen.findByRole('button', { name: 'Pass the Pickaxe' });
  await userEvent.click(print);

  const dialog = screen.getByRole('dialog', { name: 'Pass the Pickaxe' });
  expect(within(dialog).getByAltText('Your photo').getAttribute('src')).toBe('/api/photos/a1b2.webp');
  expect(within(dialog).getByText('Logged Oct 1, 2026')).toBeTruthy();
  expect(within(dialog).getByText('Cold.')).toBeTruthy();
  expect(within(dialog).queryByRole('button', { name: 'Remove' })).toBeNull();

  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(print);
});

test('an empty collage holds one pinned note', async () => {
  serveCollection([]);
  renderAt('/profile/collage');

  expect(await screen.findByText('No pictures here yet. Go make some memories!')).toBeTruthy();
  expect(screen.getByText('0 of 3')).toBeTruthy();
  expect(document.querySelector('.collage-print')).toBeNull();
});

test('the collage says when the photos could not load', async () => {
  serveCollection([pickaxeEntry]);
  routes['get /traditions'] = () => [500, { error: 'Server error' }];
  renderAt('/profile/collage');

  await screen.findByText("Couldn't load your photos.");
  expect(screen.queryByText('Loading...')).toBeNull();
  expect(document.querySelector('.collage-print')).toBeNull();
});

async function openDetails(user = student) {
  signedIn = user;
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('link', { name: 'Edit details' }));
  await screen.findByRole('heading', { name: 'Edit details' });
  expect(window.location.pathname).toBe('/profile/details');
}

test('edit details saves the changed fields and goes back to the profile with the header changed', async () => {
  routes['patch /auth/me'] = (config) => {
    sent.push(JSON.parse(config.data));
    signedIn = { ...student, first_name: 'Samantha', graduation_year: 2028 };
    return [200, { user: signedIn }];
  };
  await openDetails();
  expect(screen.getByLabelText('Email').value).toBe('sam@charlotte.edu');
  expect(screen.getByLabelText('Email').readOnly).toBe(true);

  await userEvent.clear(screen.getByLabelText('First name'));
  await userEvent.type(screen.getByLabelText('First name'), 'Samantha');
  await userEvent.clear(screen.getByLabelText('Graduation year'));
  await userEvent.type(screen.getByLabelText('Graduation year'), '2028');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/profile');
  expect(sent[0]).toEqual({ first_name: 'Samantha', graduation_year: '2028' });
  expect(await screen.findByRole('heading', { name: 'Samantha Lee' })).toBeTruthy();
  expect(screen.getByText('@sam · Class of 2028')).toBeTruthy();
});

test('a past graduation year does not stop a name fix, and an unchanged form sends nothing', async () => {
  const graduated = { ...student, graduation_year: 2025 };
  routes['patch /auth/me'] = (config) => {
    sent.push(JSON.parse(config.data));
    signedIn = { ...graduated, first_name: 'Samuel' };
    return [200, { user: signedIn }];
  };
  await openDetails(graduated);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await expectPath('/profile');
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);

  await userEvent.click(screen.getByRole('link', { name: 'Edit details' }));
  await userEvent.clear(await screen.findByLabelText('First name'));
  await userEvent.type(screen.getByLabelText('First name'), 'Samuel');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await screen.findByRole('heading', { name: 'Samuel Lee' });
  expect(sent).toEqual([{ first_name: 'Samuel' }]);
});

test('a server validation message shows by the form and stays on the screen', async () => {
  routes['patch /auth/me'] = () => [400, { error: 'Username must be 3–15 letters, digits or underscores' }];
  await openDetails();

  await userEvent.clear(screen.getByLabelText('Username'));
  await userEvent.type(screen.getByLabelText('Username'), 'no!');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect((await screen.findByRole('alert')).textContent).toBe('Username must be 3–15 letters, digits or underscores');
  expect(window.location.pathname).toBe('/profile/details');
});

test('while details are saving, the form and the back arrow are disabled', async () => {
  let answer;
  routes['patch /auth/me'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { user: { ...student, first_name: 'Samantha' } }]);
  });
  await openDetails();

  await userEvent.type(screen.getByLabelText('First name'), 'antha');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByLabelText('First name').disabled).toBe(true);
  expect(screen.getByLabelText('Change photo').disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Saving...' }).disabled).toBe(true);
  await act(async () => answer());
  await expectPath('/profile');
});

test('leaving by the browser\'s back button mid-save stays where the user went', async () => {
  let answer;
  routes['patch /auth/me'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { user: { ...student, first_name: 'Samantha' } }]);
  });
  signedIn = student;
  window.history.pushState({}, '', '/home');
  renderAt('/profile/details');
  await userEvent.type(await screen.findByLabelText('First name'), 'antha');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(answer).toBeTypeOf('function'));

  await act(async () => window.history.back());
  await expectPath('/home');
  await act(async () => answer());

  expect(await screen.findByRole('heading', { name: 'Traditions' })).toBeTruthy();
  expect(window.location.pathname).toBe('/home');
});

test('a save answering after another account signed in does not put the first account back', async () => {
  let answer;
  routes['patch /auth/me'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { user: { ...student, first_name: 'Samantha' } }]);
  });
  signedIn = student;
  window.history.pushState({}, '', '/profile');
  renderAt('/profile/details');
  await userEvent.type(await screen.findByLabelText('First name'), 'antha');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(answer).toBeTypeOf('function'));

  signedIn = { ...student, user_id: 3, username: 'alex', first_name: 'Alex' };
  await act(async () => window.history.back());
  await screen.findByRole('heading', { name: 'Alex Lee' });
  await act(async () => answer());

  expect(screen.getByRole('heading', { name: 'Alex Lee' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Samantha Lee' })).toBeNull();
});

test('a new avatar is sent at once and shows, and Remove takes it away', async () => {
  routes['put /auth/me/avatar'] = (config) => {
    sent.push(config.data);
    return [200, { user: { ...student, avatar: 'av1.webp' } }];
  };
  routes['delete /auth/me/avatar'] = () => [200, { user: student }];
  await openDetails();
  expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();

  await userEvent.upload(screen.getByLabelText('Change photo'), dip);

  expect(sent[0].get('photo').name).toBe('dip.jpg');
  await waitFor(() => expect(document.querySelectorAll('img[src="/api/photos/av1.webp?size=thumb"]')).toHaveLength(1));
  await userEvent.click(screen.getByRole('button', { name: 'Remove photo' }));

  await waitFor(() => expect(document.querySelectorAll('img[src^="/api/photos/av1"]')).toHaveLength(0));
  expect(screen.getByText('SL')).toBeTruthy();
  expect(requests).toContain('delete /auth/me/avatar');
  expect(document.activeElement).toBe(screen.getByLabelText('Change photo'));
});

test('a failed avatar upload says why and keeps the old avatar', async () => {
  routes['put /auth/me/avatar'] = () => [400, { error: 'That file is not a photo we can read. Use a JPEG or PNG.' }];
  await openDetails({ ...student, avatar: 'av0.webp' });

  await userEvent.upload(screen.getByLabelText('Change photo'), dip);

  expect((await screen.findByRole('alert')).textContent).toBe('That file is not a photo we can read. Use a JPEG or PNG.');
  expect(document.querySelectorAll('img[src="/api/photos/av0.webp?size=thumb"]')).toHaveLength(1);
});

const helpScreens = [
  ['Suggest a tradition', '/suggest', 'post /traditions/suggestions', [['Name', 'title'], ['What is it?', 'description']]],
  ['Send feedback', '/feedback', 'post /feedback', [['Message', 'message']]],
];

async function openHelp(title) {
  signedIn = student;
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('link', { name: title }));
  await screen.findByRole('heading', { name: title });
}

async function fillHelp(fields) {
  for (const [label] of fields) await userEvent.type(screen.getByLabelText(label), `  ${label} text  `);
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
}

test.each(helpScreens)('%s opens from the profile with Back to it', async (title, path) => {
  await openHelp(title);

  expect(window.location.pathname).toBe(path);
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/profile');
});

test("a suggestion's Name takes at most 120 characters, as a tradition's does", async () => {
  await openHelp('Suggest a tradition');
  expect(screen.getByLabelText('Name').maxLength).toBe(120);
});

test.each(helpScreens)('%s sends the trimmed fields, empties the form and says Sent.', async (title, _path, route, fields) => {
  routes[route] = (config) => {
    sent.push(JSON.parse(config.data));
    return [201, {}];
  };
  await openHelp(title);

  await fillHelp(fields);

  const status = await screen.findByRole('status');
  expect(status.textContent).toBe('Sent.');
  expect(document.activeElement).toBe(status);
  expect(sent).toEqual([Object.fromEntries(fields.map(([label, name]) => [name, `${label} text`]))]);
  for (const [label] of fields) expect(screen.getByLabelText(label).value).toBe('');
  await userEvent.type(screen.getByLabelText(fields[0][0]), 'A');
  expect(screen.queryByRole('status')).toBeNull();
});

test.each(helpScreens)('%s keeps the text when sending fails and shows why', async (title, _path, route, fields) => {
  routes[route] = () => [400, { error: 'Too long' }];
  await openHelp(title);

  await fillHelp(fields);

  expect((await screen.findByRole('alert')).textContent).toBe('Too long');
  for (const [label] of fields) expect(screen.getByLabelText(label).value).toBe(`  ${label} text  `);

  routes[route] = () => [500, {}];
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Could not send it. Try again.'));
});

test.each(helpScreens)('while %s is sending, the form, the back arrow and the bar are disabled', async (title, _path, route, fields) => {
  let answer;
  routes[route] = () => new Promise((resolve) => {
    answer = () => resolve([201, {}]);
  });
  await openHelp(title);

  await fillHelp(fields);

  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('aria-disabled')).toBe('true');
  for (const [label] of fields) expect(screen.getByLabelText(label).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Sending...' }).disabled).toBe(true);
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(true);
  await act(async () => answer());
  await screen.findByRole('status');
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('aria-disabled')).toBeNull();
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(false);
});

const adminPickaxe = { ...pickaxe, is_active: true, seasonal: true, tags: [{ tag: 'oncampus' }, { tag: 'event' }] };
const adminFountain = { ...fountain, is_active: true, seasonal: false };
const adminRetired = { ...lightRail, is_active: false, seasonal: false };

// The rows of the admin's list, as their text.
function adminRows() {
  return [...document.querySelectorAll('.admin-traditions a.row')].map((row) => row.textContent);
}

// The traditions the fake server holds; a create or an edit changes them, so the list loads the change.
function serveTraditions(traditions) {
  signedIn = admin;
  routes['get /traditions/all'] = () => [200, traditions];
  routes['post /traditions/upload-image'] = (config) => {
    sent.push(config.data);
    return [201, { image: '/uploads/traditions/new.webp' }];
  };
  routes['post /traditions'] = (config) => {
    const body = JSON.parse(config.data);
    sent.push(body);
    const { tags, ...fields } = body;
    traditions = [{ ...fields, tradition_id: 9, is_active: true, tags: tags.map((tag) => ({ tag })) }, ...traditions];
    return [201, traditions[0]];
  };
  routes['patch /traditions/1'] = (config) => {
    const body = JSON.parse(config.data);
    sent.push(body);
    traditions = traditions.map((t) => (t.tradition_id === 1 ? { ...t, ...body } : t));
    return [200, { tradition: traditions.find((t) => t.tradition_id === 1) }];
  };
}

test('the admin\'s list puts retired traditions last, marks them, and counts both', async () => {
  serveTraditions([adminRetired, adminPickaxe, adminFountain]);
  renderAt('/admin');

  expect(await screen.findByText('2 listed, 1 retired')).toBeTruthy();
  expect(adminRows()).toEqual([
    'Add a tradition',
    'Pass the PickaxeOn campus · Events · Seasonal',
    'Fountain DipOn campus',
    'Ride the Light RailOff campus · Retired',
  ]);
  expect([...document.querySelectorAll('.admin-traditions a.row')].map((row) => row.getAttribute('href'))).toEqual([
    '/admin/traditions/new', '/admin/traditions/1', '/admin/traditions/2', '/admin/traditions/3',
  ]);
  expect(document.querySelector('.admin-tradition-retired').textContent).toContain('Ride the Light Rail');
});

test('searching the admin\'s list filters in the page, by text or tag', async () => {
  serveTraditions([adminRetired, adminPickaxe, adminFountain]);
  renderAt('/admin');
  await screen.findByText('2 listed, 1 retired');

  await userEvent.type(screen.getByLabelText('Search traditions'), 'off campus');
  expect(adminRows()).toEqual(['Add a tradition', 'Ride the Light RailOff campus · Retired']);
  await userEvent.clear(screen.getByLabelText('Search traditions'));
  await userEvent.type(screen.getByLabelText('Search traditions'), 'zzz');
  expect(adminRows()).toEqual(['Add a tradition']);
  expect(screen.getByText('No traditions match.')).toBeTruthy();
  expect(screen.getByText('2 listed, 1 retired')).toBeTruthy();
  expect(requests.filter((r) => r === 'get /traditions/all')).toHaveLength(1);
});

test('the admin\'s list says when it could not load', async () => {
  signedIn = admin;
  routes['get /traditions/all'] = () => [500, { error: 'Server error' }];
  renderAt('/admin');
  await screen.findByText("Couldn't load the traditions.");
  expect(screen.queryByText('Loading...')).toBeNull();
});

async function openNew() {
  renderAt('/admin');
  await userEvent.click(await screen.findByRole('link', { name: 'Add a tradition' }));
  await screen.findByRole('heading', { name: 'New tradition' });
  await screen.findByLabelText('Name');
}

async function fillNew() {
  await userEvent.type(screen.getByLabelText('Name'), '  Test, ignore ');
  await userEvent.type(screen.getByLabelText('Description'), 'Nothing.');
}

test('a new tradition uploads its banner, then posts it with the path, tags and seasonal, then lists it', async () => {
  serveTraditions([adminPickaxe]);
  await openNew();

  await userEvent.upload(screen.getByLabelText('Choose banner'), dip);
  expect(screen.getByAltText('Banner').getAttribute('src')).toBe('blob:dip.jpg');
  expect(screen.getByLabelText('Change banner')).toBeTruthy();
  await fillNew();
  await userEvent.click(screen.getByLabelText('Sports'));
  await userEvent.click(screen.getByLabelText('On campus'));
  await userEvent.click(screen.getByLabelText('Seasonal'));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/admin');
  expect(sent[0].get('image').name).toBe('dip.jpg');
  expect(sent[1]).toEqual({
    title: 'Test, ignore',
    description: 'Nothing.',
    tags: ['oncampus', 'sports'],
    seasonal: true,
    image: '/uploads/traditions/new.webp',
  });
  expect(requests.indexOf('post /traditions/upload-image')).toBeLessThan(requests.indexOf('post /traditions'));
  await screen.findByText('2 listed, 0 retired');
  expect(adminRows()[1]).toBe('Test, ignoreOn campus · Sports · Seasonal');
});

test('a new tradition without a banner or a tag is not sent', async () => {
  serveTraditions([]);
  await openNew();
  await fillNew();
  await userEvent.click(screen.getByLabelText('On campus'));

  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Choose a banner.');

  await userEvent.upload(screen.getByLabelText('Choose banner'), dip);
  await userEvent.click(screen.getByLabelText('On campus'));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByRole('alert').textContent).toBe('Choose at least one tag.');

  expect(requests.some((r) => r.startsWith('post'))).toBe(false);
  expect(window.location.pathname).toBe('/admin/traditions/new');
});

async function openPickaxe(traditions = [adminPickaxe, adminFountain]) {
  serveTraditions(traditions);
  renderAt('/admin');
  await userEvent.click(await screen.findByRole('link', { name: /^Pass the Pickaxe/ }));
  await screen.findByRole('heading', { name: 'Edit tradition' });
  await screen.findByLabelText('Name');
}

test('an edit opens filled in, sends only what changed, and nothing when nothing did', async () => {
  await openPickaxe();
  expect(screen.getByLabelText('Name').value).toBe('Pass the Pickaxe');
  expect(screen.getByAltText('Banner').getAttribute('src')).toBe(pickaxe.image);
  expect(screen.getByLabelText('Events').checked).toBe(true);
  expect(screen.getByLabelText('Sports').checked).toBe(false);
  expect(screen.getByLabelText('Seasonal').checked).toBe(true);

  // Untick and tick again: the same tags in another order are no change.
  await userEvent.click(screen.getByLabelText('On campus'));
  await userEvent.click(screen.getByLabelText('On campus'));
  await userEvent.type(screen.getByLabelText('Name'), ' ');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await expectPath('/admin');
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);

  await userEvent.click(await screen.findByRole('link', { name: /^Pass the Pickaxe/ }));
  await userEvent.clear(await screen.findByLabelText('Name'));
  await userEvent.type(screen.getByLabelText('Name'), 'Rub the Pickaxe');
  await userEvent.click(screen.getByLabelText('Seasonal'));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/admin');
  expect(sent).toEqual([{ title: 'Rub the Pickaxe', seasonal: false }]);
  expect(await screen.findByRole('link', { name: /^Rub the Pickaxe/ })).toBeTruthy();
});

test('a new banner on an edit is uploaded and sent alone', async () => {
  await openPickaxe();
  await userEvent.upload(screen.getByLabelText('Change banner'), dip);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/admin');
  expect(sent[1]).toEqual({ image: '/uploads/traditions/new.webp' });
});

test('retiring asks first; Keep sends nothing, Retire sends it, and Restore brings it back', async () => {
  await openPickaxe();

  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  expect(screen.getByText('Students stop seeing it. Their photos stay.')).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(screen.queryByText('Students stop seeing it. Their photos stay.')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Retire' }));
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);

  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));

  const restore = await screen.findByRole('button', { name: 'Restore' });
  expect(document.activeElement).toBe(restore);
  expect(screen.getByText('Retired')).toBeTruthy();
  expect(window.location.pathname).toBe('/admin/traditions/1');
  await userEvent.click(restore);

  expect(document.activeElement).toBe(await screen.findByRole('button', { name: 'Retire' }));
  expect(screen.queryByText('Retired')).toBeNull();
  expect(sent).toEqual([{ is_active: false }, { is_active: true }]);
});

test('a failed save keeps the form and shows why', async () => {
  await openPickaxe();
  routes['patch /traditions/1'] = () => [400, { error: 'Title must be 1–120 characters' }];

  await userEvent.type(screen.getByLabelText('Name'), '!');
  await userEvent.upload(screen.getByLabelText('Change banner'), dip);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect((await screen.findByRole('alert')).textContent).toBe('Title must be 1–120 characters');
  expect(window.location.pathname).toBe('/admin/traditions/1');
  expect(screen.getByLabelText('Name').value).toBe('Pass the Pickaxe!');
  expect(screen.getByAltText('Banner').getAttribute('src')).toBe('blob:dip.jpg');
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
});

test('while a tradition is saving, the form, the back arrow and the bar are disabled', async () => {
  let answer;
  await openPickaxe();
  routes['patch /traditions/1'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { tradition: adminPickaxe }]);
  });

  await userEvent.type(screen.getByLabelText('Name'), '!');
  // With the retire question open, so its button shows it is not the request that is out.
  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByLabelText('Name').disabled).toBe(true);
  expect(screen.getByLabelText('On campus').disabled).toBe(true);
  expect(screen.getByLabelText('Change banner').disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Retire' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Keep' }).disabled).toBe(true);
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(true);
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer());
  await expectPath('/admin');
});

test.each(['/admin/traditions/999', '/admin/traditions/abc'])('%s says Not found. with the way back', async (path) => {
  serveTraditions([adminPickaxe]);
  renderAt(path);

  await screen.findByText('Not found.');
  expect(screen.queryByLabelText('Name')).toBeNull();
  await userEvent.click(screen.getByRole('link', { name: 'Back' }));
  await expectPath('/admin');
});

test('with no traditions at all, the admin\'s list says so rather than that none match', async () => {
  serveTraditions([]);
  renderAt('/admin');
  await screen.findByText('No traditions yet.');
  expect(screen.queryByText('No traditions match.')).toBeNull();
});

test.each([
  ['/admin/traditions/999', 'get /traditions/tags'],
  ['/admin/traditions/1', 'get /traditions/all'],
  ['/admin/traditions/new', 'get /traditions/tags'],
])('%s says once that it could not load when %s fails', async (path, failing) => {
  serveTraditions([adminPickaxe]);
  routes[failing] = () => [500, { error: 'Server error' }];
  renderAt(path);

  await screen.findByText("Couldn't load this page.");
  expect(screen.queryByText('Not found.')).toBeNull();
  expect(screen.queryByText('Loading...')).toBeNull();
  expect(screen.queryByLabelText('Name')).toBeNull();
});

test('a chosen banner\'s preview is revoked when another is chosen and when the screen goes', async () => {
  serveTraditions([adminPickaxe]);
  await openNew();

  await userEvent.upload(screen.getByLabelText('Choose banner'), dip);
  expect(revoked).toEqual([]);
  await userEvent.upload(screen.getByLabelText('Change banner'), new File(['photo'], 'rail.jpg', { type: 'image/jpeg' }));
  expect(revoked).toEqual(['blob:dip.jpg']);
  await userEvent.click(screen.getByRole('link', { name: 'Back' }));

  await expectPath('/admin');
  expect(revoked).toEqual(['blob:dip.jpg', 'blob:rail.jpg']);
});

test('a save retried after a failure does not upload the same banner again', async () => {
  await openPickaxe();
  const saveRoute = routes['patch /traditions/1'];
  routes['patch /traditions/1'] = () => [500, { error: 'Server error' }];

  await userEvent.upload(screen.getByLabelText('Change banner'), dip);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByRole('alert');
  routes['patch /traditions/1'] = saveRoute;
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/admin');
  expect(requests.filter((r) => r === 'post /traditions/upload-image')).toHaveLength(1);
  expect(sent.at(-1)).toEqual({ image: '/uploads/traditions/new.webp' });
});

// A browser moves focus off a button that becomes disabled; jsdom neither does nor lets it be blurred,
// so focus is moved to the title instead.
async function failPending(answer) {
  await act(async () => screen.getByRole('heading', { name: 'Edit tradition' }).focus());
  await act(async () => answer([500, { error: 'Server error' }]));
  await screen.findByRole('alert');
}

test('a failed retire keeps the question, shows why and gives focus back to Retire', async () => {
  let answer;
  await openPickaxe();
  routes['patch /traditions/1'] = () => new Promise((resolve) => {
    answer = resolve;
  });

  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  expect(screen.getByRole('button', { name: 'Retiring...' }).disabled).toBe(true);
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await failPending(answer);

  expect(screen.getByRole('alert').textContent).toBe('Server error');
  const retire = screen.getByRole('button', { name: 'Retire' });
  expect(retire.disabled).toBe(false);
  expect(document.activeElement).toBe(retire);
  expect(screen.getByText('Students stop seeing it. Their photos stay.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Keep' }).disabled).toBe(false);
  expect(screen.queryByText('Retired')).toBeNull();
});

test('a failed restore stays retired, shows why and gives focus back to Restore', async () => {
  let answer;
  await openPickaxe([{ ...adminPickaxe, is_active: false }]);
  routes['patch /traditions/1'] = () => new Promise((resolve) => {
    answer = resolve;
  });

  await userEvent.click(screen.getByRole('button', { name: 'Restore' }));
  expect(screen.getByRole('button', { name: 'Restoring...' }).disabled).toBe(true);
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await failPending(answer);

  expect(screen.getByRole('alert').textContent).toBe('Server error');
  const restore = screen.getByRole('button', { name: 'Restore' });
  expect(restore.disabled).toBe(false);
  expect(document.activeElement).toBe(restore);
  expect(screen.getByText('Retired')).toBeTruthy();
});

// The tradition screen opened on top of the inbox, so the browser's back button leaves it.
async function openPickaxeOverInbox() {
  serveTraditions([adminPickaxe]);
  window.history.pushState({}, '', '/admin/inbox');
  renderAt('/admin/traditions/1');
  await screen.findByLabelText('Name');
}

test.each([
  ['a save', async () => {
    await userEvent.type(screen.getByLabelText('Name'), '!');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  }],
  ['a retire', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
    await userEvent.click(screen.getByRole('button', { name: 'Retire' }));
  }],
])('%s answering after the screen is gone stays where the admin went', async (_name, act1) => {
  let answer;
  await openPickaxeOverInbox();
  routes['patch /traditions/1'] = () => new Promise((resolve) => {
    answer = () => resolve([200, { tradition: { ...adminPickaxe, is_active: false } }]);
  });
  await act1();

  await act(async () => window.history.back());
  await expectPath('/admin/inbox');
  const heading = await screen.findByRole('heading', { name: 'Inbox' });
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer());

  expect(window.location.pathname).toBe('/admin/inbox');
  expect(screen.getByRole('heading', { name: 'Inbox' })).toBe(heading);
  expect(screen.queryByRole('alert')).toBeNull();
});

const sender = { user_id: 1, username: 'sam', first_name: 'Sam', last_name: 'Lee' };
const rockSuggestion = {
  suggestion_id: 3,
  title: 'Paint the rock',
  description: 'Paint the rock by the library.',
  status: 'pending',
  submitted_at: '2026-12-20T12:00:00.000Z',
  reviewed_at: null,
  user: sender,
};
const swimSuggestion = {
  ...rockSuggestion,
  suggestion_id: 2,
  title: 'Night swim',
  status: 'denied',
  submitted_at: '2026-12-10T12:00:00.000Z',
  reviewed_at: '2026-12-12T12:00:00.000Z',
};
const wallSuggestion = {
  ...rockSuggestion,
  suggestion_id: 1,
  title: 'Climb the wall',
  status: 'approved',
  submitted_at: '2026-12-01T12:00:00.000Z',
  reviewed_at: '2026-12-02T12:00:00.000Z',
};
const mapFeedback = {
  feedback_id: 5,
  message: 'Add a campus map.\nWith the dorms on it.',
  status: 'unread',
  submitted_at: '2026-12-18T12:00:00.000Z',
  user: sender,
};
const praiseFeedback = { ...mapFeedback, feedback_id: 4, message: 'Logging is quick.', status: 'read', submitted_at: '2026-12-15T12:00:00.000Z' };

// The inbox the fake server holds, signed in as the admin; the requests that change it are recorded in sent.
function serveInbox(suggestions = [rockSuggestion, swimSuggestion, wallSuggestion], feedback = [mapFeedback, praiseFeedback]) {
  signedIn = admin;
  routes['get /traditions/suggestions'] = () => [200, { suggestions }];
  routes['get /feedback'] = () => [200, { feedback }];
  for (const s of suggestions) {
    routes[`patch /traditions/suggestions/${s.suggestion_id}/review`] = (config) => {
      sent.push(JSON.parse(config.data));
      return [200, { suggestion: { ...s, status: 'denied' } }];
    };
  }
  for (const f of feedback) {
    routes[`patch /feedback/${f.feedback_id}/status`] = (config) => {
      sent.push(JSON.parse(config.data));
      return [200, { feedback: { ...f, ...JSON.parse(config.data) } }];
    };
  }
}

function inboxRows() {
  return [...document.querySelectorAll('.inbox a.row')].map((row) => row.textContent);
}

test('the inbox shows the new ones first by default, both kinds newest first, with the counts', async () => {
  serveInbox();
  renderAt('/admin/inbox');

  expect(await screen.findByText('2 new')).toBeTruthy();
  expect(screen.getByLabelText('New 2').checked).toBe(true);
  expect(screen.getByLabelText('All 5').checked).toBe(false);
  expect(inboxRows()).toEqual([
    'Paint the rockSuggestion from Sam Lee · Dec 20New',
    'Add a campus map. With the dorms on it.Feedback from Sam Lee · Dec 18New',
  ]);
  expect([...document.querySelectorAll('.inbox a.row')].map((row) => row.getAttribute('href'))).toEqual([
    '/admin/inbox/suggestions/3', '/admin/inbox/feedback/5',
  ]);
  expect(document.querySelectorAll('.inbox-new')).toHaveLength(2);

  await userEvent.click(screen.getByLabelText('All 5'));
  expect(inboxRows()).toEqual([
    'Paint the rockSuggestion from Sam Lee · Dec 20New',
    'Add a campus map. With the dorms on it.Feedback from Sam Lee · Dec 18New',
    'Logging is quick.Feedback from Sam Lee · Dec 15',
    'Night swimSuggestion from Sam Lee · Dec 10Dismissed',
    'Climb the wallSuggestion from Sam Lee · Dec 1Added',
  ]);
  expect(document.querySelectorAll('.inbox-new')).toHaveLength(2);
});

test('the inbox says when nothing is new', async () => {
  serveInbox([swimSuggestion], []);
  renderAt('/admin/inbox');

  expect(await screen.findByText('Nothing new.')).toBeTruthy();
  expect(screen.getByText('0 new')).toBeTruthy();
  await userEvent.click(screen.getByLabelText('All 1'));
  expect(screen.queryByText('Nothing new.')).toBeNull();
  expect(inboxRows()).toHaveLength(1);
});

test('the inbox says when there is nothing at all', async () => {
  serveInbox([], []);
  renderAt('/admin/inbox');

  await screen.findByText('Nothing new.');
  await userEvent.click(screen.getByLabelText('All 0'));
  expect(screen.getByText('Nothing here yet.')).toBeTruthy();
});

test('the inbox says when it could not load, and claims nothing before it answers', async () => {
  let answer;
  serveInbox();
  routes['get /feedback'] = () => new Promise((resolve) => {
    answer = resolve;
  });
  renderAt('/admin/inbox');

  expect((await screen.findByLabelText('New')).checked).toBe(true);
  expect(screen.getByText('Loading...')).toBeTruthy();
  expect(screen.queryByText('Nothing new.')).toBeNull();
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer([500, { error: 'Server error' }]));

  expect(await screen.findByText("Couldn't load the inbox.")).toBeTruthy();
  expect(screen.queryByText('Loading...')).toBeNull();
  expect(screen.queryByText('Nothing new.')).toBeNull();
});

async function openRock() {
  serveInbox();
  renderAt('/admin/inbox');
  await userEvent.click(await screen.findByRole('link', { name: /^Paint the rock/ }));
  await screen.findByRole('heading', { name: 'Paint the rock' });
}

test('a suggestion opens on its own screen with what was suggested, by whom and when', async () => {
  await openRock();

  expect(window.location.pathname).toBe('/admin/inbox/suggestions/3');
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Suggestion' }));
  expect(screen.getByText('Paint the rock by the library.')).toBeTruthy();
  expect(screen.getByText('From Sam Lee · Dec 20, 2026')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Turn into a tradition' }).getAttribute('href')).toBe('/admin/traditions/new');
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/admin/inbox');
});

test('dismissing asks first; Keep sends nothing, Dismiss sends deny and returns to the inbox', async () => {
  await openRock();

  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.getByText('Dismiss this suggestion?')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Turn into a tradition' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dismiss' }));
  expect(sent).toEqual([]);

  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

  await expectPath('/admin/inbox');
  expect(sent).toEqual([{ action: 'deny' }]);
  expect(await screen.findByRole('heading', { name: 'Inbox' })).toBeTruthy();
});

test('a failed dismiss shows why, keeps the question and gives focus back to Dismiss', async () => {
  let answer;
  await openRock();
  routes['patch /traditions/suggestions/3/review'] = () => new Promise((resolve) => {
    answer = resolve;
  });

  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.getByRole('button', { name: 'Dismissing...' }).disabled).toBe(true);
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('aria-disabled')).toBe('true');
  expect(document.querySelector('.shell-bar').hasAttribute('inert')).toBe(true);
  await act(async () => screen.getByRole('heading', { name: 'Suggestion' }).focus());
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer([500, { error: 'Server error' }]));

  expect((await screen.findByRole('alert')).textContent).toBe('Server error');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.getByText('Dismiss this suggestion?')).toBeTruthy();
  expect(window.location.pathname).toBe('/admin/inbox/suggestions/3');
});

test('dismissing a suggestion handled meanwhile says Already handled. and stays', async () => {
  await openRock();
  routes['patch /traditions/suggestions/3/review'] = () => [404, { error: 'Not found' }];

  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));

  expect((await screen.findByRole('alert')).textContent).toBe('Already handled.');
  expect(window.location.pathname).toBe('/admin/inbox/suggestions/3');
});

test.each([
  [2, 'Dismissed Dec 12, 2026'],
  [1, 'Added Dec 2, 2026'],
])('handled suggestion %s shows its outcome and date and no actions', async (id, outcome) => {
  serveInbox();
  renderAt(`/admin/inbox/suggestions/${id}`);

  expect(await screen.findByText(outcome)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Turn into a tradition' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
});

test.each([
  '/admin/inbox/suggestions/999', '/admin/inbox/suggestions/abc', '/admin/inbox/feedback/999', '/admin/inbox/feedback/abc',
])('%s says Not found. with the way back', async (path) => {
  serveInbox();
  renderAt(path);

  await screen.findByText('Not found.');
  expect(sent).toEqual([]);
  await userEvent.click(screen.getByRole('link', { name: 'Back' }));
  await expectPath('/admin/inbox');
});

test('unread feedback opens whole and is marked read once, even under StrictMode', async () => {
  serveInbox();
  window.history.pushState({}, '', '/admin/inbox/feedback/5');
  render(<StrictMode><App /></StrictMode>);

  const message = await screen.findByText(/^Add a campus map\./);
  expect(message.textContent).toBe('Add a campus map.\nWith the dorms on it.');
  expect(screen.getByText('From Sam Lee · Dec 18, 2026')).toBeTruthy();
  await waitFor(() => expect(sent).toEqual([{ status: 'read' }]));
  expect(requests.filter((r) => r === 'patch /feedback/5/status')).toHaveLength(1);
});

test('feedback already read is not sent again', async () => {
  serveInbox();
  renderAt('/admin/inbox/feedback/4');

  await screen.findByText('Logging is quick.');
  expect(screen.getByRole('button', { name: 'Mark as unread' })).toBeTruthy();
  expect(requests.some((r) => r.startsWith('patch'))).toBe(false);
});

test('Mark as unread sends it and returns to the inbox; a failure says why and stays', async () => {
  serveInbox();
  renderAt('/admin/inbox/feedback/4');
  await screen.findByText('Logging is quick.');
  const markRoute = routes['patch /feedback/4/status'];

  routes['patch /feedback/4/status'] = () => [500, { error: 'Server error' }];
  await userEvent.click(screen.getByRole('button', { name: 'Mark as unread' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Server error');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mark as unread' }));
  expect(window.location.pathname).toBe('/admin/inbox/feedback/4');

  routes['patch /feedback/4/status'] = markRoute;
  await userEvent.click(screen.getByRole('button', { name: 'Mark as unread' }));
  await expectPath('/admin/inbox');
  expect(sent).toEqual([{ status: 'unread' }]);
});

async function turnRockIntoTradition() {
  await openRock();
  serveTraditions([adminPickaxe]);
  await userEvent.click(screen.getByRole('link', { name: 'Turn into a tradition' }));
  await screen.findByRole('heading', { name: 'New tradition' });
  await screen.findByLabelText('Name');
}

test('turning a suggestion into a tradition fills in the form, sends suggestion_id and returns to the inbox', async () => {
  await turnRockIntoTradition();

  expect(screen.getByLabelText('Name').value).toBe('Paint the rock');
  expect(screen.getByLabelText('Description').value).toBe('Paint the rock by the library.');
  expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/admin/inbox/suggestions/3');
  await userEvent.upload(screen.getByLabelText('Choose banner'), dip);
  await userEvent.click(screen.getByLabelText('Events'));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  await expectPath('/admin/inbox');
  expect(sent[1]).toEqual({
    title: 'Paint the rock',
    description: 'Paint the rock by the library.',
    tags: ['event'],
    seasonal: false,
    image: '/uploads/traditions/new.webp',
    suggestion_id: 3,
  });
  expect(await screen.findByRole('heading', { name: 'Inbox' })).toBeTruthy();
});

test('a suggestion handled meanwhile answers 404: Already handled. shows and the form stays', async () => {
  await turnRockIntoTradition();
  routes['post /traditions'] = () => [404, { error: 'Not found' }];

  await userEvent.type(screen.getByLabelText('Name'), ' at night');
  await userEvent.upload(screen.getByLabelText('Choose banner'), dip);
  await userEvent.click(screen.getByLabelText('Events'));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect((await screen.findByRole('alert')).textContent).toBe('Already handled.');
  expect(window.location.pathname).toBe('/admin/traditions/new');
  expect(screen.getByLabelText('Name').value).toBe('Paint the rock at night');
  expect(screen.getByLabelText('Events').checked).toBe(true);
  expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
});

test('a feedback row holds only the start of a long message, on one line', async () => {
  serveInbox([], [{ ...mapFeedback, message: `${'word '.repeat(30)}\n\nend` }]);
  renderAt('/admin/inbox');

  const row = await screen.findByRole('link', { name: /^word word/ });
  expect(row.querySelector('.inbox-text-main').textContent).toBe(`${'word '.repeat(12).trimEnd()}…`);
});

test('Mark as unread waits until the read-on-open request has answered', async () => {
  let answer;
  serveInbox();
  const markRoute = routes['patch /feedback/5/status'];
  routes['patch /feedback/5/status'] = (config) => new Promise((resolve) => {
    answer = () => resolve(markRoute(config));
  });
  renderAt('/admin/inbox/feedback/5');

  const row = await screen.findByRole('button', { name: 'Mark as unread' });
  expect(row.disabled).toBe(true);
  await waitFor(() => expect(answer).toBeTypeOf('function'));
  await act(async () => answer());
  await waitFor(() => expect(row.disabled).toBe(false));

  routes['patch /feedback/5/status'] = markRoute;
  await userEvent.click(row);
  await expectPath('/admin/inbox');
  expect(sent).toEqual([{ status: 'read' }, { status: 'unread' }]);
});
