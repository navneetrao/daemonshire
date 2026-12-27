# Daemonshire

[![npm version](https://img.shields.io/npm/v/daemonshire)](https://www.npmjs.com/package/daemonshire)

Watch Claude Code and Codex work in a steampunk clock tower. Each gnome represents a session. Follow it from the Observatory to the Forge, then open the journal to see the request, file edits and test results.

![Daemonshire tower with the session journal and music controls](web/demo.png)

## Quick start

From a source checkout, open `daemonshire.html` in a desktop browser for a demo or offline JSONL replay.

For live monitoring and automatic session discovery, use Node.js 20 or newer. From a clone of this repository, run:

```sh
node server.js --open
```

Run the published npm package without cloning the repository:

```sh
npx daemonshire --open
```

Or install it globally with `npm install --global daemonshire`, then run `daemonshire --open`. No API key or database is required. On macOS, **Start.command** also launches the local checkout; on Windows, use **Start.cmd**.

## Use Daemonshire

| Mode | What to try |
| --- | --- |
| **Live** | Start a coding task. Daemonshire follows both providers by default. Open **Paths & feed** to change providers or log folders. |
| **History** | Replay today's sessions by default or choose dates. Select **Peak activity** to see the busiest crew or **Next sub-agent** to follow a helper. |
| **Demo** | Explore the tower with a scripted build. |

In **History**, choose **Edit paths** above the provider buttons. Enter a session folder or a single `.jsonl` file. Use an absolute path or one starting with `~/`, check the paths and save. Live and History share the saved paths.

Click a gnome to inspect its session. Open **Journal** to follow one worker as the build progresses.

Use the music controls in the footer to play or stop a tune, change its volume, or choose **Embers**, **After Hours**, **Daybreak**, **Copper Kettle**, or **Lanterns**. The selected tune loops independently of session playback. Music starts off and works offline.

## Privacy

Daemonshire reads local logs and never executes recorded commands. Names and message excerpts are enabled by default. Use **Hide names & text** before sharing your screen. If only file timestamps are available, Daemonshire labels estimated file groups separately from recorded agents.

See the [user guide](GUIDE.md) for setup, privacy and replay limits, or the [build plan](PLAN.md) for implementation details.

## Inspiration

Thanks to [bluetwin/hermes-grid](https://github.com/bluetwin/hermes-grid) for inspiring the idea of turning agent activity into a living world.

[MIT License](LICENSE) © 2026 Navneet Rao
