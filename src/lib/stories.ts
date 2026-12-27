// Which drawn picture illustrates which verses. The pictures are in src/pictures/<book>/<name>.jpg;
// a name without a file is skipped, so a book can be filled in one picture at a time.

type Place = [chapter: number, verse: number];

/** Each picture lasts from its first verse until the next one begins. */
const STORIES: Record<string, [name: string, from: Place][]> = {
  GEN: [
    ['g01-light', [1, 1]],
    ['g02-creatures', [1, 14]],
    ['g03-eden', [1, 26]],
    ['g04-serpent', [3, 1]],
    ['g05-leaving-eden', [3, 8]],
    ['g06-cain-and-abel', [4, 1]],
    ['g07-building-the-ark', [5, 1]],
    ['g08-animals-two-by-two', [7, 1]],
    ['g09-flood', [7, 11]],
    ['g10-dove', [8, 1]],
    ['g11-rainbow', [9, 1]],
    ['g12-babel', [11, 1]],
    ['g13-abram-goes', [12, 1]],
    ['g14-count-the-stars', [15, 1]],
    ['g15-three-visitors', [18, 1]],
    ['g16-isaac-born', [21, 1]],
    ['g17-the-ram', [22, 1]],
    ['g16-isaac-born', [23, 1]],
    ['g18-rebekah-at-the-well', [24, 1]],
    ['g19-jacob-and-esau', [25, 1]],
    ['g20-the-stairway', [28, 1]],
    ['g21-brothers-embrace', [32, 1]],
    ['g22-coat-and-pit', [37, 1]],
    ['g23-joseph-in-egypt', [39, 1]],
    ['g24-joseph-forgives', [45, 1]],
  ],
};

/** The name of the picture for a verse, whether or not it has been drawn yet. */
export function storyAt(book: string, chapter: number, verse: number): string | undefined {
  return STORIES[book]?.filter(([, [c, v]]) => c < chapter || (c === chapter && v <= verse)).pop()?.[0];
}
