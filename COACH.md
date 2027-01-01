# Weekly report and coach notes

For the agent that writes the Friday report. The report says how the week went. The notes say what to change next, and the site uses them every day on the Coach page.

`npm run coach:brief` and `npm run coach:finish` need Node 20 and the full Git history (`git fetch --unshallow`), but no `npm install`.

## Every Friday

1. `git pull`, so meals and health synced today are included.
2. `npm run coach:brief`. It prints the week from Friday to Thursday as JSON. Chat meals and site meals are already added together, and weight, sleep, steps and Hevy workouts are joined the way the site joins them.
3. Read `lastWeeksNotes` first. Each note has a `result`: `met`, `closer`, `same`, `worse` or `unknown`. Say in the report what worked and what did not.
4. Write the report into `coach.weeklyReview` in `public/fitness.json`, in the usual format. Right after its nutrition part, add **What to eat next week** with the same food hints as in step 5.
5. Put the new week at the top of `weeks` in `public/coach.json`. If that week is already there, replace it. Keep the older weeks.
6. `npm run coach:finish`. It checks the notes and fills in `from`, `value`, `result` and `next.since`. Fix what it reports and run it again until it says ready.
7. Commit `public/fitness.json` and `public/coach.json` together and push to `main`.

## Numbers

- **Every number comes from the brief.** Do not count meals, sleep or sets yourself, and do not reuse numbers from an older report.
- Say what is missing, from `gaps`. Never call food "incomplete" when `food.daysCounted` is 5 or more.
- `maybeLoggedTwice` lists meals that may be in both the chat and the site. If it is the same food, say so and ask the person. Do not change the averages. When `facts` says meal times are not exact, ask only about meals with the same name.
- Judge weight by `weight.kgPerWeekOverFourWeeks`. One heavy or light morning is not a trend.
- With no reading for something, give no advice on it. Ask for the reading instead.

## The notes

```json
{
  "end": "2026-12-31",
  "verdict": "Great steps and four records. Food and sleep are what hold your weight gain back.",
  "notes": [
    {
      "title": "Go to bed 40 minutes earlier",
      "why": "You average 6h 22m, and only one night reached 7 hours. Short sleep slows your recovery.",
      "metric": "sleepMin",
      "goal": 420
    }
  ],
  "food": [
    { "do": "Add a rice meal on Thursday and Friday", "why": "They were your lowest days: 1,851 and 2,245 kcal. Beef teriyaki with rice adds 691 kcal." },
    { "do": "Eat 4 dates every day", "why": "About 93 kcal and 24 g of carbs. You had them on only one day last week." }
  ]
}
```

- `end` is `week.end` from the brief. The notes cover the seven days after it.
- One to three notes, most important first. One note per metric. Fewer is better.
- `title` is one action the person can do today, 60 characters at most. "Go to bed 40 minutes earlier", not "Improve sleep".
- `why` is the reason with its numbers, 240 characters at most. The person reads it in the week after, so call the report's week "last week".
- Simple, friendly words. No emoji, no Markdown.

| `metric` | `goal` | Measured as |
| --- | --- | --- |
| `kcal`, `proteinG` | a day | average of fully logged days |
| `sleepMin` | minutes a night | average of the nights |
| `steps` | a day | average of finished days |
| `workouts`, `weighIns` | in the week | count |
| `sets`, with `muscle` | in the week | working sets of `chest`, `back`, `shoulders`, `arms`, `core`, `legs` or `calves` |

A goal can be a step on the way: 420 minutes of sleep is fine when the person's goal is 480. It may not go past the person's goal.

### Food hints

Two to four every week, also when calories are on target. They answer one question: what do I eat next week?

