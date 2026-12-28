# Editing the site

There is no build step. Edit a file, save, refresh the browser.

Almost everything you will want to change is in **`js/content.js`**. Keep the quotes and commas around the text as they are. If the page goes blank after an edit, the browser console (F12) shows the line with the missing quote or comma.

Words in braces such as `{left}` or `{n}` are filled in by the page. You may move them inside the sentence, but keep the name unchanged.

## Team members

At the top of `js/content.js`:

```js
team: [
  { name: 'علی جوادی یگانه', short: 'علی', mascot: 'exit', role: '' },
  ...
]
```

| Field | Meaning |
|---|---|
| `name` | Full name, shown on the last page |
| `short` | Name under the character card in chapter 2 |
| `mascot` | Which character this person gets: `near`, `exit` or `quiet` |
| `role` | Shown on the last page when filled in. Empty for now, because the report lists no individual roles |

To swap characters, swap the `mascot` values. Use each value once.

## Characters

`types` in the same file holds each character's name, quote (`quote`) and short descriptions (`plain`, `watch`).

The drawings are SVG code in `js/art.js`. Colours are at the top of `css/styles.css`: `--near`, `--exit`, `--quiet`. The same three colours are used for the small figures, which also differ in shape so that colour is never the only cue.

## Text

| Block in `content.js` | Chapter |
|---|---|
| `ch0` | Opening |
| `ch1` | Where do you stand? |
| `ch2` | Three characters |
| `ch3` | Left behind, reasons, field counts |
| `ch4` | The sign, the operator game (`cases`), three kinds of sign (`strat`) |
| `ch5` | Learning over 30 days |
| `ch6` | Results |
| `ch7` | Five bets (`exp`; `ans` is the index of the right option, starting at 0) |
| `ch8` | Sandbox: labels, `presets`, `missions` |
| `ch9` | Ending, station board, links (`files`) |
| `tags` | The provenance labels and their explanations |

A few short explanations that contain computed numbers sit next to their chart in `js/story.js` and `js/lab.js`.

## Sandbox parameters

**Presets** are in `ch8.presets`. Each lists only what differs from the baseline:

```js
{ id: 'crush', name: 'فاجعهٔ ساعت هفت', set: { n: 240, capacity: 140 } }
```

Add `hypo: true` and a `note` when a preset describes a situation nobody has measured.

| Name | Meaning | Baseline |
|---|---|---|
| `quiet`, `near` | Share of quiet-seeking and near-oriented passengers, % of everybody. The rest are destination-oriented | 33.3 each |
| `n` | New passengers per train | 180 |
| `capacity` | Average free spaces per train | 210 |
| `shape` | `'uniform'` or `'uneven'` | `'uniform'` |
| `notice`, `error` | See the sign, %; misread it, % of those who see it | 35, 0 |
| `late` | Late arrivals, % | 15 |
| `limit` | Longest walk the sign suggests, seconds | 25 |
| `eligibility` | Passengers who may use the women-only sections, % | 40 |
| `entry` | Passengers using the main entrance, % | 80 |
| `quality` | Accuracy of the informed sign's estimate, % | 60 |
| `a`, `b`, `c` | Weight of walking now, walking at the destination, crowding; % of the baseline value | 100 |

**Slider ranges** are in the `ctl` table of chapter 8 in `js/lab.js`: label, minimum, maximum, step. **Baseline values** are in `BASE` just above it.

## The model and the published numbers

`js/simulation.js` must stay equal to `docs/code/peak_engine.py`. If you change either, run:

```
node tools/validate.js
```

Do not edit `js/data.js` by hand. When the study's result files change, rebuild it:

```
node tools/build-data.js path/to/peak_results
```

Copy the new `study/scenarios.csv` and `study/comparisons.csv` into `data/` as well. Then read the text of chapters 6, 7 and 9 once more: the numbers update by themselves, but the sentences around them were written for the current results.
