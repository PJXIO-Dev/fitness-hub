# Automated steps, sleep and weight feed

`public/health.json` is an optional file an iOS Shortcut can write a few times a day. It carries only steps, sleep and weight, so a sync never overwrites the workouts, meals and trends that live in `fitness.json`.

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
  ],
  "weights": ["2026-12-17 07:12|67.9|kg", "2026-12-16 07:30|67.8|kg"]
}
```

- `date` is the calendar date for steps and the wake date for sleep, as `YYYY-MM-DD`.
- `steps` and `asleepMinutes` are whole numbers. `asleepMinutes` excludes awake time and time in bed.
- `core`, `deep`, `rem` and `awake` are optional minutes; send them when the Shortcut can read sleep stages.
- `weights` is optional: one `YYYY-MM-DD HH:mm|value|unit` text per weigh-in, in any order. The unit is `kg`, `lb` or `st`. Lines the site can't read are skipped.
- Send one entry per day in `days`. Dates the file does not mention keep their `fitness.json` values.
- A run after midnight has no sleep for the new date yet. Read the file first and keep the existing `asleepMinutes` for that date instead of dropping it.
- **Fitness Hub Sync** leaves the sleep values of such a day empty (`"asleepMinutes":,`), which is not valid JSON. The site skips them, and the Hevy sync that follows every health push removes them from the file with `scripts/repair-health.js`.

## How the dashboard uses it

- Steps and sleep in `health.json` override `fitness.json` and `sleep.json` for the dates it covers.
- The shortcut's `asleepMinutes` adds up Core, Deep and REM only. When the same shortcut has also sent a longer night to this browser, that total is used.
- The first weigh-in of a day counts, because morning weights compare best. It replaces the `fitness.json` weight for that date, and the coach uses the last four weeks to judge the weekly change.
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

## The shortcut

**Fitness Hub Sync** reads steps, sleep and weight, writes this file and then opens the site with the night's sleep stages.

Under the comment **B1** it counts the steps of today and yesterday the way the Health app does. Health cuts a day into blocks of 15 minutes. In each block it counts the first device under **Data Sources**, at the bottom of Health > Steps > Data Sources & Access, and the other one only when the first has no steps there. A walk over the edge of a block is split by time, and the total is rounded down. A Health search in Shortcuts adds the Watch and the iPhone together instead, so never use its total. The shortcut asks for the first device when it is added; change the text under B1 after changing the order in Health. A sample is the Watch's when its name contains the text in `WatchName`, every other one counts as the iPhone's. Three small differences are possible: a walk that began before yesterday's midnight, a single walk of more than an hour, and a third device. The older count under **B** only runs when B1 finds no steps today.

Under **F1** yesterday's steps are sent again, because those walked after its last sync were missing. That number only ever goes up. The weight steps are under the comment **F2**: they read the last 60 days of weigh-ins, 40 at most, and add them to the JSON as `weights`. With no weigh-in in those 60 days the file is sent without `weights`. That also happened once although Health had weigh-ins, so `scripts/repair-health.js` puts the last ones back from the Git history, for 60 days.

- Everything in `health.json` is public, weight included.
- The iPhone asks for the GitHub token when the shortcut is added. The shortcut file never contains one.
- Hundreds of walks go through the shortcut, so **Allow Sharing Large Amounts of Data** has to be on in Settings > Apps > Shortcuts > Advanced.
- Shortcuts stops with "No Samples Found" when Health has no weight at all or Shortcuts may not read it. Nothing is saved then, steps and sleep included, so allow Weight on the first run.
- Adding a new version does not update automations, even with **Replace**. Rename the old shortcut first, add the new one, choose it in each automation, then delete the old one.

Build the signed shortcut on a Mac, then open it on the iPhone. `sync.json` is the unsigned shortcut without B1, F1 and F2, kept outside this repository, with `PASTE_GH_TOKEN_HERE` as its token:

```
node scripts/build-sync-shortcut.js <sync.json> <folder>
```

# Nutrition to Apple Health

The other direction: the **Fitness Hub Nutrition** shortcut adds logged meals to Apple Health as Dietary Energy, Protein, Carbohydrates and Total Fat, at the time of the meal. It only reads the site, so it needs no token.

- Every deployment writes `nutrition.json` with `scripts/write-nutrition-feed.js`. `fitness.json` keeps one day of meals, so earlier days come from its older versions in Git; the newest version of a day wins. That is why `deploy.yml` checks out the full history.
- The same script adds the last four weeks of chat meals to the published `fitness.json` as `nutritionHistory`, so every browser knows them.
- `nutrition.json` covers 7 days, today included. A phone that does not run the shortcut for longer misses the older meals.
- It includes meals from `logbook.json` and leaves out hidden ones. Meals added on the site reach it only when the site's GitHub sync is connected.
- The shortcut keeps `fitness-hub-health-log.txt` in iCloud Drive > Shortcuts, one line per meal and nutrient it added. Deleting that file adds the last 7 days again.
- A meal's id is its date, time and order within that minute, such as `2026-12-20 10:08 #2`. Changing a published meal's time makes it a new meal.
- Shortcuts can't change or delete Health samples. Correcting or removing a meal after it was added does not reach Health; edit it there.

Build the signed shortcut on a Mac, then open it on the iPhone:

```
node scripts/build-nutrition-shortcut.js <folder>
```
