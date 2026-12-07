import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from './api';

export const SessionContext = createContext();

export function useSession() {
  return useContext(SessionContext);
}

// user is undefined until the first /auth/me answers, then the user or null.
export function useSessionState() {
  const [user, setUserState] = useState();
  const latest = useRef(0);

  // Every change counts as newer than any re-read already in flight, so a late answer cannot undo it.
  const setUser = useCallback((next) => {
    latest.current += 1;
    setUserState(next);
  }, []);

  const refresh = useCallback(() => {
    const asked = ++latest.current;
    const answer = (next) => {
      if (asked === latest.current) setUserState(next);
      return next;
    };
    return api.get('/auth/me').then(({ data }) => answer(data.user), () => answer(null));
  }, []);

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
    try {
      await api.post('/auth/logout');
      setUser(null);
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return { user, setUser, refresh, logout };
}
