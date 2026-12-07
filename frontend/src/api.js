import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export function photoUrl(name, size) {
  return `/api/photos/${name}${size ? `?size=${size}` : ''}`;
}

export default api;
