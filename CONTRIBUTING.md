# Contributing to CorsaPlay

Thanks for helping! CorsaPlay is a small fan project, MIT licensed. Every bug report, car fix and idea makes it better.

## Report a bug

Open an [issue](../../issues/new/choose) and pick **Bug report**. Please add:

- which **car** and **track** (or the Eifel free roam)
- what you expected and what happened, a screenshot if you can
- `Documents\CorsaPlay\server.log` and `Documents\CorsaPlay\native.log`

## A car's display doesn't fit

Pick **Car display** in the issue form. Set the area yourself first (sidebar → Settings → Screen → Adjust area), then copy the car's entry from `Documents\CorsaPlay\display-config.json` into the issue. Good values can become the default for everyone.

## Ideas and translations

Ideas go into a **Feature request**. Texts are German in the code and translated in `client/display-app.js` (`TR_EN`); a new language needs a new table there plus the docs in `docs/`.

## Code

1. Fork the repo and create a branch.
2. Set up: Visual Studio 2022 (C++ desktop), CMake, Node.js 20+.
   ```powershell
   native\build.ps1
   cd app; npm install; node server.js --demo
   ```
   Open `http://127.0.0.1:47811/preview.html`: the display runs in the browser with demo data, no game needed.
3. Keep the display code **ES5** (`client/display-app.js` runs in the game's UI engine: no `let`, arrow functions or template strings).
4. Test in the game if you can, and say so in the pull request.
5. Open a pull request with a short description and a screenshot for visible changes.

More details, server flags and tools: [docs/ENTWICKLER.md](docs/ENTWICKLER.md) (German).

## Rules

- Only original work. Don't copy code, images or sounds from other mods, apps or the game.
- Never commit game files or anything unpacked from them. CorsaPlay reads game data only at runtime on the user's PC.
- Be friendly. Single player only: CorsaPlay is not meant for online racing.
