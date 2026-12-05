# Read an NBA tip-off in your time zone

A Saturday start in UTC can still be Friday night in New York. [Download the Windows starter ZIP](https://github.com/JacobiusMakes/parlayapi-collections/releases/download/windows-nba-clock-v1/windows-nba-clock.zip), extract it, and open PowerShell in the extracted directory. Run the fictional two-game example. It uses the JSON file next to the script.

```powershell
.\Read-NbaSchedule.ps1 -TimeZoneId 'Eastern Standard Time' |
    Format-Table Away, Home, ScheduledUtc, ScheduledLocal
```

The Owls visit the Comets at **7:30 p.m. on Friday, December 4** in New York. The same instant is **00:30 UTC on Saturday, December 5**. The Falcons–Stars fixture has a blank start. Leave it blank until the source supplies a usable timestamp.

## Read the public NBA preview

```powershell
$games = @(.\Read-NbaSchedule.ps1 -PublicPreview)
$games | Format-Table Away, Home, ScheduledLocal
$games.Count
```

This sends one keyless GET to the [NBA preview endpoint](https://parlay-api.com/v1/try/basketball_nba/odds). It shows the scheduled starts in that response, including games whose scheduled start has passed. The preview contains up to five events. The start time alone cannot establish game state. With a successful empty board, the count is zero. A refused request stops with an error.

The default display zone is your computer's time zone. To compare two readers' clocks without fetching again, save one preview response as JSON and read the same file in both zones.

```powershell
.\Read-NbaSchedule.ps1 -Path .\nba-schedule.json -TimeZoneId 'Pacific Standard Time'
.\Read-NbaSchedule.ps1 -Path .\nba-schedule.json -TimeZoneId 'UTC'
```

The commands above use the bundled fictional file. Substitute the path to your saved response to inspect it. Rows include an event ID, the away and home teams, the UTC start, the converted start and its time zone. To export a snapshot you have already fetched, pipe `$games` to `Export-Csv -Path nba-starts.csv -NoTypeInformation -NoClobber -Encoding UTF8`.

[Compare the public NBA board in a browser](https://parlay-api.com/try?utm_source=github&utm_medium=powershell_example&utm_campaign=nba_schedule_clock). Use the account link there when you need to evaluate private API requests.
