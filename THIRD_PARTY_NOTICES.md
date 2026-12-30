# Third-party notices

- **Stockfish 19**: GPL version 3. Unmodified official Android ARM64 universal executable from [sf_19](https://github.com/official-stockfish/Stockfish/releases/tag/sf_19). The exact release archive SHA-256 is `ebb24051aa4a222b4daaf049b882ecf1163d370c128fe02316602643f4d5e426`. Corresponding upstream source, build scripts, AUTHORS and GPL license are in `stockfish-19/`; full official source and release are linked above. The upstream NNUE download script retrieves matching network files from Stockfish. Stockfish runs as a separate process communicating via UCI. See [GPL license](stockfish-19/Copying.txt) and [Stockfish developer instructions](https://official-stockfish.github.io/docs/stockfish-wiki/Developers.html).
- **chess.js 1.4.0**: BSD 2-Clause. [Original upstream release](https://registry.npmjs.org/chess.js/-/chess.js-1.4.0.tgz), also included in `engine/chessjs.tgz`. See [license](app/assets/chess-license.txt).
- **Lichess chess-openings**: CC0, [upstream](https://github.com/lichess-org/chess-openings). Original data in `engine/` and [license](app/assets/openings-license.txt).
- **Staunty** by sadsnake1: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Original geometry, recolored and adjusted outlines/shading; original SVGs, adapted SVGs and attribution in [flat-pieces](app/assets/flat-pieces/).
- **Cardinal** by sadsnake1: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Original SVGs preserved; inline rendering removes shadow filters and namespaces local identifiers. See [cardinal](app/assets/cardinal/).
- **Classic (Cburnett)** by Colin M. L. Burnett: GPLv2 or later. Original SVG source and attribution in [pieces](app/assets/pieces/).
- Piece sources and licensing are documented in [Lichess COPYING](https://github.com/lichess-org/lila/blob/master/COPYING.md). The adapted CC artwork retains its original license and cannot be used commercially without separate permission.

Each bundled component remains under its own license. No proprietary Chess.com engine, branding or graphics are included.
