# Type Three

A real-time civilisation game in the browser. It starts with one farm and ends, if you get there, with the power of a galaxy. It runs on phones and desktops, alone or with others. Terrain is generated in code, models are built with Blender, leaders and event plates are paintings.

## Play

    node space/server.js        # then open http://localhost:8080 (set PORT to change it)

Opened this way you can play alone, or press **Play online** and share the room code with up to 15 other nations. After the first visit it also works with no connection. You can also open `index.html` straight from disk to play alone.

Worlds save themselves in the browser, in four slots. A save from an older version is copied once before it is changed, and the start screen can bring it back.

## Files

| File | What it holds |
| --- | --- |
| `data.js`, `paths.js`, `more.js`, `tales.js`, `saga.js`, `fate.js` | the content: peoples, discoveries, focuses, powers, quests, linked tales, crossroads, gods, crises |
| `sim.js`, `war.js` | the rules. Plain JSON in, plain JSON out; the same code runs in the browser and on the server |
| `simworker.js` | runs a single-player world off the page's thread. From `file://` browsers forbid it and the page runs the world itself |
| `battle.js` | fleet and land battles fought unit by unit |
| `gfx.js`, `models.js` | globe, galaxy, battle scenes and their models |
| `ui.js`, `panels.js`, `tutorial.js`, `flags.js`, `people.js`, `*.css`, `index.html` | the interface: frame, screens, lessons, heraldry, portraits, look |
| `net.js`, `server.js` | rooms: over a server, or between open pages of one hosted page |
| `sw.js`, `manifest.webmanifest` | offline play and home-screen install. Raise the cache name in `sw.js` when files change |

Art is rebuilt by scripts in `tools/`: `models.py` (Blender) writes `models.js`, `art.py` the interface kit, `people.py` turns the paintings in `tools/src-art` into portraits and event plates. Name a new painting `leader-e2-04`, `cmdr-e1-01`, `people-07-e3` or `scene-battle`, run the script, then `node space/test.js art`.

Territories sit on a sphere of hexagons inside the rules only. `gfx.js` bends their outlines with noise, in one function (`nudge`) that terrain, borders, buildings and tapping all share, so keep them on it.

## Tests

    node space/test.js          # rules, battles, rooms: under a minute
    node space/test.js games    # also plays whole games between computer nations: several minutes
