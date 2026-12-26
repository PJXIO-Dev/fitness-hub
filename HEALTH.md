# Automated steps and sleep feed

`public/health.json` is an optional file an iOS Shortcut can write a few times a day. It carries only steps and sleep, so a sync never overwrites the workouts, meals and trends that live in `fitness.json`.

## Shape

```json
{
  "source": "Apple Health",
  "updated": "2026-12-17T13:00:00+03:00",
  "days": [
    {
      "date": "2026-12-17",
      "steps": 4802,
      "asleepMinutes": 397,
      "core": 273,
      "deep": 47,
      "rem": 77,
      "awake": 18
    }
  ]
}
```

- `date` is the calendar date for steps and the wake date for sleep, as `YYYY-MM-DD`.
- `steps` and `asleepMinutes` are whole numbers. `asleepMinutes` excludes awake time and time in bed.
- `core`, `deep`, `rem` and `awake` are optional minutes; send them when the Shortcut can read sleep stages.
- Send one entry per day. Dates the file does not mention keep their `fitness.json` values.
- A run after midnight has no sleep for the new date yet. Read the file first and keep the existing `asleepMinutes` for that date instead of dropping it.

## How the dashboard uses it

- Steps and sleep in `health.json` override `fitness.json` and `sleep.json` for the dates it covers.
- The shortcut's `asleepMinutes` adds up Core, Deep and REM only. When the same shortcut has also sent a longer night to this browser, that total is used.
- Nights imported or added locally still win. Remove them under Sleep → Manage local data to see the feed value.
- The file is read when the page opens, on refresh, when the tab becomes visible, and every five minutes.
- A missing file means the sync is not set up and shows nothing. A malformed file is ignored.
- GitHub Pages caches the file for up to ten minutes, so a fresh sync can take that long to appear.

## Writing the file

Use the GitHub contents API with a fine-grained token limited to this repository:

```
GET https://api.github.com/repos/PJXIO-Dev/fitness-hub/contents/public/health.json?ref=main
PUT https://api.github.com/repos/PJXIO-Dev/fitness-hub/contents/public/health.json
```

Send `{"message": "Health sync", "content": "<base64 of the file>", "sha": "<blob sha from GET>", "branch": "main"}`, and omit `sha` the first time. Keep the token inside the Shortcut on the phone. Never commit it.

# Nutrition to Apple Health

The other direction: the **Fitness Hub Nutrition** shortcut adds logged meals to Apple Health as Dietary Energy, Protein, Carbohydrates and Total Fat, at the time of the meal. It only reads the site, so it needs no token.

- Every deployment writes `nutrition.json` with `scripts/write-nutrition-feed.js`. `fitness.json` keeps one day of meals, so earlier days come from its older versions in Git; the newest version of a day wins. That is why `deploy.yml` checks out the full history.
- The file covers 7 days, today included. A phone that does not run the shortcut for longer misses the older meals.
- It includes meals from `logbook.json` and leaves out hidden ones. Meals added on the site reach it only when the site's GitHub sync is connected.
- The shortcut keeps `fitness-hub-health-log.txt` in iCloud Drive > Shortcuts, one line per meal and nutrient it added. Deleting that file adds the last 7 days again.
- A meal's id is its date, time and order within that minute, such as `2026-12-20 10:08 #2`. Changing a published meal's time makes it a new meal.
- Shortcuts can't change or delete Health samples. Correcting or removing a meal after it was added does not reach Health; edit it there.

Build the signed shortcut on a Mac, then open it on the iPhone:

```
node scripts/build-nutrition-shortcut.js <folder>
```
