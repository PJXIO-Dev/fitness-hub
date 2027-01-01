# fitness.json sync rules

`public/fitness.json` has two writers. Keep to your own fields.

| Writer | Fields |
| --- | --- |
| `.github/workflows/hevy-sync.yml` | `workouts`, `prs`, `trends.weeklyVolume`, `coach.nextWorkout`, `coach.todayNote` |
| Meals and coach sync | everything else |

The weekly report and `public/coach.json` have their own rules in `COACH.md`.

**Do not add or edit workouts, PRs or the next workout by hand.** The Hevy sync rebuilds them from Hevy at every check and overwrites manual changes. To correct a workout, edit it in Hevy.

## Hevy sync

- Code: `scripts/hevy-sync.js` (rules) and `scripts/sync-hevy.js` (command).
- Needs the `HEVY_API_KEY` repository secret. API keys require Hevy Pro.
- It runs after every push to main that changes a `public/*.json` file, such as the iPhone's Health sync, and every 30 minutes as a backup. GitHub often starts scheduled runs hours late or drops them, so do not rely on the schedule alone.
- Run it now: Actions → Sync Hevy workouts → Run workflow.
- Test it without writing: `HEVY_API_KEY=... node scripts/sync-hevy.js --dry-run`.
- It reads the full Hevy history, so late, edited and deleted workouts are followed. It publishes the sessions since the oldest one in the file, at most 84 days.
- Dates use the `Asia/Riyadh` time zone, set in the workflow.
- Today and Workout history show when the last check ran, read from GitHub's public run list (`src/lib/hevyStatus.js`). Times there are always `Asia/Riyadh`. After an hour without a check they stop saying there is no workout today, and after 3 hours they warn.
- Volume is weight x reps over every set that is not a warm-up.
- Hevy's API has no PRs. A PR is the heaviest working set, then the most reps; a tie keeps the first date. Listed exercises are refreshed, and an exercise joins the list when a published workout beats its earlier best. Each PR keeps the best it beat as `previous`, or `null` for a first session, and the record cards show the difference.
- It stops without writing if Hevy returns nothing or if more than 2 published workouts are missing.

The rules below are what the script implements. `coach` only changes when there is a newer workout or the coach chose another next workout.

## Advance coach.nextWorkout

`coach.nextWorkout` is written in the same commit as the workout.

1. Rotation set: the distinct `title` values in `workouts`.
2. For each title, find the most recent date it was logged.
3. `coach.nextWorkout.title` is the title whose most recent date is the oldest, excluding the title you just logged. Tie-break: fewer logged sessions, then alphabetical order.
4. Never set `nextWorkout.title` to the title of the newest workout.

The coach can choose instead: `next` in `public/coach.json` names a workout, which then comes first until it is logged or two weeks old. The sync applies it at its next run, also without a new workout.

## Fill the exercises from the last time you did that routine

Take the most recent logged workout with that title and write one line per exercise, in the order it appears:

```
<Exercise name>: <n> working sets of <reps> reps at <kg> kg
```

- Skip sets marked `type: "warmup"`; count every other set in `n`.
- `kg` is the heaviest `weightKg` among those sets.
- `reps` is the range of `reps` performed at that heaviest weight, written `7-12`, or a single number when they are equal.
- If those sets have no `reps`, drop the reps clause: `<Exercise name>: <n> working sets at <kg> kg`.
- Keep the exercise names exactly as logged.

Each line must parse with `parsePlanLine` and `parsePrescription` in `src/lib/insights.js`; the dashboard shows the parsed sets, reps and weight on the Training card.

## Side effect

`revision()` in `src/lib/plan.js` hashes `coach.nextWorkout`, so changing it clears a manual pick made under Training → My workouts. That is expected.
