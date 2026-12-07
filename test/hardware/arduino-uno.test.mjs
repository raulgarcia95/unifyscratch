import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EventEmitter} from 'node:events';
import {blockClass as ArduinoUno, entry, UNO_HEX_PATH} from '../../src/lib/libraries/extensions/preInstall/arduino-uno.mjs';
import {flashUno, parseIntelHex, UNO_MAX_PROGRAM} from '../../src/lib/libraries/extensions/preInstall/stk500.mjs';
import {guideFor} from '../../src/lib/libraries/extensions/setup-guides.mjs';

const HEX = readFileSync(new URL(`../../${UNO_HEX_PATH}`, import.meta.url), 'utf8');

class BasePort {
    async open (options) {
        this.options = options;
        this.opened = (this.opened || 0) + 1;
        this.readable = new ReadableStream({start: controller => {
            this.output = controller;
        }});
        this.writable = new WritableStream({write: data => this.input(Array.from(data))});
    }
    async close () {
        this.readable = null;
        this.writable = null;
    }
    async setSignals (signals) {
        this.signals = (this.signals || []).concat([signals]);
    }
    send (bytes) {
        this.output.enqueue(new Uint8Array(bytes));
    }
}

// Optiboot-like bootloader: STK500 v1, 128 byte pages, ATmega328P.
class FakeOptiboot extends BasePort {
    constructor ({baud = 115200, signature = [0x1e, 0x95, 0x0f]} = {}) {
        super();
        this.baud = baud;
        this.signature = signature;
        this.flash = new Uint8Array(32768).fill(0xff);
        this.pending = [];
        this.left = false;
    }
    input (bytes) {
        if (this.options.baudRate !== this.baud) return; // wrong speed: garbage, no answer
        this.pending.push(...bytes);
        for (;;) {
            const end = this.pending.indexOf(0x20);
            if (end < 0) return;
            const cmd = this.pending[0];
            const need = cmd === 0x64 ? 4 + ((this.pending[1] << 8) | this.pending[2]) : end;
            if (this.pending.length < need + 1 || this.pending[need] !== 0x20) return;
            const body = this.pending.splice(0, need + 1);
            this.command(body);
        }
    }
    command (body) {
        const ok = (...data) => this.send([0x14, ...data, 0x10]);
        switch (body[0]) {
        case 0x30: case 0x50: return ok();
        case 0x75: return ok(...this.signature);
        case 0x55: this.address = (body[1] | (body[2] << 8)) * 2; return ok();
        case 0x64: {
            const size = (body[1] << 8) | body[2];
            this.flash.set(body.slice(4, 4 + size), this.address);
            return ok();
        }
        case 0x74: {
            const size = (body[1] << 8) | body[2];
            return ok(...this.flash.slice(this.address, this.address + size));
        }
        case 0x51: this.left = true; return ok();
        default: return this.send([0x15]);
        }
    }
}

// The board running the Unifyscratch program: text orders.
class FakeUno extends BasePort {
    constructor () {
        super();
        this.lines = [];
        this.partial = '';
    }
    input (bytes) {
        this.partial += String.fromCharCode(...bytes);
        let index;
        while ((index = this.partial.indexOf('\n')) >= 0) {
            const line = this.partial.slice(0, index);
            this.partial = this.partial.slice(index + 1);
            this.lines.push(line);
            if (line === '?') this.send(Array.from(new TextEncoder().encode('UN1\n')));
            const kit = /^Q (\d+) (\w+)(.*)$/.exec(line);
            if (kit) {
                const replies = {AR: '512', DR: '0', DP: '1', US: '31', DH: '2100 50', I2R: '104'};
                let reply = replies[kit[2]] || '0';
                if (kit[2] === 'I2R' && !/^ 104 /.test(kit[3])) reply = 'E';
                this.send(Array.from(new TextEncoder().encode(`Q ${kit[1]} ${reply}\n`)));
            }
        }
    }
}

