# Type Three

A real-time civilisation game in the browser. It starts with one farm and ends, if you get there, with the power of a galaxy. It runs on phones and desktops, alone or with others. Everything you see is generated in code; there are no image or model files.

## Play

    node space/server.js        # then open http://localhost:8080 (set PORT to change it)

Opened this way you can play alone, or press **Play online** and share the room code with up to 15 other nations. After the first visit it also works with no connection. You can also open `index.html` straight from disk to play alone.

Worlds save themselves in the browser, in four slots.

## Files

| File | What it holds |
| --- | --- |
| `data.js`, `paths.js`, `more.js`, `tales.js`, `fate.js` | the content: peoples, discoveries, focuses, powers, quests, crossroads, gods |
| `sim.js` | the rules. Plain JSON in, plain JSON out; the same code runs in the browser and on the server |
| `battle.js` | fleet battles fought ship by ship |
| `gfx.js` | globe, galaxy, battle scene |
| `ui.js`, `style.css`, `index.html` | the interface |
| `net.js`, `server.js` | rooms: over a server, or between open pages of one hosted page |
| `sw.js`, `manifest.webmanifest` | offline play and home-screen install. Raise the cache name in `sw.js` when files change |

Territories sit on a sphere of hexagons inside the rules only. `gfx.js` bends their outlines with noise, in one function (`nudge`) that terrain, borders, buildings and tapping all share, so keep them on it.

## Tests

    node space/test.js          # rules, battles, rooms: under a minute
    node space/test.js games    # also plays whole games between computer nations: several minutes
