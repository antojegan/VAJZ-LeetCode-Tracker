import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export function restoreInitialSnapshot() {
  const chunks = Array.from({ length: 8 }, (_, index) => process.env['VAJZ_RESTORE_' + (index + 1)] || '');
  if (!chunks.some(Boolean)) return;

  const target = process.env.VAJZ_DATA_FILE;
  if (!target || process.env.USE_JSON_DB !== 'true' || !process.env.GOOGLE_CLIENT_ID
    || !process.env.GOOGLE_CLIENT_SECRET || !process.env.VAJZ_ALLOWED_EMAILS
    || !process.env.VAJZ_PUBLIC_ORIGIN || (process.env.VAJZ_SESSION_SECRET || '').length < 32) {
    throw new Error('VAJZ restore requires persistent storage and configured sign-in');
  }

  if (existsSync(target)) {
    const current = JSON.parse(readFileSync(target, 'utf8'));
    if (!['groups', 'problems', 'questionCache', 'syncjobs'].every(key =>
      Array.isArray(current[key]) && current[key].length === 0)) {
      console.info('VAJZ restore skipped: the existing database is populated.');
      return;
    }
  }

  const fields = ['groups', 'problems', 'questionCache', 'syncjobs'];
  let snapshot;
  try {
    snapshot = JSON.parse(gunzipSync(Buffer.from(chunks.join(''), 'base64'), {
      maxOutputLength: 2 * 1024 * 1024
    }).toString('utf8'));
    if (!fields.every(key => Array.isArray(snapshot[key]))
      || !snapshot.groups.every(group => Array.isArray(group.students))) {
      throw new Error('Invalid snapshot structure');
    }
  } catch {
    throw new Error('VAJZ restore payload is invalid or incomplete');
  }

  const pending = target + '.importing';
  writeFileSync(pending, JSON.stringify(snapshot), { mode: 0o600 });
  renameSync(pending, target);
  const students = snapshot.groups.reduce((total, group) => total + group.students.length, 0);
  console.info('VAJZ restore complete: %d groups, %d student entries, %d assignments.',
    snapshot.groups.length, students, snapshot.problems.length);
}
