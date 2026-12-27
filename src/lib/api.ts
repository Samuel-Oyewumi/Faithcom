import { Capacitor } from '@capacitor/core';

/** True inside the phone app, false in a browser. */
export const isApp = Capacitor.isNativePlatform();

const KEY = 'faithcom-server';

/** The phone app carries its own pages, so it has to be told where the voice server is. */
export const getServer = (): string => localStorage.getItem(KEY) ?? import.meta.env.VITE_SERVER_URL ?? '';

export function saveServer(address: string) {
  const clean = address.trim().replace(/\/+$/, '');
  localStorage.setItem(KEY, clean && !/^https?:\/\//.test(clean) ? `http://${clean}` : clean);
}

/** In a browser the server is wherever the page came from. */
export const apiUrl = (path: string) => (isApp ? getServer() + path : path);
