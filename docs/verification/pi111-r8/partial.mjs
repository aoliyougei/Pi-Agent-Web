// Run beside the unchanged R7 ordered.mjs. A visible count of one isn't evidence of two.
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source = readFileSync('ordered.mjs','utf8');
const old = 'if(n)await label.waitFor();';
assert(source.includes(old));
writeFileSync('counted.mjs',source.replace(old, () => 'if(n)await page.getByText(new RegExp(`^Queued · ${n}$`,"i")).waitFor();'),{flag:'wx'});
process.argv[2]='partial';
await import('./counted.mjs');
