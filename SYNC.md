# fitness.json sync rules

`public/fitness.json` is written by the sync that logs workouts, meals and Apple Health readings. Follow these rules every time you add a workout.

## Advance coach.nextWorkout

Write the new `coach.nextWorkout` in the same commit as the workout.

1. Rotation set: the distinct `title` values in `workouts`.
2. For each title, find the most recent date it was logged.
3. `coach.nextWorkout.title` is the title whose most recent date is the oldest, excluding the title you just logged. Tie-break: fewer logged sessions, then alphabetical order.
4. Never set `nextWorkout.title` to the title of the newest workout.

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

## Check before committing

- `coach.nextWorkout.title` differs from the newest workout's title.
- The plan has one line per exercise of that routine's last instance.
- Every line parses.
- The workout and the new `nextWorkout` are in the same commit.

## Current expectation

Log as of 2026-12-17, newest workout `Shoulders - Tri & ABS M2`. The next session is `Quads - Calvs & ABS M2`, last logged 2026-12-12:

```
Standing Calf Raise (Machine): 4 working sets of 7-12 reps at 135 kg
Walking Lunge (Dumbbell): 2 working sets at 20 kg
Seated Calf Raise: 3 working sets of 10-12 reps at 40 kg
Leg Extension (Machine): 3 working sets of 5-12 reps at 95 kg
```

Update this section whenever you sync.

## Side effect

`revision()` in `src/lib/plan.js` hashes `coach.nextWorkout`, so changing it clears a manual pick made under Training → My workouts. That is expected.
