import {
  $,
  el,
  box,
  button,
  options,
  read,
  params,
  ready,
  fail,
  download,
  num,
  meter,
} from './common.mjs';
import { buildings, matches, stamp, valid, total } from './model.mjs';
const day = (s) => s.slice(0, 10),
  fmt = (n) => n.toLocaleString('en-CA', { maximumFractionDigits: 1 });
function stats(items) {
  return box(
    'div',
    'figures',
    ...items.map(([v, k]) => box('div', '', el('strong', v), k)),
  );
}
async function main() {
  const [d, cfg] = await Promise.all([read('outages'), read('settings')]);
  const all = d.rows.map((r) =>
      Object.fromEntries(d.fields.map((k, i) => [k, r[i]])),
    ),
    groups = buildings(all);
  const byId = (id) => groups.find((b) => b.id === id);
  let pin = byId(params.get('compare')),
    selected = byId(params.get('building')),
    limit = cfg.pageSize;
  $('edition').textContent =
    'TSSA export checked ' +
    day(d.checked_at) +
    ' · ' +
    num(all.length) +
    ' reports at ' +
    num(groups.length) +
    ' addresses. Owners report after service returns. This page cannot tell you whether a lift works today.';
  $('audit').textContent =
    d.withdrawn +
    ' withdrawn rows and ' +
    d.duplicates +
    ' exact repeats were excluded. ' +
    total(all).invalid +
    ' records have conflicting times in this edition.';
  options(
    $('year'),
    [
      ['', 'All years'],
      ...new Set(
        all
          .map((r) => r.start.slice(0, 4))
          .sort()
          .reverse(),
      ),
    ],
    params.get('year'),
  );
  options(
    $('reason'),
    [['', 'All reasons'], ...new Set(all.map((r) => r.reason).sort())],
    params.get('reason'),
  );
  $('q').value = params.get('q') ?? (selected ? '' : cfg.examples[0] || '');
  const filter = (b) =>
    b.rows
      .filter(
        (r) =>
          r.start.startsWith($('year').value) &&
          (!$('reason').value || r.reason === $('reason').value),
      )
      .sort((a, b) => b.start.localeCompare(a.start));
  function panel(b, lo, hi) {
    const rows = filter(b),
      t = total(rows),
      p = box(
        'article',
        'panel',
        el(
          'div',
          pin === b
            ? 'Pinned building'
            : $('q').value === cfg.examples[0]
              ? 'Example building'
              : 'Selected building',
          'eyebrow',
        ),
        el('h2', b.name),
        el('p', b.place),
      );
    if (!rows.length) {
      p.append(el('p', 'No reports match these filters here.'));
      return p;
    }
    p.append(
      box(
        'div',
        'band',
        stats([
          [rows.length, 'reports'],
          [new Set(rows.map((r) => r.installation)).size, 'lifts in reports'],
          [rows.some(valid) ? fmt(t.days) : '—', 'elevator-days'],
        ]),
        el(
          'small',
          'Overlaps count once per lift. Several lifts can be out on the same day.',
        ),
      ),
    );
    if (t.invalid || t.overlap)
      p.append(
        el(
          'p',
          t.overlap +
            ' overlapping intervals · ' +
            t.invalid +
            ' excluded for reversed dates.',
          'sub gap',
        ),
      );
    const lifts = [...new Set(rows.filter(valid).map((r) => r.installation))]
      .map((id) => [id, total(rows.filter((r) => r.installation === id)).days])
      .sort((a, b) => b[1] - a[1]);
    if (lifts.length) {
      p.append(
        el('h3', 'Days out by elevator', 'gap'),
        el(
          'p',
          'Each building scales to its longest total. Numbers identify the installations.',
          'sub',
        ),
      );
      for (const [id, days] of lifts)
        p.append(
          box(
            'div',
            'hbar',
            '#' + id,
            meter(days, lifts[0][1]),
            el('b', fmt(days) + ' d'),
          ),
        );
    }
    p.append(
      el('h3', 'Outage history', 'gap'),
      el(
        'p',
        'One bar per report on a shared date scale. Open a row for the installation and owner’s figures.',
        'sub',
      ),
    );
    if (Number.isFinite(lo))
      p.append(
        box(
          'div',
          'axis',
          new Date(lo).toISOString().slice(0, 10),
          el('span', new Date(hi).toISOString().slice(0, 10)),
        ),
      );
    for (const r of rows) {
      const detail = el('details', null, 'moment'),
        summary = el(
          'summary',
          day(r.start) +
            ' → ' +
            day(r.end) +
            ' · ' +
            (valid(r)
              ? fmt((stamp(r.end) - stamp(r.start)) / 86400000) + ' d'
              : 'check dates'),
        );
      if (valid(r)) {
        const bar = el('i'),
          span = Math.max(hi - lo, 1);
        bar.style.left =
          Math.min(99, (100 * (stamp(r.start) - lo)) / span) + '%';
        bar.style.width = (100 * (stamp(r.end) - stamp(r.start))) / span + '%';
        summary.append(box('div', 'lane', bar));
      }
      summary.append(
        el('span', '#' + r.installation + ' · ' + r.reason, 'compact'),
      );
      detail.append(
        summary,
        el(
          'p',
          r.start.replace('T', ' ') +
            ' to ' +
            r.end.replace('T', ' ') +
            ' · source duration ' +
            r.days +
            ' days.',
        ),
        el(
          'p',
          r.elevators +
            ' elevators listed · ' +
            r.floors +
            ' floors served · installed ' +
            r.installed +
            ' · maintenance interval ' +
            (r.interval || 'unknown') +
            '.',
        ),
      );
      p.append(detail);
    }
    p.append(
      button('Download these reports', () =>
        download('elevator-history.csv', [
          d.fields,
          ...rows.map((r) => d.fields.map((k) => r[k])),
        ]),
      ),
    );
    return p;
  }
  function show(reset = false) {
    const hits = groups.filter(
      (b) => matches(b, $('q').value) && filter(b).length,
    );
    if (pin && !$('q').value && !selected) selected = undefined;
    else if (reset || !hits.includes(selected))
      selected = hits.find((b) => b !== pin) || hits[0];
    $('matches').textContent =
      num(hits.length) + (hits.length === 1 ? ' address' : ' addresses');
    const shown = hits.slice(0, limit);
    if (selected && !shown.includes(selected)) shown.unshift(selected);
    $('list').replaceChildren(
      ...shown.map((b) => {
        const btn = button(b.name, () => {
          selected = b;
          show();
          if (innerWidth < 791) $('pinbar').scrollIntoView();
        });
        btn.append(el('span', b.place + ' · ' + filter(b).length + ' reports'));
        btn.setAttribute('aria-pressed', String(b === selected));
        return btn;
      }),
    );
    $('more').hidden = hits.length <= limit;
    $('pinbar').replaceChildren();
    if (pin)
      $('pinbar').append(
        button('Unpin ' + pin.name, () => {
          pin = null;
          show();
        }),
        'Search for a second address.',
      );
    else if (selected)
      $('pinbar').append(
        button(
          'Pin to compare',
          () => {
            pin = selected;
            selected = undefined;
            $('q').value = '';
            show(true);
            $('q').focus();
          },
          'primary',
        ),
      );
    const chosen = [...new Set([pin, selected].filter(Boolean))],
      rows = chosen.flatMap(filter).filter(valid);
    const lo = Math.min(...rows.map((r) => stamp(r.start))),
      hi = Math.max(...rows.map((r) => stamp(r.end)));
    $('cards').replaceChildren(...chosen.map((b) => panel(b, lo, hi)));
    if (!hits.length)
      $('list').append(
        el(
          'p',
          'No matching address in this export. Try a shorter street name or clear filters. Missing reports cannot establish availability.',
        ),
      );
  }
  for (const x of cfg.examples)
    $('examples').append(
      button(x, () => {
        $('q').value = x;
        $('year').value = $('reason').value = '';
        show(true);
      }),
    );
  $('more').onclick = () => {
    limit += cfg.pageSize;
    show();
  };
  $('clear').onclick = () => {
    pin = null;
    $('q').value = $('year').value = $('reason').value = '';
    limit = cfg.pageSize;
    show(true);
  };
  for (const id of ['q', 'year', 'reason'])
    $(id).oninput = () => {
      limit = cfg.pageSize;
      show(id === 'q');
    };
  show();
  ready(() => ({
    q: $('q').value,
    building: selected?.id || '',
    compare: pin?.id || '',
    year: $('year').value,
    reason: $('reason').value,
  }));
}
main().catch(fail);
