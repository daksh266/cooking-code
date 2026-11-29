// Checks the data before it is merged:
//   1. The tables and the opening hours are filled in correctly.
//   2. The tables and the opening hours in README.md say the same as the data files.
// Run it with:  npm run check
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidTime, toMinutes } from '../js/features/booking/rules/time.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const errors = [];

// Prints "file:line  message". Inside GitHub Actions it prints an annotation instead, which GitHub
// shows on the file in the pull request.
function fail(file, line, message) {
  errors.push(message);
  console.error(process.env.GITHUB_ACTIONS
    ? `::error file=${file},line=${line}::${message}`
    : `${file}:${line}  ${message}`);
}

const readText = (file) => readFileSync(join(root, file), 'utf8');
const readJson = (file) => JSON.parse(readText(file));

// The first line of a file that contains the text, or line 1 if none does.
function lineOf(file, text) {
  const index = readText(file).split('\n').findIndex((line) => line.includes(text));
  return index === -1 ? 1 : index + 1;
}

// The rows of the table that follows a "## Heading" in the README, as lists of cell text.
function readmeRows(heading) {
  const lines = readText('README.md').split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return [];
  const rows = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
    if (cells.every((cell) => /^-+$/.test(cell))) continue; // the line under the table header
    rows.push(cells);
  }
  return rows.slice(1); // drop the header row
}

const DAY_NAMES = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

// ---- The tables ----
const tables = readJson('data/tables.json');
const seenIds = new Set();
for (const table of tables) {
  if (typeof table.id !== 'string' || table.id.trim() === '') {
    fail('data/tables.json', 1, 'Every table needs an id.');
  } else if (seenIds.has(table.id)) {
    fail('data/tables.json', lineOf('data/tables.json', `"${table.id}"`), `Table id ${table.id} is used twice.`);
  }
  seenIds.add(table.id);
  if (typeof table.name !== 'string' || table.name.trim() === '') {
    fail('data/tables.json', lineOf('data/tables.json', `"${table.id}"`), `Table ${table.id} needs a name.`);
  }
  if (!Number.isInteger(table.seats) || table.seats < 1) {
    fail('data/tables.json', lineOf('data/tables.json', `"${table.id}"`), `${table.name} needs a whole number of seats, 1 or more.`);
  }
}

// ---- The opening hours ----
const hours = readJson('data/hours.json');
for (const key of ['slotMinutes', 'durationMinutes']) {
  if (!Number.isInteger(hours[key]) || hours[key] < 1) {
    fail('data/hours.json', lineOf('data/hours.json', key), `${key} must be a whole number of minutes, 1 or more.`);
  }
}
for (const [day, name] of Object.entries(DAY_NAMES)) {
  const times = hours.days?.[day];
  const line = lineOf('data/hours.json', `"${day}"`);
  if (times === undefined) {
    fail('data/hours.json', 1, `${name} is missing. Use null for a closed day.`);
  } else if (times !== null) {
    if (!isValidTime(times.opens) || !isValidTime(times.closes)) {
      fail('data/hours.json', line, `${name} needs opening and closing times like "17:00".`);
    } else if (toMinutes(times.opens) + hours.durationMinutes > toMinutes(times.closes)) {
      fail('data/hours.json', line, `${name} is open for less time than one booking lasts.`);
    }
  }
}

// ---- README against the data ----
const tableRows = readmeRows('Tables');
if (tableRows.length !== tables.length) {
  fail('README.md', lineOf('README.md', '## Tables'), `The README lists ${tableRows.length} tables but data/tables.json has ${tables.length}.`);
}
for (const table of tables) {
  const row = tableRows.find((cells) => cells[0] === table.name);
  if (!row) {
    fail('README.md', lineOf('README.md', '## Tables'), `${table.name} is in data/tables.json but not in the README.`);
  } else if (Number(row[1]) !== table.seats) {
    fail('README.md', lineOf('README.md', row[0]), `The README says ${table.name} seats ${row[1]}, but data/tables.json says ${table.seats}.`);
  }
}

const hourRows = readmeRows('Opening hours');
for (const [day, name] of Object.entries(DAY_NAMES)) {
  const row = hourRows.find((cells) => cells[0] === name);
  const times = hours.days?.[day];
  if (!row) {
    fail('README.md', lineOf('README.md', '## Opening hours'), `${name} is missing from the opening hours in the README.`);
    continue;
  }
  const expected = times ? [times.opens, times.closes] : ['Closed', 'Closed'];
  if (row[1] !== expected[0] || row[2] !== expected[1]) {
    fail('README.md', lineOf('README.md', `| ${name} |`), `The README says ${name} is ${row[1]} to ${row[2]}, but data/hours.json says ${expected[0]} to ${expected[1]}.`);
  }
}

if (errors.length > 0) {
  console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} found.`);
  process.exit(1);
}
console.log('The data and the README agree.');
