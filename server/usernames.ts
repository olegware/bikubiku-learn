// Student usernames: two easy English words + two digits, e.g. "maple-river-38".
// Words are common A1–A2 nouns and adjectives, 3–6 letters, chosen to be easy
// for Japanese students to read and type. Digits are 2–9 only, so nobody has
// to tell 0 from O or 1 from l.

export const USERNAME_WORDS: readonly string[] = [
  'apple', 'baby', 'bag', 'ball', 'band', 'bank', 'beach', 'bean', 'bear', 'bed',
  'bee', 'bell', 'bike', 'bird', 'black', 'blue', 'boat', 'bone', 'book', 'box',
  'bread', 'brick', 'brown', 'bus', 'cake', 'camp', 'candy', 'cap', 'car', 'card',
  'cat', 'chair', 'chalk', 'cheese', 'city', 'clock', 'cloud', 'coat', 'coffee', 'coin',
  'cook', 'cool', 'corn', 'cow', 'crab', 'cream', 'cup', 'dance', 'deer', 'desk',
  'dish', 'dog', 'doll', 'door', 'dream', 'dress', 'drum', 'duck', 'early', 'earth',
  'east', 'easy', 'egg', 'farm', 'fast', 'field', 'film', 'fire', 'fish', 'flag',
  'flower', 'fog', 'food', 'forest', 'fox', 'fresh', 'frog', 'fruit', 'game', 'garden',
  'gift', 'glass', 'goat', 'gold', 'grape', 'grass', 'green', 'guitar', 'hall', 'happy',
  'hat', 'heart', 'hill', 'home', 'honey', 'horse', 'hot', 'house', 'ice', 'island',
  'jam', 'jelly', 'juice', 'jump', 'key', 'king', 'kite', 'kiwi', 'lake', 'lamp',
  'leaf', 'lemon', 'light', 'lily', 'lion', 'long', 'lucky', 'lunch', 'map', 'maple',
  'march', 'melon', 'milk', 'mint', 'moon', 'mouse', 'movie', 'music', 'nest', 'new',
  'night', 'noodle', 'north', 'nut', 'ocean', 'olive', 'onion', 'orange', 'owl', 'paint',
  'panda', 'paper', 'park', 'party', 'peach', 'pear', 'pen', 'pencil', 'piano', 'pig',
  'pink', 'pizza', 'plane', 'plant', 'plum', 'pond', 'pool', 'quick', 'quiet', 'rabbit',
  'rain', 'red', 'rice', 'ring', 'river', 'road', 'robot', 'rock', 'roof', 'room',
  'rose', 'salad', 'salt', 'sand', 'school', 'sea', 'seed', 'sheep', 'shell', 'ship',
  'shoe', 'shop', 'silver', 'sky', 'sleep', 'slow', 'smile', 'snow', 'soap', 'soft',
  'song', 'soup', 'south', 'space', 'spoon', 'spring', 'star', 'stone', 'storm', 'sugar',
  'summer', 'sun', 'sunny', 'sweet', 'swim', 'table', 'tea', 'tent', 'tiger', 'toast',
  'tomato', 'top', 'town', 'toy', 'train', 'tree', 'truck', 'tulip', 'violin', 'walk',
  'warm', 'watch', 'water', 'wave', 'west', 'whale', 'wheel', 'white', 'wind', 'window',
  'winter', 'wolf', 'wood', 'world', 'yellow', 'yogurt', 'zebra', 'zoo', 'acorn', 'banana',
  'berry', 'cherry', 'cocoa', 'daisy', 'puppy', 'eagle', 'koala', 'mango', 'otter', 'pepper',
];

const DIGITS = '23456789';

export function randomUsername(rand: () => number = secureRandom): string {
  const n = USERNAME_WORDS.length;
  const a = Math.floor(rand() * n);
  let b = Math.floor(rand() * (n - 1));
  if (b >= a) b += 1; // two different words
  const d1 = DIGITS[Math.floor(rand() * DIGITS.length)];
  const d2 = DIGITS[Math.floor(rand() * DIGITS.length)];
  return `${USERNAME_WORDS[a]}-${USERNAME_WORDS[b]}-${d1}${d2}`;
}

function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 0x100000000;
}

/** Normalise what a student typed into the login form. */
export function normalizeUsername(input: string): string {
  return input.normalize('NFKC').trim().toLowerCase();
}

/**
 * Create `count` usernames that are unique among themselves and do not exist
 * yet. `taken` receives a batch of candidates and returns the ones already used.
 */
export async function generateUniqueUsernames(
  count: number,
  taken: (candidates: string[]) => Promise<string[]>,
  reserved: string[] = [],
): Promise<string[]> {
  const result = new Set<string>();
  const blocked = new Set(reserved.map((r) => r.toLowerCase()));
  for (let round = 0; round < 20 && result.size < count; round++) {
    const want = count - result.size;
    const candidates = new Set<string>();
    while (candidates.size < want * 2) {
      const u = randomUsername();
      if (!result.has(u) && !blocked.has(u)) candidates.add(u);
    }
    const list = [...candidates];
    const used = new Set(await taken(list));
    for (const u of list) {
      if (result.size >= count) break;
      if (!used.has(u)) result.add(u);
    }
  }
  if (result.size < count) throw new Error('Could not generate enough unique usernames');
  return [...result];
}
