"""Populate a local cache for check_course_python.py from the pinned public runtime."""
import argparse
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import shutil
import time

from check_course_python import CDN, resources


def download(path: Path, digest: str) -> None:
    # resources() checks the pinned lock file before trusting its package metadata.
    with TemporaryDirectory(dir=path.parent) as tmp:
        part = Path(tmp, path.name)
        for attempt in range(3):
            try:
                with urlopen(CDN + path.name, timeout=90) as stream, part.open('wb') as dst:
                    shutil.copyfileobj(stream, dst)
                if hashlib.sha256(part.read_bytes()).hexdigest() != digest:
                    raise ValueError(f'Invalid SHA-256 for {path.name}')
                part.replace(path)
                print('Cached', path.name, flush=True)
                return
            except (OSError, ValueError):
                if attempt == 2:
                    raise
                time.sleep(2 ** attempt)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    cache = parser.parse_args().cache
    cache.mkdir(exist_ok=True, parents=True)
    print('Verified', len(resources(cache, fetch_missing=download)), 'runtime files')
