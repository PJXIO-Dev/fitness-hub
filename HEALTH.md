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
