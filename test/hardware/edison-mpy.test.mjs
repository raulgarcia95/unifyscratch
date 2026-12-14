import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';

import {compileEdPy, EdPyError} from '../../src/lib/libraries/extensions/preInstall/edison-mpy.mjs';

const folder = new URL('../fixtures/edison-mpy/', import.meta.url);
const programs = readdirSync(folder).filter(file => file.endsWith('.py'))
    .sort();

// The .mpy files were made by MicroPython's official mpy-cross 1.27 (the one Edison
// V3 runs) with scripts/edison-mpy-fixtures.py: the own compiler must give the same bytes.
test('own Edison compiler gives the same bytes as mpy-cross 1.27', () => {
    assert.ok(programs.length >= 40, 'fixtures missing');
    programs.forEach(file => {
        const source = readFileSync(new URL(file, folder), 'utf8');
        const expected = readFileSync(new URL(file.replace(/\.py$/, '.mpy'), folder));
        const actual = Buffer.from(compileEdPy(source));
        assert.equal(actual.toString('hex'), expected.toString('hex'), file);
    });
});

test('Edison program files write every name in full, never as a built-in number', () => {
    const bytes = compileEdPy('import Ed\nEd.PlayBeep()\n');
    assert.deepEqual([...bytes.slice(0, 4)], [0x4d, 6, 0, 31]);
    const text = Buffer.from(bytes).toString('latin1');
    ['unifyscratch.py', '<module>', 'Ed', 'PlayBeep'].forEach(name => assert.ok(text.includes(`${name}\0`), name));
});

test('Edison compiler refuses what Edison cannot run, with the line number', () => {
    const refuses = (source, pattern) => assert.throws(() => compileEdPy(source), error =>
        error instanceof EdPyError && pattern.test(error.message));
    refuses('x = "hola"\n', /Línea 1: no se puede leer/);
    refuses('import Ed\nx = 1073741824\n', /demasiado grande/);
    refuses('x = 1\n  y = 2\n', /Línea 2: sangría/);
    refuses('for i in lista:\n    x = 1\n', /Línea 1: .*range/);
    refuses('if x:\nx = 1\n', /Línea 2: se esperaba un bloque/);
    refuses('else:\n    x = 1\n', /sin «if»/);
    refuses('x = (1 < 2 < 3)\n', /una sola comparación/);
});
