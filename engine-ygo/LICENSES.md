# Third-party sources in the YGOPro engine

Learn Retro Play's card rules run on YGOPro (the EDOPro version by Project Ignis). Exact versions: VERSIONS.json.

| Part | Where it comes from | License | In the game as |
|---|---|---|---|
| Rules core | edo9300/ygopro-core (https://github.com/edo9300/ygopro-core) | AGPL-3.0 | inside ocgcore/lib/ocgcore.sync.wasm |
| Browser build of the core | n1xx1/ocgcore-wasm (https://github.com/n1xx1/ocgcore-wasm), npm ocgcore-wasm | MIT (ocgcore/LICENSE.md) | ocgcore/ |
| Card scripts | ProjectIgnis/CardScripts (https://github.com/ProjectIgnis/CardScripts) | AGPL-3.0 | scripts-edison.js, scripts-goat.js |
| Card database | ProjectIgnis/BabelCDB (https://github.com/ProjectIgnis/BabelCDB) | none stated | data.js |
| Our period versions of cards | Learn Retro (scripts/edison, scripts/goat), changed from Project Ignis's scripts | AGPL-3.0 | scripts-edison.js, scripts-goat.js |

The source of every part is at the repository and commit in VERSIONS.json. Yu-Gi-Oh! is a trademark of Shueisha and Konami; this game is not affiliated with or endorsed by them.
