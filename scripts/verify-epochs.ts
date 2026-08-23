// Epoch Lookup Verification
//
// Guards the bug where every cell click reported "Future": the epoch tables
// are written oldest-first, so positionStart (older) is numerically LARGER
// than positionEnd, and a lookup written for ascending ranges matches
// nothing except the one entry that happens to ascend.
//
// Run: npx tsx scripts/verify-epochs.ts   (or `npm run verify:epochs`)

import {
  DEFAULT_CONFIG,
  yearToPosition,
  positionToYear,
  politicalEpochAtPosition,
  geologicalEpochAtPosition,
} from '../src/core/timescale.js';

let failures = 0;
function check(label: string, actual: unknown, expected: unknown) {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${label.padEnd(42)} ${ok ? '' : `got ${actual}, want ${expected}`}`);
}

console.log('\nPolitical epoch at the boundary years it should begin\n');
// A boundary year belongs to the epoch it STARTS, not the one it ends.
const boundaries: Array<[number, string]> = [
  [-800, 'Iron Age'],
  [0, 'Iron Age'],
  [43, 'Roman Britain'],
  [410, 'Anglo-Saxon'],
  [1066, 'Norman-Medieval'],
  [1485, 'Tudor-Stuart'],
  [1714, 'Georgian'],
  [1837, 'Victorian'],
  [1901, 'Modern'],
  [1999, 'Modern'],
  [2024, 'Future'],
];
for (const [year, name] of boundaries) {
  const e = politicalEpochAtPosition(yearToPosition(DEFAULT_CONFIG, year));
  check(`${year} CE`, e?.name, name);
}

console.log('\nNo gaps anywhere in the covered range\n');
let nullPolitical = 0;
let nullGeological = 0;
for (let y = -3000; y <= 2050; y++) {
  const pos = yearToPosition(DEFAULT_CONFIG, y);
  if (!politicalEpochAtPosition(pos)) nullPolitical++;
  // Geology stops at the present on purpose: POLITICAL_EPOCHS has a
  // 'Future' entry to label projected years, GEOLOGICAL_EPOCHS does not,
  // so only the past is expected to be covered.
  if (y < 1999 && !geologicalEpochAtPosition(pos)) nullGeological++;
}
check('political epochs with no gap, 3000 BCE-2050 CE', nullPolitical, 0);
check('geological epochs with no gap, 3000 BCE-1998 CE', nullGeological, 0);

console.log('\nposition() and yearsBeforePresent() are inverses either side of the anchor\n');
// The future branch used to return a POSITIVE position, colliding with the
// past scale — year 2024 landed at 0.24 and resolved to "Georgian".
for (const y of [-500, 0, 1066, 1999, 2024, 2200]) {
  const back = Math.round(positionToYear(DEFAULT_CONFIG, yearToPosition(DEFAULT_CONFIG, y)));
  // 1999 and 2000 both map to position 0: log(1) = 0, so the log scale's
  // resolution runs out at one year before the anchor.
  const want = y === 2000 ? 1999 : y;
  check(`round-trip ${y}`, back, want);
}
const futurePos = yearToPosition(DEFAULT_CONFIG, 2024);
check('a future year has a negative position', futurePos < 0, true);

console.log(failures === 0
  ? '\n✅ Epoch lookup verified.\n'
  : `\n❌ ${failures} check(s) failed.\n`);
process.exit(failures === 0 ? 0 : 1);
