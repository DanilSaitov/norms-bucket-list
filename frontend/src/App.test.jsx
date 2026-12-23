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

const defaultRoutes = {
  'get /auth/me': () => (signedIn ? [200, { user: signedIn }] : [401, { error: 'Not authenticated' }]),
  'post /auth/logout': () => {
    signedIn = null;
    return [200, {}];
  },
  'get /traditions': () => [200, []],
  'get /entries': () => [200, { entries: [] }],
  'get /feedback': () => [200, { feedback: [] }],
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
URL.revokeObjectURL = () => {};

beforeEach(() => {
  signedIn = null;
  routes = { ...defaultRoutes };
  requests = [];
  sent = [];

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

test('signed out, admin pages end on login', async () => {
  renderAt('/admin');
  await expectPath('/login');
});

test('a student at /admin ends on /home', async () => {
  signedIn = student;
  renderAt('/admin');
  await expectPath('/home');
});

test('an admin at /home ends on /admin', async () => {
  signedIn = admin;
  renderAt('/home');
  await expectPath('/admin');
});

test.each(['/staff', '/help', '/admin/anything', '/completed'])('%s ends on the landing page', async (path) => {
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
  ['/admin/feedback', admin, ['Home', 'Traditions', 'Suggestions', 'Feedback', 'Profile'], [], 'Feedback'],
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
  await waitFor(() => expect(answer).toBeTruthy());
  expect(screen.queryByText('No traditions available yet.')).toBeNull();
  await act(async () => answer());
  expect(screen.getByText('No traditions available yet.')).toBeTruthy();
});

test('Home says the traditions could not load when the request fails', async () => {
  signedIn = student;
  routes['get /traditions'] = () => [500, { error: 'Server error' }];
  renderAt('/home');

  await screen.findByText("Couldn't load the traditions.");
  expect(screen.queryByText('No traditions available yet.')).toBeNull();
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

  await act(async () => window.history.back());
  await expectPath('/home');
  await act(async () => answer());

  expect(window.location.pathname).toBe('/home');
  expect(screen.getByRole('heading', { name: 'Traditions' })).toBeTruthy();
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
  ['Send feedback', '/feedback', 'post /feedback', [['Subject', 'subject'], ['Message', 'message']]],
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
