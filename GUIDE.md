# Daemonshire user guide

Daemonshire displays local Codex and Claude Code sessions in a four-room clock tower. The local launcher opens in Live mode. The offline HTML file opens in Demo. Click a gnome to inspect its session or use **View all** in the Journal to search the whole replay. Teal hats represent Codex and copper hats represent Claude Code.

| Room | What sends a gnome here |
| --- | --- |
| Observatory | Requests, reading files and research |
| Skyport | Delegation, messages, replies and turn endings |
| Forge | Edits, failures and cancellations |
| Alchemy Lab | Commands, tests and other tool calls |

Matched tool returns keep the gnome in the room associated with the original action. A dispatch counts an assistant response record. Durations, paths through the tower and couriers are illustrative. The journal retains every recognized event, including those compressed into the same playback frame.

## Tower camera

Press **F** or select the expand icon next to the zoom controls to fill the window. **Escape** restores the controls. If the condensed journal would crowd the tower, select **Journal** to open it.

Use **+** and **−** or scroll over the tower to zoom up to 300%. Drag to pan while zoomed in, or hold **Shift** and drag to rotate. Click the zoom percentage or press **0** to fit the view again.

At 100%, drag to turn or tilt the tower. Click the background of a room to focus on it. Click again or press Escape to return to the overview. The view menu switches between **3D Tower** and **2D Tower**. Selecting a view keeps the current replay position and journal. A focused room only shows the workers inside it. The four honors remain available under Report.

The cutaway wraps the original artwork around angled side walls, with recessed passages and raised platforms. Try turning the Skyport to see the airship move against the distant city. The telescope, airship, clock and glass vessel use layers of the original paintings at different depths. The camera has a limited range so these layers and the painted characters stay in view. Camera transitions respect the system setting for reduced motion.

The 3D rooms use stone slab and timber floors, a masonry foundation, hanging lanterns and solid furniture. Turn or tilt the tower to see the sides of the worktables, cargo chests, barrels and anvil, and the shadows falling across the floor. The 2D view retains the original paintings.

### Inside the Forge

In **3D Tower**, click the furnace in the lower-left room to enter the Forge. A WebGL 2 browser loads the Three.js workshop on first entry. The tower overview, 2D view and browsers without WebGL 2 use the painted Forge. Both the local server and the standalone file include Three.js and the artwork.

The workshop has five stations for the smith, bellows operator, quench worker, gear finisher and ingot handler. Each occupied station represents one session. Live can have an empty Forge. Hover over a worker for details or click to open its journal. Press **F** for full view, where captions appear on hover. Drag to turn, scroll to zoom, drag while zoomed to pan and use Shift-drag to turn while zoomed. Press **0** to fit the room. Click an empty area to return to the tower.

To enter directly, open the local server address with `#forge` appended. Use `#forge-demo` for a full-window preview with three workers from the scripted replay. Opening the local server without a fragment still starts in Live.

## Adaptive towers

Each room has five benches. Sub-agents get individual gnomes until more than five workers are active in that room. Then the room groups its helpers and gives primary sessions priority. Other rooms keep their helpers. Sleeping gnomes use spare benches. Select the gold count in a room to see the grouped workers’ journal entries. Select an entry to bring that gnome into view while paused.

At ten or more active agents including helpers, with both providers working, **Both / Claude / Codex** appears with live counts. Choose a tower to see its rooms and journal without changing the feed or replay position. Each tower recalculates crowding independently. The combined view returns automatically below ten or when only one provider remains active. Sleepers, finished helpers and Work Mode file activity do not count toward the switch. Reports still cover the whole session set.

## Start a live feed or replay

Use Node.js 20 or newer. No package installation, API keys, database or Blender required.

1. Extract the complete ZIP. On macOS double-click **Start.command**. On Windows use **Start.cmd**. On Linux, or from a terminal in the project directory, use `node server.js --open`.
2. **Live** starts automatically with your saved feed settings. On first launch it follows both providers. Open **Paths & feed** to select Claude Code, Codex or Both and adjust journal details.
3. Select **Demo** for synthetic activity. The offline HTML file starts in Demo because Live requires the local server.
4. **History** opens a local calendar or resumes your previous replay. Use **Choose dates** to change the selection. Choose a provider and select **Replay sessions** when ready.

