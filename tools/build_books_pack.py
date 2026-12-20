"""Library of Limu · build the books pack (offy-books.limupack)

The bookshelf's content is kept out of Git (see .gitignore and js/vault.js). Friends get it as one file:
run this script on the owner's machine, then send packs/offy-books.limupack to them. They import it
in the app's Settings (Import / drag & drop) and the whole shelf appears.

    python tools/build_books_pack.py

Format: LIMUPK01 single pack, the same as js/pack.js buildBlob():
    "LIMUPK01" | uint32 LE manifest length | UTF-8 JSON manifest | raw file bytes
The manifest lists every file (path, mime, offset, size); kind 'vault', id 'books'.
The service worker (sw.js) serves each file from IndexedDB under the key 'vault:books::<path>'.
Keep VAULT below in step with VAULT_RE in sw.js and with .gitignore.
"""
import json, os, struct, sys, time

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'packs', 'offy-books.limupack')

# files and folders that make up the books (paths relative to the app folder)
VAULT = [
    'data/books.js', 'data/books5.js', 'data/exambook.js', 'data/hskspec.js', 'data/synonyms.js', 'data/radicals_zh.js',
    'data/grammar/',
    'books/',
    'js/refbooks.js', 'js/timebook.js', 'js/numbook.js', 'js/radbook.js',
]
MIME = {
    '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
    '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
}
SKIP = {'.DS_Store', 'Thumbs.db'}


def files():
    out = []
    for v in VAULT:
        p = os.path.join(ROOT, v)
        if v.endswith('/'):
            if not os.path.isdir(p):
                sys.exit(f'missing folder: {v}')
            for d, _, names in os.walk(p):
                for n in sorted(names):
                    if n in SKIP:
                        continue
                    full = os.path.join(d, n)
                    out.append(os.path.relpath(full, ROOT).replace(os.sep, '/'))
        else:
            if not os.path.isfile(p):
                sys.exit(f'missing file: {v}')
            out.append(v)
    return sorted(set(out))


def main():
    paths = files()
    metas, blobs, off = [], [], 0
    for rel in paths:
        b = open(os.path.join(ROOT, rel), 'rb').read()
        ext = os.path.splitext(rel)[1].lower()
        metas.append({'path': rel, 'mime': MIME.get(ext, 'application/octet-stream'), 'offset': off, 'size': len(b)})
        blobs.append(b)
        off += len(b)
    built = time.strftime('%Y-%m-%d %H:%M')
    manifest = {
        'v': int(time.time()), 'kind': 'vault', 'id': 'books',
        'titleZh': '书架', 'titleTh': 'หนังสือทั้งชั้น', 'level': '', 'system': '', 'tier': '', 'lv': '',
        'badge': 'หนังสือทั้งชั้น', 'code': '', 'summary': f'{len(paths)} ไฟล์ · สร้างเมื่อ {built}', 'tags': ['books'],
        'files': metas,
        'data': {'v': 1, 'built': built, 'count': len(paths)},
    }
    man = json.dumps(manifest, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'wb') as f:
        f.write(b'LIMUPK01')
        f.write(struct.pack('<I', len(man)))
        f.write(man)
        for b in blobs:
            f.write(b)
    print(f'{OUT}\n{len(paths)} files, {os.path.getsize(OUT) / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