const withSerial = async (port, run) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {serial: {requestPort: async () => port}}
    });
    try {
        await run();
    } finally {
        if (previous) Object.defineProperty(globalThis, 'navigator', previous);
        else delete globalThis.navigator;
    }
};

test('the published .hex is a small program for the UNO', () => {
    const image = parseIntelHex(HEX);
    assert.ok(image.length > 4000 && image.length < UNO_MAX_PROGRAM, `${image.length} bytes`);
    // reset vector: jmp
    assert.equal(image[0], 0x0c);
    assert.equal(image[1], 0x94);
    assert.throws(() => parseIntelHex(':0100000000FE\n'), /checksum/);
});

test('the program is written and checked through the bootloader', async () => {
    const image = parseIntelHex(HEX);
    const board = new FakeOptiboot();
    const progress = [];
    await flashUno(board, image, {onProgress: value => progress.push(value)});
    assert.deepEqual(Array.from(board.flash.slice(0, image.length)), Array.from(image));
    assert.equal(board.left, true);
    assert.equal(progress.at(-1), 1);
    assert.deepEqual(board.signals[0], {dataTerminalReady: false, requestToSend: false}, 'board reset');
    assert.equal(board.readable, null, 'port closed');
});

test('old 57600 baud bootloaders are found, other chips refused', async () => {
    const image = parseIntelHex(HEX);
    const old = new FakeOptiboot({baud: 57600});
    await flashUno(old, image);
    assert.equal(old.opened, 2);
    assert.equal(old.flash[0], image[0]);
    await assert.rejects(flashUno(new FakeOptiboot({signature: [0x1e, 0x98, 0x01]}), image), /no es una Arduino UNO/);
});

test('kit and pin blocks send the UNO orders', async () => {
    const port = new FakeUno();
    await withSerial(port, async () => {
        const uno = new ArduinoUno(new EventEmitter());
        await uno.connect();
        assert.equal(port.options.baudRate, 115200);
        const opcodes = uno.getInfo().blocks.map(block => block.opcode);
        for (const opcode of ['upload', 'digitalWrite', 'kitOledText', 'kitImu', 'kitDht', 'kitStripAll', 'kitIrKey']) {
            assert.ok(opcodes.includes(opcode), opcode);
        }
        await uno.digitalWrite({PIN: 'D13', VALUE: '1'});
        await uno.pwmWrite({PIN: '5', VALUE: 255});
        assert.equal(await uno.digitalRead({PIN: '2', MODE: 'pullup'}), true);
        assert.equal(await uno.analogRead({PIN: 'A0'}), 512);
        assert.equal(await uno.kitDistance({TRIG: '7', ECHO: '8'}), 31);
        assert.equal(await uno.kitDht({PIN: '4', VALUE: 'humidity'}), 50);
        await uno.kitServo({PIN: '9', ANGLE: 45});
        await uno.servoOff({PIN: '9'});
        const orders = port.lines.filter(line => line.startsWith('Q ')).map(line => line.split(' ').slice(2)
            .join(' '));
        assert.deepEqual(orders, ['DW 13 1', 'PW 5 1023', 'DP 2', 'AR 14', 'US 7 8', 'DH 4', 'SV 9 45', 'SX 9']);
        assert.throws(() => uno.pwmWrite({PIN: '4', VALUE: 10}), /Pin no permitido|pin/i);
        // A missing I2C device is a clear error.
        await assert.rejects(uno.kitImu({AXIS: 'ax'}), /no responde/);
        await uno.disconnect();
        assert.equal(port.lines.at(-1), 'S');
    });
});

test('Arduino UNO card and guide', () => {
    assert.equal(entry.extensionId, 'arduinoUno');
    assert.equal(entry.category, 'boards');
    const guide = guideFor('arduinoUno');
    assert.ok(guide.sections[0].steps.some(step => step[1].includes('cargar el programa de Unifyscratch en la placa')));
});