- `do` is one clear change with a food and an amount or a day, 80 characters at most. "Eat 4 dates every day", not "Eat more carbs". `why` is the reason with its numbers, 160 characters at most.
- Start from `food.leftToGoal`: what is short, and what is already enough. Say so when protein needs no more.
- Use foods from `food.usualFoods`, with the numbers given there. Suggest something new only when nothing there fits, and never a food that `facts` rules out.
- Look for patterns: the lowest days in `food.days`, and the quiet parts of the day in `food.kcalByTime`. Leave the times out, in the report too, when `facts` says they are not exact.
- Together the hints should close the gap, not overshoot it. Add up their calories over the week before you write them: a 691 kcal meal on two days is about 197 kcal a day. Leave out what the person already eats on most days.
- Check `food.hintsLastWeek` against `daysThisWeek`. Say what was done. Keep a hint that was followed and helped, and replace one that was not.
- With fewer than three days in `food.daysCounted`, make the first hint about logging.
- No diets, fasting, supplements the person does not use already, or advice on illness.

### What to choose

Read `lastBodyScan.change` before any advice on calories. When fat went up and `withoutFatKg` did not, do not advise more calories, even if the weight rises slower than planned: more food would add fat, not muscle. Work on training and sleep first, and suggest a slower gain or a new scan in 4 to 6 weeks. One scan can be a percentage point off, so say "looks like".

When `goals.goal` is "Hold weight", a steady weight is the success. Do not write notes about gaining. `facts` says how long it lasts, and when to suggest more or fewer calories.

Otherwise pick what holds the goal back most. Usually in this order: calories when the weight trend misses `goals.weightKgPerWeek`, sleep under 7 hours, a main muscle without training, missed workouts, missing weigh-ins.

### When a note did not work

- `closer`: keep it, and say what improved.
- `same` or `worse` once: make it smaller or more concrete.
- `same` or `worse` twice in a row: change the approach. `coach:finish` refuses the same title a third time. Ask the person what gets in the way.
- Repeating a note is fine only while it is helping.

## What the coach uses every day

These sit next to `weeks` in `public/coach.json`:

- `next`: `{ "title": "..." }`, a workout title from `training.routinesLastDone`. It becomes the next workout until it is logged. Leave it out to follow the normal rotation.
- `focus`: up to three exercise names, exactly as logged. They get a Focus label in the daily targets.
- `careful`: `{ "muscle": "calves", "reason": "...", "until": "2027-01-15" }`, or `exercise` instead of `muscle`. The coach then repeats last time's weight instead of adding more. At most four weeks ahead; remove it once the person is fine.

## Memory

- `facts`: what the person told you and you need again: injuries, days they can train, food they avoid, equipment. Add it on the day they say it, not only on Friday.
- `learned`: what the results show, for example "Logging breakfast helps: calories met in both weeks it was done". Only after at least two weeks of results, never a guess.
- Each entry is `{ "text": "...", "since": "2026-12-22" }`, 200 characters at most, 15 entries at most. Correct or remove what is no longer true.

## Body scans

When the person sends an InBody result or an Apple Health screenshot, add it to `public/bodycomp.json` the same day:

```json
{ "date": "2026-10-02", "weightKg": 66.7, "muscleMassKg": 31.7, "bodyFatMassKg": 10.6, "bodyFatPct": 15.9, "bmi": 22.0, "visceralFat": 4, "source": "InBody270" }
```

- Set `today.bodyFatPct` in `public/fitness.json` too; the Profile page shows it.
- Only add what was given, and leave the rest out. Fat mass may be calculated: weight × body fat %.
- `muscleMassKg` is the skeletal muscle mass of the InBody sheet. Lean Body Mass in Apple Health is something else: weight without fat. Never enter it as muscle.

## Limits

- **Never change `targets` in `fitness.json` on your own.** Suggest the new number in the report and ask. After a clear yes, change it and run `npm run coach:finish -- --targets-approved`.
- This repository is public. Leave out medical details beyond what the training needs, other people, places and anything private.
- Pain, swelling or an injury that does not improve: advise a doctor or physio, and do not plan around it yourself.
- Do not touch `workouts`, `prs`, `coach.nextWorkout` or `coach.todayNote`. See `SYNC.md`.
