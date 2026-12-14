#!/usr/bin/env python3
"""Rebuild the golden files of test/fixtures/edison-mpy.

Each NAME.py there is compiled with MicroPython's official mpy-cross 1.27
(the version Edison V3 uses) into NAME.mpy, then the names that mpy-cross
writes as numbers of MicroPython's built-in table are written in full, as
Unifyscratch's own compiler (edison-mpy.mjs) does. The test checks that the
own compiler gives exactly these bytes.

Needs: pip install mpy-cross==1.27.0.post2
"""
import json
import os
import re
import subprocess
import sys
import tempfile

import mpy_cross

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test', 'fixtures', 'edison-mpy')
MPY_CROSS = mpy_cross.mpy_cross if hasattr(mpy_cross, 'mpy_cross') else 'mpy-cross'


def vuint(data, i):
    value = 0
    while True:
        byte = data[i]
        i += 1
        value = (value << 7) | (byte & 0x7f)
        if not byte & 0x80:
            return value, i


def venc(value):
    out = [value & 0x7f]
    value >>= 7
    while value:
        out.insert(0, 0x80 | (value & 0x7f))
        value >>= 7
    return bytes(out)


def qstr_table(data):
    assert data[0] == ord('M') and data[1] == 6, 'not an mpy v6 file'
    i = 4
    n_qstr, i = vuint(data, i)
    n_obj, i = vuint(data, i)
    entries = []
    for _ in range(n_qstr):
        value, i = vuint(data, i)
        if value & 1:
            entries.append(('static', value >> 1))
        else:
            length = value >> 1
            entries.append(('text', data[i:i + length].decode()))
            i += length + 1
    return entries, i, n_obj


def compile_file(path, out):
    subprocess.run([MPY_CROSS, '-s', 'unifyscratch.py', '-o', out, path], check=True)
    with open(out, 'rb') as handle:
        return handle.read()


def static_names():
    """Number -> text of the built-in names, found by compiling them as attributes."""
    with open(MPY_CROSS, 'rb') as handle:
        binary = handle.read()
    candidates = sorted({m.decode() for m in re.findall(rb'(?<=\x00)[A-Za-z_][A-Za-z0-9_]{0,30}(?=\x00)', binary)})
    import keyword
    candidates = [name for name in candidates if not keyword.iskeyword(name) and name != '__debug__']
    with tempfile.TemporaryDirectory() as folder:
        source = os.path.join(folder, 'probe.py')
        with open(source, 'w') as handle:
            handle.write('import Ed\n' + ''.join('Ed.%s\n' % name for name in candidates))
        entries, _, _ = qstr_table(compile_file(source, os.path.join(folder, 'probe.mpy')))
    names = {7: '<module>'}
    for (kind, value), name in zip(entries, ['unifyscratch.py', '<module>', 'Ed'] + candidates):
        if kind == 'static':
            names[value] = name
    return names


def main():
    names = static_names()
    for file in sorted(os.listdir(HERE)):
        if not file.endswith('.py'):
            continue
        with tempfile.TemporaryDirectory() as folder:
            data = compile_file(os.path.join(HERE, file), os.path.join(folder, 'out.mpy'))
        entries, end, n_obj = qstr_table(data)
        if n_obj:
            sys.exit('%s: mpy-cross made number objects; Edison programs must not need them' % file)
        out = bytearray(data[:4]) + venc(len(entries)) + venc(0)
        for kind, value in entries:
            text = (names[value] if kind == 'static' else value).encode()
            out += venc(len(text) << 1) + text + b'\0'
        out += data[end:]
        with open(os.path.join(HERE, file[:-3] + '.mpy'), 'wb') as handle:
            handle.write(out)
        print(file)


if __name__ == '__main__':
    main()
