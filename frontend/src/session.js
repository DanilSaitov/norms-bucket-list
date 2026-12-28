import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from './api';

export const SessionContext = createContext();

export function useSession() {
  return useContext(SessionContext);
}

// user is undefined until /auth/me answers, then the user or null. failed is true while nobody is
// known because the last read failed with something other than a 401.
export function useSessionState() {
  const [user, setUserState] = useState();
  const [failed, setFailed] = useState(false);
  // The user as last set, for callbacks that outlive the render they came from.
  const current = useRef();
  const latest = useRef(0);

  const show = useCallback((next, failure = false) => {
    current.current = next;
    setUserState(next);
    setFailed(failure);
  }, []);

  // Every change counts as newer than any re-read already in flight, so a late answer cannot undo it.
  const change = useCallback((next) => {
    latest.current += 1;
    show(next);
  }, [show]);

  // A saved user counts only while that account is still the one signed in.
  const setUser = useCallback((next) => {
    if (next.user_id === current.current?.user_id) change(next);
  }, [change]);

  // Only a 401 means signed out. Any other failure keeps a known user, and with nobody known says so.
  const refresh = useCallback(() => {
    const asked = ++latest.current;
    setFailed(false);
    const answer = (next, failure) => {
      if (asked === latest.current) show(next, failure);
      return next;
    };
    return api.get('/auth/me').then(({ data }) => answer(data.user), (error) => {
      if (error.response?.status === 401) return answer(null);
      if (!current.current) answer(undefined, true);
    });
  }, [show]);

  // After a login or sign-up the account may be another one, so the user known before is not kept.
  const signedIn = useCallback(() => {
    show(undefined);
    return refresh();
  }, [show, refresh]);

  // A 401 can also mean a wrong current password, so ask the server instead of signing out.
  useEffect(() => {
    const id = api.interceptors.response.use(undefined, (error) => {
      const { method, url } = error.config;
      if (error.response?.status === 401 && !(method === 'get' && url === '/auth/me')) refresh();
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(id);
  }, [refresh]);

  const logout = async () => {
    await api.post('/auth/logout');
    change(null);
  };

  return { user, failed, setUser, refresh, signedIn, logout };
}
