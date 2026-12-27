import { useSyncExternalStore } from 'react';

// The user's own background sounds. The files stay in this browser (IndexedDB) and are never uploaded.
export interface OwnSound {
  id: string; // starts with "own-"
  label: string;
  duration: number; // seconds
  blob: Blob;
}

export const isOwnSound = (id: string) => id.startsWith('own-');

const MAX_BYTES = 200 * 1024 * 1024;
// A download has to unpack the sound in memory. An MP3 can be cut to length first; other types cannot.
const MAX_OTHER_SECONDS = 15 * 60;
export const isMp3 = (blob: Blob) => /mpeg|mp3/i.test(blob.type);

let sounds: OwnSound[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const publish = (next: OwnSound[]) => {
  sounds = next;
  listeners.forEach((l) => l());
};

const wait = <T,>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

function openDb(): Promise<IDBDatabase> {
  const request = indexedDB.open('faithcom', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('sounds', { keyPath: 'id' });
  return wait(request);
}

/** Run one change and wait until it is really saved. */
async function change(run: (store: IDBObjectStore) => void) {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('sounds', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error);
      run(tx.objectStore('sounds'));
    });
  } finally {
    db.close();
  }
}

function loadOwnSounds() {
  loading ??= (async () => {
    const db = await openDb();
    try {
      publish(await wait(db.transaction('sounds').objectStore('sounds').getAll()));
    } finally {
      db.close();
    }
  })().catch((e) => {
    loading = null; // try again next time
    console.error('Could not open your sounds', e);
  });
  return loading;
}

export async function getOwnSound(id: string): Promise<OwnSound> {
  await loadOwnSounds();
  const sound = sounds.find((s) => s.id === id);
  if (!sound) throw new Error('That sound is no longer saved on this device');
  return sound;
}

const measure = (file: Blob) =>
  new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const finish = (seconds: number) => {
      URL.revokeObjectURL(url);
      resolve(seconds);
    };
    audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : 0);
    audio.onerror = () => finish(0);
    audio.src = url;
  });

/** Save a sound file. Throws an Error whose message can be shown to the user. */
export async function addOwnSound(file: File): Promise<OwnSound> {
  if (file.size > MAX_BYTES) throw new Error('That file is over 200 MB. Try a shorter one.');
  const duration = await measure(file);
  if (!duration) throw new Error('That file could not be played. Try an MP3, M4A or WAV.');
  if (duration > MAX_OTHER_SECONDS && !isMp3(file)) throw new Error('A sound longer than 15 minutes needs to be an MP3.');
  await loadOwnSounds();
  const label = file.name.replace(/\.[^.]+$/, '').replace(/[_\s]+/g, ' ').trim() || 'My sound';
  const sound: OwnSound = { id: `own-${Date.now()}`, label, duration, blob: file };
  try {
    await change((store) => store.put(sound));
  } catch (e) {
    console.error(e);
    throw new Error('There is not enough space in this browser to save that file.');
  }
  publish([...sounds, sound]);
  return sound;
}

export async function deleteOwnSound(id: string) {
  await change((store) => store.delete(id));
  publish(sounds.filter((s) => s.id !== id));
}

export async function deleteAllOwnSounds() {
  await change((store) => store.clear());
  publish([]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  loadOwnSounds();
  return () => void listeners.delete(listener);
};

export const useOwnSounds = () => useSyncExternalStore(subscribe, () => sounds);
