// Keeps what has been made or opened on this device, so that it works again without internet:
// every recording of the listener's voice, and the Bible text they have opened.
import { tidyReading } from './tidyReading';
import { Delivery, directText } from './voiceStyle';
import { askVoiceServer, isHosted } from './api';

export interface VoiceRequest {
  endpoint: string;
  voiceId: string | null;
  text: string;
  contentId: string;
  style: Delivery;
  stress?: number[];
}

type Store = 'voice' | 'bible';

const wait = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

let opening: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (!opening) {
    const request = indexedDB.open('faithcom-offline', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('voice');
      request.result.createObjectStore('bible');
    };
    opening = wait(request);
    opening.catch(() => { opening = null; }); // try again next time
  }
  return opening;
}

async function read<T>(name: Store, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return wait(run((await openDb()).transaction(name).objectStore(name)));
}

/** Make one change and wait until it is really saved. */
async function write(name: Store, run: (store: IDBObjectStore) => void): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(name, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
    run(tx.objectStore(name));
  });
}

// ---------- Voice ----------

/** The same words said the same way by the same voice are one recording, wherever they are used. */
export const voiceKey = (r: VoiceRequest) => [r.endpoint, r.voiceId, directText(r.text, r.style, r.stress)].join('|');

const toDataUri = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

const making = new Map<string, Promise<string>>(); // asked for twice at once: made, and paid for, only once

/** A recording as a data URI: the saved one if there is one, otherwise newly made and saved. Knocks are taken out. */
export function getVoiceAudio(r: VoiceRequest): Promise<string> {
  const key = voiceKey(r);
  let request = making.get(key);
  if (!request) {
    request = findOrMake(r, key).then(tidyReading).finally(() => making.delete(key));
    making.set(key, request);
  }
  return request;
}

async function findOrMake(r: VoiceRequest, key: string): Promise<string> {
  try {
    const saved = await read<Blob | undefined>('voice', (s) => s.get(key));
    if (saved) return await toDataUri(saved);
  } catch (e) {
    console.error('Could not look for a saved recording', e);
  }
  const { endpoint, ...rest } = r;
  const body = isHosted(endpoint) ? { voiceId: r.voiceId, text: directText(r.text, r.style, r.stress) } : rest;
  const src: string = (await askVoiceServer(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).audioBase64;
  try {
    const blob = await (await fetch(src)).blob();
    await write('voice', (s) => s.put(blob, key));
  } catch (e) {
    console.error('Could not save the recording; it still plays now', e);
  }
  return src;
}

/** How many of these recordings are saved on this device. */
export async function countSaved(requests: VoiceRequest[]): Promise<number> {
  const store = (await openDb()).transaction('voice').objectStore('voice');
  const found = await Promise.all(requests.map((r) => wait(store.count(voiceKey(r)))));
  return found.filter(Boolean).length;
}

export async function savedVoiceSize(): Promise<{ count: number; bytes: number }> {
  const blobs = await read<Blob[]>('voice', (s) => s.getAll());
  return { count: blobs.length, bytes: blobs.reduce((t, b) => t + b.size, 0) };
}

export const clearSavedVoice = () => write('voice', (s) => s.clear());

export const clearSavedText = () => write('bible', (s) => s.clear());

// ---------- Bible text ----------

/** Text saved earlier, otherwise loaded and saved. The words of a Bible do not change, so it is never refetched. */
export async function savedText<T extends unknown[]>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const saved = await read<T | undefined>('bible', (s) => s.get(key));
    if (saved) return saved;
  } catch (e) {
    console.error('Could not look for saved text', e);
  }
  const value = await load();
  if (value.length) write('bible', (s) => s.put(value, key)).catch((e) => console.error('Could not save the text', e));
  return value;
}
