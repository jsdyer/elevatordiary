# [Elevator Diary](https://coolcode.ca/elevatordiary/)

Search Ontario residential and long-term care elevator outages by address, postal code or installation number. Compare two buildings and see when each elevator was out.

<!-- coolcode:guide -->
Try 150 Dan Leckie, open an outage and pin the address. Search a second Ontario building to compare timelines. The days count overlapping intervals once per installation.
<!-- /coolcode:guide -->

## Sources and interpretation

The [TSSA public export](https://ea.tssa.org/view-elevator-outage-records) covers reported Ontario outages in eligible residential and long-term care buildings. Reports arrive after restoration. Missing reports cannot establish uptime. We remove withdrawals and exact repeats. We retain reversed times for inspection and exclude them from duration. Calculations use published local clock readings, without daylight saving adjustments.

## Expand or customize

Edit examples and pageSize in web/data/settings.json. Run `python3 scripts/refresh.py` or supply `--csv FILE`. The Tuesday workflow checks the schema and coverage before publishing. Inspect changes in web/data/status.json and compare a building to the source. Keep prior editions in git.

## Build, test and publish

Use Python 3.12 and Node 24. The ordinary build requires no network. Install browser test support once with `python3 -m pip install -r tests/browser-requirements.txt` and `python3 -m playwright install chromium`.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Commit the reviewed inputs, source, tests, tool.json and this guide. Push main with GitHub Pages set to GitHub Actions. Verify the published link and source dates. In the CoolCode hub follow docs/tool-lifecycle.md, import the guide with `python3 scripts/sync_guides.py --with-manifests --tool elevatordiary`, regenerate README and check the catalogue, Worker and watchdog registrations. Assets stay project-relative. The final build adds the shared search navigation.

## Privacy

The browser downloads the same records for every search. The shared counter receives aggregate tool events. Following a link opens its destination. Review the selections in any link you choose to share.
