import {displayFlag, displayStatus} from './schema.js';

const BLOCKS = [
  ['A', 1, 12],
  ['B', 13, 24],
  ['C', 25, 36]
];

export function resolveIndex(text, entries) {
  const query = text.trim().normalize('NFKC').toUpperCase();
  if (!query) return null;
  const numeric = /^0*(\d+)$/.exec(query);
  if (numeric) return entries[Number(numeric[1]) - 1] ?? null;
  return entries.find(entry =>
    entry.id.toUpperCase() === query || entry.label.toUpperCase() === query
  ) ?? null;
}

export function entryNumber(entries, entryId) {
  return entries.findIndex(entry => entry.id === entryId) + 1;
}

export function channels(entries) {
  return BLOCKS.map(([label, first, last]) => ({
    label,
    first,
    last: Math.min(last, entries.length),
    entries: entries.slice(first - 1, last)
  })).filter(block => block.entries.length);
}

export function summarizeEntry(entry) {
  const description = [displayStatus(entry.disposition)];
  if (entry.unit) description.push(entry.value + ' ' + entry.unit);
  if (entry.flag) description.push(displayFlag(entry.flag));
  return description.join(' · ');
}

export function formatResume(sample, resume) {
  const group = sample.groups.find(group => group.id === resume?.groupId);
  const entry = group?.entries.find(entry => entry.id === resume?.entryId);
  if (!entry) return '从样张开头继续';
  return group.label + ' / ' + entry.id;
}

export function searchEntries(session, query) {
  const tokens = query.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return session.sample.groups.flatMap(group => {
    return group.entries.filter(original => {
      const entry = session.working(original, group);
      const index = [group.label, entry.id, entry.label, entry.description, entry.flag, entry.note]
        .join(' ').normalize('NFKC').toLowerCase();
      return tokens.every(token => index.includes(token));
    }).map(entry => ({group, entry: session.working(entry, group)}));
  });
}
