# Apple Health sleep stages

Open **Sleep → Import** to select an Apple Health ZIP or its export.xml. The importer reads sleep analysis records in the browser and keeps stage intervals for up to 30 nights per import. It uses the date on which the session ended in the export. The timeline uses the browser’s local time. Use **Add manually** for a single night. Use **Manage local data** to remove saved nights.

The importer does not send the file to a server. Local data can be read by scripts on the same web origin and by anyone with access to the same browser profile. Avoid importing on a shared device. Clearing site data removes these readings.

## Reading the charts

Tap a ring to see the stage duration and any recorded time ranges. Rings show the share of all tracked minutes, including Awake when available. On nights with timestamps, tap a block on the timeline for its start, end and duration. Use the arrows to step through short intervals. Nights with totals alone show rings without a timeline.

In Stage trend, choose a stage and tap a night. Swipe sideways for earlier dates in longer ranges. The average includes recorded zeros and skips missing readings. Sleep percentages in this chart exclude Awake.

## Intervals from the shortcut

Fitness Hub Sync opens the site with one `stage|start|end` line per sample. Sleep the watch recorded without stages has the value `Asleep`; send it too, or the night comes up short of Apple Health. The site shows it as **No stage**, and ignores it wherever a stage or Awake covers the same minutes. In the shortcut's section C2, the last block handles both: **If StageText contains `A`** (only Awake and Asleep do) with the text `StageText|StartISO|EndISO`.

The site then opens on Today with a bar that lists what the run updated. Sleep is known at once, because it came with the link. For steps, the page reads `health.json` straight from GitHub for up to 75 seconds, and calls them updated only when the file's `updated` time belongs to this run.

## Optional feed support

A Shortcut or other feed producer can supply totals for each wake date. This repository does not control the Shortcut. The following example uses synthetic minutes.

```json
{
  "today": {
    "date": "2026-02-11",
    "sleepHours": 7,
    "sleepStages": { "awakeMin": 12, "remMin": 90, "coreMin": 270, "deepMin": 60 }
  },
  "trends": {
    "sleep": [
      {
        "date": "2026-02-10",
        "value": 6.5,
        "stages": { "awakeMin": 25, "remMin": 80, "coreMin": 245, "deepMin": 65 }
      }
    ]
  }
}
```

Use numeric minutes. Omit missing values. Awake time and overlapping In Bed samples do not count toward sleep. The optional unspecifiedMin field counts sleep without a known stage. Daily totals remain authoritative for the duration chart when present. Locally entered stages take precedence over feed stages for that date.

**Privacy** — GitHub Pages serves the entire public directory. Keep personal Health exports and private stage data out of the repository. Use local import for private readings.
