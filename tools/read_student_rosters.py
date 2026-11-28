"""Read enrollment XLS files in ZIP archives without extracting extra personal data.

Requires xlrd for the legacy XLS format. Output is private deployment input,
not a file to commit to the source repository.
"""

from __future__ import annotations

import argparse
from collections import Counter
import json
from pathlib import Path
import re
import zipfile


def read_rosters(directory: Path) -> tuple[list[dict], dict]:
    import xlrd

    students: dict[str, str] = {}
    courses: Counter = Counter()
    periods: Counter = Counter()
    files = rows = duplicates = 0
    archives = sorted(directory.glob("*.zip"))
    if not archives:
        raise ValueError("No ZIP archives found")
    for archive in archives:
        with zipfile.ZipFile(archive) as zipped:
            for entry in zipped.infolist():
                if entry.is_dir() or not entry.filename.lower().endswith(".xls"):
                    continue
                if entry.file_size > 20_000_000:
                    raise ValueError("Roster exceeds the 20 MB per-file limit")
                workbook = xlrd.open_workbook(file_contents=zipped.read(entry))
                files += 1
                for sheet in workbook.sheets():
                    if sheet.nrows == 0:
                        continue
                    headers = [str(c).strip() for c in sheet.row_values(0)]
                    required = ("学号", "姓名", "学年", "学期", "课程名称")
                    if any(headers.count(key) != 1 for key in required):
                        raise ValueError(f"Unexpected headers in {archive.name}/{entry.filename}")
                    columns = {key: headers.index(key) for key in required}
                    for row in range(1, sheet.nrows):
                        if all(not str(value).strip() for value in sheet.row_values(row)):
                            continue
                        # Only text IDs are safe: Excel may have lost leading zeros
                        # or precision before a numeric cell reaches this importer.
                        cell = sheet.cell(row, columns["学号"])
                        if cell.ctype != xlrd.XL_CELL_TEXT:
                            raise ValueError(f"Student ID must be text: {entry.filename}, row {row + 1}")
                        student_id = cell.value.strip()
                        name = str(sheet.cell_value(row, columns["姓名"])).strip()
                        if not re.fullmatch(r"[0-9]{4,32}", student_id) or not name or len(name) > 64:
                            raise ValueError(f"Invalid ID/name: {entry.filename}, row {row + 1}")
                        if student_id in students:
                            if students[student_id] != name:
                                raise ValueError(f"Conflicting names for an ID: {entry.filename}, row {row + 1}")
                            duplicates += 1
                        students[student_id] = name
                        rows += 1
                        courses[str(sheet.cell_value(row, columns["课程名称"]))] += 1
                        period = tuple(str(sheet.cell_value(row, columns[key])) for key in ("学年", "学期"))
                        periods[period] += 1
    if not students or len(periods) != 1:
        raise ValueError("Expected a non-empty roster for exactly one academic term")
    return (
        [{"institutional_id": key, "real_name": value} for key, value in sorted(students.items())],
        {"archives": len(archives), "files": files, "rows": rows, "unique_students": len(students),
         "duplicate_rows": duplicates, "courses": dict(courses),
         "periods": [{"year": year, "semester": semester, "rows": count} for (year, semester), count in periods.items()]},
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    students, summary = read_rosters(args.directory)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    # Exclusive creation avoids replacing an earlier reviewed import input.
    with args.output.open("x", encoding="utf-8") as handle:
        json.dump(students, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
