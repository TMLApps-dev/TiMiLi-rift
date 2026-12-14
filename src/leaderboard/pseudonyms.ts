export const PSEUDONYM_ADJECTIVES = [
  'Blue',
  'Golden',
  'Crystal',
  'Sky',
  'Electric',
  'Star',
  'Silver',
  'Solar',
  'Swift',
  'Cosmic',
  'Bright',
  'Azure',
  'Emerald',
  'Arctic',
  'Amber',
  'Thunder',
] as const;

export const PSEUDONYM_NOUNS = [
  'Comet',
  'Volt',
  'Runner',
  'Fox',
  'Spark',
  'Wing',
  'Falcon',
  'Dash',
  'Bolt',
  'Prism',
  'Glider',
  'Rider',
  'Flare',
  'Crest',
  'lynx',
  'Nova',
].map((word) => word.charAt(0).toUpperCase() + word.slice(1));

export function generatePseudonym(randomFn: () => number = Math.random): string {
  const adjIdx = Math.floor(randomFn() * PSEUDONYM_ADJECTIVES.length) % PSEUDONYM_ADJECTIVES.length;
  const nounIdx = Math.floor(randomFn() * PSEUDONYM_NOUNS.length) % PSEUDONYM_NOUNS.length;
  const num = 10 + (Math.floor(randomFn() * 90) % 90);
  return `${PSEUDONYM_ADJECTIVES[adjIdx]}${PSEUDONYM_NOUNS[nounIdx]}${num}`;
}

export function generatePseudonymOptions(
  count = 6,
  exclude?: string | null,
  randomFn: () => number = Math.random
): string[] {
  const results: string[] = [];
  const seen = new Set<string>();
  if (exclude) seen.add(exclude);

  let guard = 0;
  while (results.length < count && guard < count * 20) {
    guard++;
    const candidate = generatePseudonym(randomFn);
    if (!seen.has(candidate)) {
      seen.add(candidate);
      results.push(candidate);
    }
  }
  return results;
}

export function isValidGeneratedPseudonym(value: string): boolean {
  if (typeof value !== 'string') return false;
  if (!/^[A-Za-z0-9]{5,32}$/.test(value)) return false;
  return PSEUDONYM_ADJECTIVES.some((adj) =>
    value.startsWith(adj) &&
    PSEUDONYM_NOUNS.some((noun) => {
      if (!value.startsWith(adj + noun)) return false;
      const suffix = value.slice(adj.length + noun.length);
      return /^\d{2}$/.test(suffix);
    })
  );
}