## Choosing a replay

The picker opens on **Today**, from local midnight through now. Click any date to replay it or a second date to extend the selection in either direction. The other presets include the last 7 or 30 days, a full month and all dates.

In History, **↳** marks the number of sub-agent sessions included in each day's count. **Next sub-agent** pauses at the first recorded event for each helper and wraps to the first helper after the last. A pinned event can reveal a helper even in a crowded room. If History shows only file activity, agent identities are unavailable. Import the original JSONL logs with **Add folder** or **Add files** if available.

Calendar counts include active session files and Work Mode workspaces. The selection summary separates them. With Codex or Both, Work Mode uses each eligible file’s latest modification time, including files older than the Live startup window. Earlier saves overwritten on disk cannot be reconstructed. The Work Mode setting under Live also applies to History.

An ellipsis marks a day with logs still to count. Selecting an earlier day loads older records. For automatic discovery the picker defers logs last modified before the chosen start date. Manual uploads are always checked using event timestamps.

A file active on two days appears on both but counts once in the range total. The summary shows unique files, recognized events and total source file size. Reading a single day of a long session can require scanning its entire file. File size and browser memory use differ. For large replays start with one day or turn off text under **Journal details and privacy**.

Each history replay is limited to 2,000 matching files, 100,000 events and 32 MiB of serialized event data. The calendar blocks selections above either count. The importer also checks event count and UTF-8 size across concurrent reads, including manual uploads. If a limit is exceeded the previous replay stays loaded. Narrow the dates or select fewer files. Turning off summaries can help with the byte limit. The size shown on the calendar is raw file size, which can be much larger than the filtered data. Browser memory also includes rendering, indexes and JavaScript objects.

The first scan reads the logs to count events by timestamp. The launcher keeps counts in memory while running and checks file sizes and modification times when you reopen the picker. Replay skips unrelated files and streams selected events in batches. You can cancel and narrow the range. All selected events stay in browser memory for seeking and search.

The launcher uses a free loopback port. Alternatively, `npm start` serves http://127.0.0.1:4173. The server reads Codex logs under ~/.codex/sessions and Claude Code logs under ~/.claude/projects, including nested subagent logs. CODEX_HOME and CLAUDE_CONFIG_DIR override the defaults. This covers locally available JSONL records only. No commands from a session are executed. The app stores no history on disk. Use only on a trusted machine and keep the server local.

## Owl post and tower honors

Requests and answers bring an owl to a gnome. Replies, messages and delegation send owls out. The Skyport represents the tower post when a recipient is unknown. A waiting gnome has a perched owl you can click to inspect that session. Short bursts of events share effects to keep the tower readable.

The four medals on the central beam light up as you watch. Click a medal or select it under **Report** to pause on the exact event. In Demo, look for the Phoenix at 00:33.

| Medal | First recorded event that earns it |
| --- | --- |
| First strike | An edit call |
| Double act | A delegation call |
| Green light | A recognized test command returning exit code zero |
| Phoenix | A failed test command followed by a test command with exit code zero in the same session |

The test commands can differ. A medal describes the log and cannot establish that a specific bug was fixed. Missing exit codes do not earn test medals. Honors reflect the replay up to the playhead or the current rolling Live window. No achievements or logs are persisted.

## Work Mode file activity

Live with Codex or Both also watches local `~/Documents/Codex/YYYY-MM-DD/<workspace>/work` and `outputs` folders by default. Disable **Include Work Mode file activity** in Paths & feed to use session logs alone. The watcher reads file metadata only. Names appear only if project and file names are enabled. This can include changes made by other tools in these folders.

The initial scan uses each eligible file’s latest modification within the past hour. Subsequent polls add observed changes. Several writes between polls can collapse into one. The watcher limits directory depth and scans up to 10,000 entries per poll, taking at most 500 changes per scan. Hidden files, symlinks, sensitive filenames and dependency folders are skipped.

