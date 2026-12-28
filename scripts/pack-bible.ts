// Packs a whole Bible (complete.json from bible.helloao.org) into the small file that comes with the app.
// Run: npx tsx scripts/pack-bible.ts <complete.json> public/bible/bsb.json
import { readFileSync, writeFileSync } from 'node:fs';
import { packBible } from '../src/lib/packedBible';

const [from, to] = process.argv.slice(2);
const packed = packBible(JSON.parse(readFileSync(from, 'utf8')));
writeFileSync(to, JSON.stringify(packed));
const chapters = packed.flatMap((b) => b.chapters);
console.log(packed.length, 'books', chapters.length, 'chapters', chapters.flat().length, 'verses');
