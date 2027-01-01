// Older versions of a published file, from the Git history.
import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

/** Newest first. Versions that are not valid JSON are left out. */
export function olderVersions(name, days) {
  // A shallow checkout would silently leave out earlier days.
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
    throw new Error('This needs the full Git history. Run: git fetch --unshallow');
  }
  return git('log', `--since=${days}.days`, '--diff-filter=AM', '--format=%H', '--', 'public/' + name).split('\n').filter(Boolean)
    .map((commit) => parse(git('show', `${commit}:public/${name}`))).filter(Boolean);
}