By default Live uses one representative gnome for ordinary file changes in each workspace. Work files appear in the Forge and saved outputs in the Skyport. File timestamps cannot identify individual agents, messages, delegation or success. Select **Replay file activity** in Live to replay the file records in the current buffer. This stops the watch. Select **Live** to resume monitoring.

### Replaying work without transcripts

With **Show project and file names** enabled, History can group files that share a name within one workspace and day. For example, a main file and three distinct extensions of its base name can form a group. Numbered copies alone do not qualify. At least two groups must qualify, and ungrouped files share a gnome. Turn off **Show estimated file groups as gnomes** to keep the original workspace view.

**Show file groups together** pauses on the largest visible group of related tracks. A track stays visible for up to 24 replay seconds and clears when the next recorded event is more than 30 real seconds later. The gnomes visualize nearby file changes. File names and modification times cannot establish ownership or concurrent execution. Estimates never count toward sub-agent totals.

### Recording helpers in future Work Mode runs

Open **Live → Paths & feed → Track Work Mode helpers** for instructions to include in a task. Each helper needs write access to the same dated workspace's work folder. Use a unique short ID per helper per run. Create a separate empty file at each milestone, for example `work/daemonshire/a7.01.start.daemonshire`, `work/daemonshire/a7.02.edit.daemonshire` and `work/daemonshire/a7.03.done.daemonshire`. Supported milestones are start, read, edit, test, done and stop. Never overwrite a previous marker.

Live and History use the file's modification time. The app reads no marker contents. Marker IDs follow the names privacy setting. Helper markers are self-reported and require participation from the helpers. They disable file grouping in the same workspace on that day. Ordinary file writes still share a workspace gnome. Markers cannot recover activity from a past run.

## Waiting for input

A gnome settles into a sleeping pose when a main turn finishes or a supported question tool requests input. A new developer message or an answer to that tool wakes that session. An empty tower shows one unnumbered sleeper. It is a placeholder and has no journal entry. Goggle colors and numbered badges match the journal and stay with workers as they enter and leave rooms.

These states are inferred from the logs. Codex turn markers, final answers, Claude Code end-of-turn responses and recognized input tools provide the signals. Claude text-only replies with no stop reason or outstanding calls are treated as completed turns. A turn ending does not necessarily mean the agent asked a question. Silence alone never marks a session as waiting. Sessions identified as subagents leave through the doorway on completion. Missing or truncated metadata can affect identification. Only workers with recorded session activity appear.

## Live monitoring

Start the local launcher and choose **Live → Paths & feed**. The first run monitors both providers. **Check paths** shows each provider’s file count, most recent write time and folder errors. If the folders are quiet, send a new prompt in a local Codex or Claude Code session and watch for the next write. Check the file timestamp if nothing appears. Full agent activity requires supported JSONL events in a monitored local folder.

| Provider | Default folder | Environment override |
| --- | --- | --- |
| Codex | `~/.codex/sessions` | `$CODEX_HOME/sessions` |
| Claude Code | `~/.claude/projects` | `$CLAUDE_CONFIG_DIR/projects` |

Enter a folder or a single `.jsonl` file using an absolute path or a path beginning with `~/`. A provider configuration directory with a `sessions` or `projects` child also works. Select **Check paths**, then **Apply live settings**. The provider, Work Mode preference and explicit paths are saved in `~/.config/daemonshire/feeds.json` on this computer. **Restore defaults** clears both fields. Apply to save. History uses the same paths and keeps its own provider selection. Choose **Edit paths** in the calendar to change both paths and refresh the selected dates. In Demo or during a replay, **Session paths** opens the same editor without interrupting the loaded session. Manual imports stay separate.

Each gnome has tinted goggles matching its journal dot and caption stripe. Each room has a permanently open passage painted into its back wall. Workers leave through one door and enter the next room through its door. In the 3D tower, workers grow slightly as they approach the front of a room. Seeking places everyone at their stations immediately. Captions describe the last recorded action once a gnome reaches its station. **Hide names & text** in the journal suppresses filenames on the stage.

