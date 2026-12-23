// Which photos a workout card shows, chosen by the words in the workout's title.
//
// - Capitals and punctuation don't matter: "Chest - Biceps" and "chest & biceps" are the same.
// - A key matches a whole word. End it with * to allow any ending: 'calv*' finds calves and calvs.
// - A title with several muscles shows the first two side by side: "Arms & abs" shows arms and abs.
// - The full body photo is left out when another photo comes first: "Leg strength" shows legs only.
// - To add a photo, save it as src/session-<name>.webp, add <name> here and a line in overview.css.
export const PHOTO_KEYS = {
  chest: ['chest', 'push', 'pec', 'pecs', 'bench', 'dips'],
  back: ['back', 'pull', 'lat', 'lats', 'upper', 'pulldown*', 'pull up*', 'pullup*', 'rowing'],
  shoulders: ['shoulder*', 'delt*', 'trap', 'traps', 'shrug*', 'overhead press', 'military press', 'ohp'],
  arms: ['arm', 'arms', 'bi', 'bicep*', 'curl*', 'forearm*'],
  triceps: ['tri', 'tricep*', 'pushdown*', 'skullcrusher*'],
  abs: ['ab', 'abs', 'core', 'plank*', 'crunch*', 'oblique*', 'six pack'],
  legs: ['leg', 'legs', 'quad*', 'calf', 'calv*', 'squat*', 'back squat*', 'lower', 'lunge*'],
  hamstrings: ['hamstring*', 'hams', 'glute*', 'deadlift*', 'rdl', 'hip thrust*', 'posterior'],
  fullbody: ['full', 'fullbody', 'total body', 'whole body', 'kettlebell*', 'functional', 'strength'],
  running: ['run', 'running', 'runs', 'jog*', 'treadmill', 'cardio', 'walk*', 'steps', 'sprint*', 'marathon'],
  cycling: ['cycl*', 'bike*', 'biking', 'spin', 'spinning'],
  swimming: ['swim*', 'pool'],
  hiit: ['hiit', 'interval*', 'circuit*', 'crossfit', 'conditioning', 'tabata', 'battle rope*', 'metcon', 'wod'],
  boxing: ['box', 'boxing', 'kickbox*', 'mma', 'muay thai', 'martial*', 'punch*'],
  mobility: ['mobility', 'stretch*', 'yoga', 'pilates', 'flexibility', 'recovery', 'warm up', 'warmup', 'cool down'],
};

// Shown when no key is in the title.
export const DEFAULT_PHOTO = 'fullbody';

const words = (text) => String(text ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const KEYS = Object.entries(PHOTO_KEYS).flatMap(([photo, keys]) => keys.map((key) => ({
  photo, open: key.endsWith('*'), parts: words(key),
})));

function matchesAt(title, start, { parts, open }) {
  return parts.every((part, i) => {
    const word = title[start + i];
    return word === part || (open && i === parts.length - 1 && !!word?.startsWith(part));
  });
}

// One photo, or two for a title that names more than one.
export function sessionPhotos(title) {
  const name = words(title);
  const photos = [];
  for (let i = 0; i < name.length && photos.length < 2;) {
    // At the same word the longer key wins, so "Back squat" is legs, not back.
    const [best] = KEYS.filter((key) => matchesAt(name, i, key)).sort((a, b) => b.parts.length - a.parts.length);
    if (best && !photos.includes(best.photo) && !(photos.length && best.photo === DEFAULT_PHOTO)) photos.push(best.photo);
    i += best ? best.parts.length : 1;
  }
  return photos.length ? photos : [DEFAULT_PHOTO];
}
