export interface Confession {
  id: string;
  title: string;
  text: string;
  category: string;
}

const DEFAULT_CONFESSIONS: Record<string, Confession> = {
  'identity-1': { id: 'identity-1', title: 'I am a New Creation', text: 'I am a new creation in Christ. The old has passed away; behold, the new has come.', category: 'identity' },
  'peace-1': { id: 'peace-1', title: 'Rest in the Storm', text: 'I have the peace of God which transcends all understanding guarding my heart and mind.', category: 'peace' },
  'provision-1': { id: 'provision-1', title: 'Abundant Grace', text: 'My God shall supply all my needs according to His riches in glory.', category: 'provision' },
  'healing-1': { id: 'healing-1', title: 'Restoration', text: 'I am healed and restored. He sent His word and healed me.', category: 'healing' }
};

export function getConfessions(): Record<string, Confession> {
  const stored = localStorage.getItem('faithcom-confessions');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {}
  }
  return DEFAULT_CONFESSIONS;
}

export function saveConfession(confession: Confession) {
  const confessions = getConfessions();
  confessions[confession.id] = confession;
  localStorage.setItem('faithcom-confessions', JSON.stringify(confessions));
}