Live mode needs the local launcher. It checks the selected providers for new files and complete JSONL lines about every two seconds. It starts with up to ten minutes of activity from the last 2 MiB of each recently modified file. Very long lines, earlier context and events that have not been flushed to disk may be missing. The live window holds up to 2,000 events. Each watch expires after five minutes without polling. Press Play to catch up after pausing. **Stop live** keeps the current window as a paused replay if any events arrived.

**Journal** opens **Work in focus** alongside the tower. Follow the latest activity across agents or select one gnome. The summary connects the current request with the latest action, proposed files, command and test results, and assistant updates available up to the playback position. The 30 most recent matching entries appear below. **View all** pauses the view and opens the selected gnome’s history or the full journal when following latest activity. **Hide names & text** masks names, prompts, commands and results in both views. File-only activity cannot recover requests or authors. Logs are read-only. Send messages and respond to approvals in Codex or Claude Code.

## Manual offline mode

From a source checkout, open **daemonshire.html** directly in a desktop browser and select **History**. This version has no automatic filesystem access. Use **Add folder** repeatedly to combine session trees, or **Add files**. All nested JSONL files are preselected. Browser folder upload prompts grant local access only. The standalone page makes no network requests. Use the launcher above for a path-free experience.

## Inspect a session

Select **View all** in the journal for the full replay history, or click a gnome to see its session. Filter by provider and event type or search for a file, project or action. Select a row to pause on that exact event. A glowing ring marks the active character. The side feed also links directly to events.

When the log supplies matching call IDs, a result retains the action and elapsed time, with an exit code when available. For example, you can follow a test run from its start to a failure, then find the edit that followed. Action labels are inferred from known tools and command patterns. Duration measures the gap between recorded timestamps.

**Show project and file names** and **Show requests, replies, commands and result summaries** are enabled initially. Switch both off before loading for metadata alone. The first option controls structured file and project labels. The second includes up to 1,600 characters per user or assistant message, selected command or tool descriptions, proposed edit counts and recognized test and failure lines. It carries the latest recorded request alongside work in that session. Names, code and sensitive information can appear in these excerpts even with automatic filtering. The app does not execute recorded commands.

Before screen sharing, select **Hide names & text** in the journal. This hides names and excerpts from the feed and search results, while the loaded events remain in memory. Reload the page to discard the replay.

## Controls and interpretation

Scrub the activity strip, change speed or press Space to pause when a control is not focused.

**Smart tour** compresses quiet gaps and spends more time on parallel work. The speed menu shows the estimated tour duration. The tour aims for two minutes and extends when needed to hold newcomers on screen for a second. Helpers can share a hold when they appear together. The replay clock and journal stay on the recorded moment during each hold. Room limits still apply.

**Peak activity** pauses at the largest visible working crew, favoring more helpers on ties. This uses replay activity windows, so the count describes what the tower displays. Sleeping workers, finished helpers and estimated file groups are excluded. Select **Next sub-agent** to inspect an individual helper.

At 2× and 5×, walking speeds up. At 10×, 50× and during Smart tour, gnomes go directly to their benches. Live keeps its usual door animations.

- Select JSONL logs with timestamped Codex event_msg / response_item or Claude Code assistant / user records. Malformed records and lines over 4,194,304 UTF-16 code units are skipped and counted. Per session the parser tracks up to 4,096 outstanding tool calls. Beyond that, older results may lose their action labels.
- Each file with recognized activity becomes a gnome. Idle gaps are capped at eight seconds. The feed shows local dates and times. Replays longer than two minutes default to Smart tour when they span multiple days or show parallel agents. Use the date selector under the replay title to jump to an active day, or switch to 1× for detail.
- The [longer-term plan](PLAN.md) describes future features.

## Development

Run `node tools/standalone.js` after changing the web sources and `npm test` for the parser and simulated playback tests. The tower uses original AI-generated room illustrations and character sheets, Canvas effects and a Blender-rendered articulated messenger owl and gears. Rebuild the mechanical parts with `SAMPLES=16 blender -b --factory-startup -P tools/rook.py`, then rebuild the standalone HTML.
