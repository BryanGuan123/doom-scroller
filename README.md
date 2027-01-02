# Mining deals

A scrollable feed of mining deals that installs to a phone's Home Screen. Plain HTML, no build step.

- `deals.json` is the database. Its `howToUpdate` line explains the format. Changing this file is all it takes to add a deal.
- The Feed tab opens on a grid with one post per deal, titled by the first card in `cards.json`. Tapping a post opens that deal's cards. A new deal gets its post by itself.
- `cards.json` holds the written story cards. “All cards, shuffled” in the menu mixes every deal's cards. Deals without story cards show their dated events instead.
- `timelines.json` holds the yearly money in and out for Timeline mode, and its `about` line explains the format. `timeline.js` draws it on its side, so the phone can stay upright. A deal listed there gets a Timeline mode button on its first card and in the map's panel.
- `map.js` draws the map from `deals.json`.
- `other.json` holds the Other tab: doors that open onto more doors or something to read. `other.js` draws it. Book passages are plain text files in `passages/`; paste over the bracket, with a blank line between paragraphs.
- `quiz.json` holds the Quiz tab’s questions, and its `about` line explains the format. `quiz.js` asks them and decides when each one returns. A deal with no questions is quizzed from its timeline. Mines can be chosen on the `#quiz-mines` page; the choice is saved on the phone.
- `index.html` is the app and holds the light and dark colours (top of the first style block) and the Settings tab, `sw.js` makes it work offline, `manifest.webmanifest` and the icons make it installable.
