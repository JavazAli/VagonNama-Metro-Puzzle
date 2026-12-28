# آخرین فرصت برای سوار شدن!

An interactive, Persian, right-to-left story about the VagonNama metro-guidance study. The visitor misses a train, finds out why, switches the sign on, bets against the model and then runs the real simulation in the browser.

Plain HTML, CSS and JavaScript. No build step, no server, no external requests.

## Run it locally

Open `index.html` in a browser. That is all.

If you prefer a local server: `python3 -m http.server` in this folder, then open `http://localhost:8000`.

## Publish on GitHub Pages

1. Create a repository and put **the contents of this folder** at its root, so that `index.html` is at the top level. Include the hidden file `.nojekyll`.
2. In the repository, open **Settings → Pages**.
3. Under *Build and deployment*, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
4. After a minute or two the site is at `https://<user>.github.io/<repository>/`.

All paths are relative, so a sub-folder address works without changes. A direct link to a chapter is `index.html#4` (0 to 9).

## What is where

| Path | Contents |
|---|---|
| `index.html` | Page shell |
| `js/content.js` | **All editable text**, team, characters, presets |
| `js/data.js` | Published research numbers, generated from the study's CSV files |
| `js/simulation.js` | The study's model, ported from `peak_engine.py` |
| `js/stage.js`, `js/art.js` | The platform scene and the drawings (SVG and canvas) |
| `js/story.js` | Chapters 0–5 |
| `js/lab.js` | Chapters 6–9, including the sandbox |
| `js/ui.js`, `js/app.js` | Shared helpers, navigation, saved progress |
| `css/styles.css` | Colours, type and layout |
| `assets/` | Fonts (with their OFL licences) and the icon |
| `data/` | `scenarios.csv` and `comparisons.csv` from the study |
| `docs/` | The reports, the original Python code and the guides below |
| `tools/` | Model validation and the data builder (Node.js, only for maintainers) |

- To change people, words or parameters: [docs/EDITING.md](docs/EDITING.md)
- How the browser model was checked, and its limits: `docs/model-port.html` (Persian)

## Where the numbers come from

- Results chapter: scenario `ref_180_uniform`, 160 simulated hours, seed 611.
- The five bets and the 192 combined conditions: 500 hours each, independent passengers. Their baseline is 233.7 missed boardings per hour instead of 235.0. Both are correct; the difference is sampling.
- Field observations are shown only as counts. Raw survey and interview files are **not** part of this site.
- Every number on screen carries a label: field observation, model assumption, simulation output, illustration or what-if.

A *missed boarding* is an event, not a person: someone who misses two trains counts twice.

## Checking the model

```
node tools/validate.js                      # 240 published means and interval limits
node tools/validate.js path/to/raw.csv.gz   # every hourly value of all 337 scenarios
```

The full check compares 61,636,680 values and finds no differences. `raw.csv.gz` (59 MB) is in the original research bundle.

## Known limits and open tasks

- The behavioural weights, passenger-type shares, access share and learning speed are assumptions, not calibrated on real passengers. The site says so where they appear.
- The digit-for-digit match was checked in Node.js and Chrome. Other browsers may differ in the last decimal places.
- Walking paths, positions inside a section, faces and speech are illustrative. Who stands in which section, who moves and who boards are model output.
- The sandbox can run combinations that the study did not. They use the same model with 160 hours per run.
- `role` is empty for all three team members because the report does not list individual roles. Fill it in `js/content.js`.
