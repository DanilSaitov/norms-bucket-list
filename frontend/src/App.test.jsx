import { beforeEach, expect, test, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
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

// The user whose cookie the fake server would accept, or null.
let signedIn;
let routes;
let requests;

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

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });

  signedIn = null;
  routes = { ...defaultRoutes };
  requests = [];

  api.defaults.adapter = async (config) => {
    const key = `${config.method} ${config.url}`;
    requests.push(key);
    const [status, data] = routes[key] ? await routes[key]() : [404, { error: 'Not found' }];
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

test.each(['/staff', '/help', '/admin/anything'])('%s ends on the landing page', async (path) => {
  signedIn = admin;
  renderAt(path);
  await expectPath('/');
});

test.each([
  ['/feedback', student],
  ['/admin/feedback', admin],
])('logout from %s ends the session', async (path, user) => {
  signedIn = user;
  renderAt(path);
  await userEvent.click(await screen.findByRole('button', { name: 'Logout' }));
  await expectPath('/login');
  expect(requests).toContain('post /auth/logout');
});

test('a signed-in student loading /profile stays there', async () => {
  signedIn = student;
  renderAt('/profile');
  await screen.findByRole('heading', { name: 'Your profile' });
  expect(window.location.pathname).toBe('/profile');
});

test('logging in lands on /home', async () => {
  routes['post /auth/login'] = () => {
    signedIn = student;
    return [200, { user: student }];
  };
  renderAt('/login');

  await userEvent.type(screen.getByLabelText('UNCC Email'), student.email);
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Login' }));

  await expectPath('/home');
});

test('a data request answering 401 for an expired session ends on login', async () => {
  signedIn = student;
  routes['get /entries'] = () => {
    signedIn = null;
    return [401, { error: 'Not authenticated' }];
  };
  renderAt('/completed');
  await expectPath('/login');
});

test('a wrong current password stays on Profile and shows the message', async () => {
  signedIn = student;
  routes['patch /auth/password'] = () => [401, { error: 'Current password is incorrect' }];
  renderAt('/profile');

  await userEvent.type(await screen.findByLabelText('Current password'), 'wrong-password');
  await userEvent.type(screen.getByLabelText('New password'), 'new-password');
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'new-password');
  await userEvent.click(screen.getByRole('button', { name: 'Update password' }));

  await screen.findByText('Current password is incorrect');
  await waitFor(() => expect(requests.filter((r) => r === 'get /auth/me')).toHaveLength(2));
  expect(window.location.pathname).toBe('/profile');
  expect(screen.getByRole('heading', { name: 'Your profile' })).toBeTruthy();
});

test('moving to another signed-in page re-reads the session without a loading screen', async () => {
  signedIn = student;
  renderAt('/home');
  await userEvent.click(await screen.findByRole('link', { name: 'Suggest Tradition' }));

  expect(screen.getByRole('heading', { name: 'Suggest a Tradition' })).toBeTruthy();
  await waitFor(() => expect(requests.filter((r) => r === 'get /auth/me')).toHaveLength(2));
});

test('a different account signed in elsewhere remounts the page with its details', async () => {
  signedIn = student;
  renderAt('/home');
  const profileLink = await screen.findByRole('link', { name: /Sam Lee/ });

  signedIn = { ...student, user_id: 3, username: 'alex', first_name: 'Alex' };
  await userEvent.click(profileLink);

  await waitFor(() => expect(screen.getByLabelText('First name').value).toBe('Alex'));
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

  await userEvent.type(screen.getByLabelText('UNCC Email'), student.email);
  await userEvent.type(screen.getByLabelText('Password'), 'password123');
  await userEvent.click(screen.getByRole('button', { name: 'Login' }));
  await screen.findByText('Invalid email or password');

  routes['post /auth/login'] = () => {
    signedIn = student;
    return [200, { user: student }];
  };
  await userEvent.click(screen.getByRole('button', { name: 'Login' }));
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
  renderAt('/profile');
  await userEvent.click(await screen.findByRole('button', { name: 'Save profile' }));
  await expectPath('/login');
});

test('completed traditions finishes loading when entries fail', async () => {
  signedIn = student;
  routes['get /entries'] = () => [500, { error: 'Server error' }];
  renderAt('/completed');
  await screen.findByRole('heading', { name: 'Completed Traditions' });
  expect(screen.getByRole('button', { name: 'Logout' })).toBeTruthy();
});
