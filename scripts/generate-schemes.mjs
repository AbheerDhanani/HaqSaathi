import fs from 'node:fs';
import path from 'node:path';
import { STUDENT_SCHEMES } from './data-students.mjs';
import { FARMER_SCHEMES } from './data-farmers.mjs';
import { EXTRA_STUDENT_SCHEMES } from './data-students-extra.mjs';
import { PRIVATE_SCHEMES } from './data-private.mjs';

const OUT_DIR = path.resolve(process.cwd(), 'data/schemes');
fs.mkdirSync(OUT_DIR, { recursive: true });

const students = [...STUDENT_SCHEMES, ...EXTRA_STUDENT_SCHEMES, ...PRIVATE_SCHEMES];
const all = [...students, ...FARMER_SCHEMES];
for (const scheme of all) {
  const filePath = path.join(OUT_DIR, `${scheme.id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(scheme, null, 2) + '\n', 'utf8');
}

console.log(`Generated ${all.length} scheme JSON files (${students.length} student, ${FARMER_SCHEMES.length} farmer) in ${OUT_DIR}`);
