"""Normalize the NEW one-page donor for exact render comparison, not publish."""
from __future__ import annotations
import argparse
import zipfile
from copy import deepcopy
from pathlib import Path
from integrate_physics_pptx_media import read_package, slides_in_order, set_donor_footer


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--page", type=int, required=True)
    parser.add_argument("--total", type=int, required=True)
    args = parser.parse_args()
    if args.source.resolve() == args.out.resolve():
        raise ValueError("Do not overwrite the authored donor")
    package, infos = read_package(args.source)
    slides = slides_in_order(package)
    if len(slides) != 1:
        raise ValueError("The media donor must have one slide")
    package[slides[0]] = set_donor_footer(package[slides[0]], args.page, args.total)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(args.out, "x") as archive:
        for name, data in package.items():
            archive.writestr(deepcopy(infos[name]), data)


if __name__ == "__main__":
    main()
