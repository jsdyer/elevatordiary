"""Import TSSA's public CSV. Keep reported durations and wall times as published."""

import argparse, csv, hashlib, io, json, re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/data"
URL = "https://ea.tssa.org/export?page&_format=csv"
FIELDS = [
    "Elevator Address",
    "Number of elevators",
    "Installation #",
    "Number of floors served",
    "Year of installation",
    "Date and Time Outage Started",
    "Date and Time Outage Ended",
    "Duration (days)",
    "Reason",
    "Last Major",
    "Last Control",
    "Maintenance Interval",
    "Outage Record Withdrawn",
]


def parse(raw):
    rows = csv.reader(io.StringIO(raw.decode("utf-8-sig")))
    if [x.strip().rstrip(":") for x in next(rows)] != FIELDS:
        raise ValueError("Review the changed TSSA columns")
    out, seen = [], set()
    withdrawn = repeats = 0
    for row in rows:
        if len(row) != len(FIELDS) or row[-1] not in ("Yes", "No"):
            raise ValueError("Unexpected withdrawal or row format")
        if row[-1] == "Yes":
            withdrawn += 1
            continue
        if tuple(row) in seen:
            repeats += 1
            continue
        seen.add(tuple(row))
        (
            addr,
            n,
            unit,
            floors,
            year,
            start,
            end,
            days,
            reason,
            major,
            control,
            interval,
            _,
        ) = row
        parts = [
            re.sub(r"\s+", " ", x.strip())
            for x in addr.splitlines()
            if x.strip() and x.strip().lower() != "canada"
        ]
        place, postal = parts[-1].rsplit(" ON ", 1)
        street = ", ".join(parts[:-1])
        if not street or not unit or not reason or not postal:
            raise ValueError("Incomplete address, installation or reason")
        a, b = [
            datetime.strptime(x.strip(), "%I:%M%p %b %d, %Y").isoformat(
                timespec="minutes"
            )
            for x in (start, end)
        ]
        if int(days) < 0:
            raise ValueError("Negative reported duration")
        out.append(
            [
                street,
                place,
                postal,
                unit,
                a,
                b,
                int(days),
                reason,
                int(n),
                int(floors),
                int(year),
                interval,
                major,
                control,
            ]
        )
    if not out:
        raise ValueError("Empty export")
    return dict(
        fields="street city postal installation start end days reason elevators floors installed interval major control".split(),
        rows=sorted(out),
        withdrawn=withdrawn,
        duplicates=repeats,
    )


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--csv", type=Path)
    args = p.parse_args()
    if args.csv:
        raw = args.csv.read_bytes()
    else:
        with urlopen(
            Request(
                URL,
                headers={
                    "User-Agent": "CoolCode.ca Elevator Diary (+https://coolcode.ca/elevatordiary/)"
                },
            ),
            timeout=150,
        ) as r:
            raw = r.read(20000001)
    if len(raw) > 20000000:
        raise ValueError("Oversize CSV")
    data = parse(raw)
    status = OUT / "status.json"
    count = len(data["rows"])
    if status.exists() and count < json.loads(status.read_text())["count"] * 0.75:
        raise ValueError("Large drop in coverage. Review the source before publishing.")
    info = dict(
        checked_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
        count=count,
        source=URL,
        sha256=hashlib.sha256(raw).hexdigest(),
    )
    (OUT / "outages.json").write_text(
        json.dumps({**info, **data}, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    status.write_text(json.dumps(info, indent=2) + "\n")
    print(count, "retained reports")


if __name__ == "__main__":
    main()
