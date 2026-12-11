import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {
    blockClass as TaleBotPro, entry, encodeFrame, crc16, FrameReader, moveCommand, wheelsCommand, eyesCommand,
    noteFrequency, STOP_COMMAND, CMD, UART_SERVICE, UART_WRITE, UART_NOTIFY, NAME_PREFIXES
} from '../../src/lib/libraries/extensions/preInstall/talebot-pro.mjs';
import {guideFor} from '../../src/lib/libraries/extensions/setup-guides.mjs';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------- Simulated Tale-Bot Pro: Nordic UART, 0xFE frames, answers 0x88 when done ----------

class FakeTaleBot extends EventTarget {
    constructor ({answers = true, service = true, doneAfterMs = 5, pieces = 20} = {}) {
        super();
        this.name = 'TaleBot-PRO-01';
        this.answers = answers;
        this.doneAfterMs = doneAfterMs;
        this.pieces = pieces;
        this.reader = new FrameReader();
        this.writes = [];
        this.commands = [];
        this.position = {x: 0, y: 0, heading: 0}; // mm and degrees, 0 = forward
        this.eyes = {left: [0, 0, 0], right: [0, 0, 0]};
        this.wheels = [0, 0];
        this.tones = [];
        const bot = this;
        this.notify = new (class extends EventTarget {
            async startNotifications () {
                this.notifying = true;
            }
        })();
        const write = {
            uuid: UART_WRITE,
            properties: {write: false, writeWithoutResponse: true},
            async writeValueWithoutResponse (data) {
                bot.receive(Uint8Array.from(data));
            }
        };
        const gattService = {getCharacteristic: async uuid => {
            if (uuid === UART_WRITE) return write;
            if (uuid === UART_NOTIFY) return bot.notify;
            throw new Error('NotFoundError');
        }};
        this.gatt = {
            connected: false,
            connect: async () => {
                this.gatt.connected = true;
                return {getPrimaryService: async uuid => {
                    if (!service || uuid !== UART_SERVICE) throw new Error('NotFoundError');
                    return gattService;
                }};
            },
            disconnect: () => {
                this.gatt.connected = false;
                this.dispatchEvent(new Event('gattserverdisconnected'));
            }
        };
    }

    // Sends a frame back in BLE-sized pieces, as a notification each.
    reply (payload) {
        if (!this.answers || !this.gatt.connected) return;
        const bytes = encodeFrame(payload);
        for (let i = 0; i < bytes.length; i += this.pieces) {
            const piece = bytes.slice(i, i + this.pieces);
            this.notify.value = new DataView(piece.buffer, piece.byteOffset, piece.byteLength);
            this.notify.dispatchEvent(new Event('characteristicvaluechanged'));
        }
    }

    receive (bytes) {
        this.writes.push(Array.from(bytes));
        for (const payload of this.reader.push(bytes)) this.act(payload);
    }

    act (payload) {
        this.commands.push(payload);
        const [cmd, ...data] = payload;
        const word = (hi, lo) => (hi << 8) | lo;
        if (cmd === CMD.newProtocol) return this.reply([CMD.newProtocol, 0]);
        if (cmd === CMD.version) return this.reply([CMD.version, 1, 2, 3, 4]);
        if (cmd === CMD.move) {
            const amount = word(data[1], data[2]);
            if (data[0] === 1 || data[0] === 2) {
                const sign = data[0] === 1 ? 1 : -1;
                const rad = this.position.heading * Math.PI / 180;
                this.position.x = Math.round(this.position.x + (sign * amount * Math.sin(rad))) || 0;
                this.position.y = Math.round(this.position.y + (sign * amount * Math.cos(rad))) || 0;
            } else {
                const turn = data[0] === 3 ? -amount : amount;
                this.position.heading = (((this.position.heading + turn) % 360) + 360) % 360;
            }
        }
        if (cmd === CMD.wheels) {
            const speed = (dir, hi, lo) => (dir === 2 ? -1 : 1) * word(hi, lo);
            this.wheels = [speed(data[1], data[2], data[3]), speed(data[4], data[5], data[6])];
            return;
        }
        if (cmd === CMD.eyes) {
            if (data[0] & 1) this.eyes.left = data.slice(1, 4);
            if (data[0] & 2) this.eyes.right = data.slice(1, 4);
            return;
        }
        if (cmd === CMD.tone) this.tones.push([word(data[0], data[1]), word(data[2], data[3])]);
        setTimeout(() => this.reply([CMD.done, cmd]), this.doneAfterMs);
    }
}

const withBluetooth = async (device, fn) => {
    const requests = [];
    const bluetooth = {requestDevice: async options => {
        requests.push(options);
        return device;
    }};
    Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {bluetooth}});
    try {
        await fn(requests);
    } finally {
        delete globalThis.navigator;
    }
};

const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(' ');

test('frames match the MatataBot frames of Matatalab’s web editor byte for byte', () => {
    assert.equal(hex(encodeFrame([0x7e, 2, 2, 0, 0])), 'fe 07 7e 02 02 00 00 97 77');
    assert.equal(hex(encodeFrame([CMD.version, 1])), 'fe 04 01 01 33 4c');
    assert.equal(hex(encodeFrame(moveCommand('forward', 100))), 'fe 06 10 01 00 64 dc 3c');
    assert.equal(hex(encodeFrame(eyesCommand('both', '#ff0000'))), 'fe 07 17 03 ff 00 00 f1 60');
    // CRC-16/CCITT-FALSE check value.
    assert.equal(crc16(Array.from('123456789', c => c.charCodeAt(0))), 0x29b1);
});

test('0xFE and 0xFD inside a frame are escaped and read back', () => {
    const payload = [CMD.eyes, 3, 0xfe, 0xfd, 0x10];
    const bytes = encodeFrame(payload);
    assert.equal(bytes.slice(2).includes(0xfe), false);
    const reader = new FrameReader();
    // Arrives in pieces, with noise before it and a corrupted copy after it.
    assert.deepEqual(reader.push([0x00, 0x13, ...bytes.slice(0, 3)]), []);
    assert.deepEqual(reader.push(bytes.slice(3)), [payload]);
    const bad = Array.from(bytes);
    bad[3] ^= 1;
    assert.deepEqual(reader.push(bad), []);
    assert.deepEqual(reader.push(bytes), [payload]);
});

test('command builders: wheels, stop, notes', () => {
    assert.deepEqual(wheelsCommand(100, -50), [CMD.wheels, 3, 1, 0, 250, 2, 0, 125]);
    assert.deepEqual(STOP_COMMAND, [CMD.wheels, 3, 1, 0, 0, 1, 0, 0]);
    assert.deepEqual(moveCommand('left', 90), [CMD.move, 3, 0, 90]);
    assert.deepEqual(moveCommand('right', 360), [CMD.move, 4, 1, 104]);
    assert.equal(noteFrequency('C'), 262);
    assert.equal(noteFrequency('A+'), 880);
    assert.equal(noteFrequency('440'), 440);
    assert.throws(() => noteFrequency('H'), /Nota desconocida/);
});

test('connects by Web Bluetooth, reads the version and drives a square on the simulated robot', async () => {
    const robot = new FakeTaleBot({pieces: 3});
    await withBluetooth(robot, async requests => {
        const runtime = new EventEmitter();
        const connections = [];
        runtime.on('PERIPHERAL_CONNECTED', () => connections.push(true));
        runtime.on('PERIPHERAL_DISCONNECTED', () => connections.push(false));
        const bot = new TaleBotPro(runtime);
        await assert.rejects(bot.move({DIRECTION: 'forward', STEPS: 1}), /Conecta Tale-Bot Pro/);
        await bot.connectBluetooth();
        assert.equal(bot.isConnected(), true);
        assert.deepEqual(requests[0].filters, [
            {services: [UART_SERVICE]}, ...NAME_PREFIXES.map(namePrefix => ({namePrefix}))
        ]);
        assert.equal(bot.firmwareVersion(), '2.3.4');
        assert.deepEqual(robot.commands.slice(0, 2), [[0x7e, 2, 2, 0, 0], [CMD.version, 1]]);
        for (let side = 0; side < 4; side++) {
            await bot.move({DIRECTION: 'forward', STEPS: 2});
            await bot.turn({SIDE: 'right', ANGLE: '90'});
        }
        assert.deepEqual(robot.position, {x: 0, y: 0, heading: 0});
        await bot.moveCm({DIRECTION: 'backward', CM: 15});
        assert.deepEqual(robot.position, {x: 0, y: -150, heading: 0});
        await bot.turn({SIDE: 'left', ANGLE: 45});
        assert.equal(robot.position.heading, 315);
        await bot.eyes({SIDE: 'left', COLOR: '#00ff00'});
        await bot.eyes({SIDE: 'right', COLOR: '#0000ff'});
        assert.deepEqual(robot.eyes, {left: [0, 255, 0], right: [0, 0, 255]});
        await bot.eyesOff();
        assert.deepEqual(robot.eyes, {left: [0, 0, 0], right: [0, 0, 0]});
        await bot.playNote({NOTE: 'G', BEATS: 0.5});
        assert.deepEqual(robot.tones, [[392, 250]]);
        await bot.dance({NUMBER: 3});
        await bot.action({NUMBER: 9});
        await bot.playMelody({NUMBER: 2});
        await bot.playSong({NUMBER: 1});
        assert.deepEqual(robot.commands.slice(-4), [[CMD.dance, 3], [CMD.action, 6], [CMD.melody, 1, 2], [CMD.melody, 1, 17]]);
        await bot.wheels({LEFT: 40, RIGHT: -40});
        assert.deepEqual(robot.wheels, [100, -100]);
        await bot.stop();
        assert.deepEqual(robot.wheels, [0, 0]);
        assert.match(bot.lastMessage(), /^88 /);
        assert.match(bot.messages(), /→ fe .* \| ← /);
        await bot.disconnect();
        assert.equal(bot.isConnected(), false);
        assert.deepEqual(connections, [true, false]);
    });
});

test('a robot that never answers still connects and the blocks wait their usual time', async () => {
    const robot = new FakeTaleBot({answers: false});
    await withBluetooth(robot, async () => {
        const bot = new TaleBotPro(new EventEmitter());
        const started = Date.now();
        await bot.connectBluetooth();
        assert.ok(Date.now() - started >= 5900, 'waits for the handshake answers');
        assert.equal(bot.firmwareVersion(), '');
        const note = Date.now();
        await bot.playNote({NOTE: 'C', BEATS: 0.5});
        const took = Date.now() - note;
        assert.ok(took >= 240 && took < 1200, String(took));
        await bot.disconnect();
    });
});

test('a device without the Tale-Bot Pro service is refused with a clear message', async () => {
    await withBluetooth(new FakeTaleBot({service: false}), async () => {
        const bot = new TaleBotPro(new EventEmitter());
        await assert.rejects(bot.connectBluetooth(), /no es un Tale-Bot Pro/);
        assert.match(bot.connectionError(), /no es un Tale-Bot Pro/);
        assert.equal(bot.isConnected(), false);
    });
});

test('the red stop sign stops the wheels and cancels the waiting blocks; a lost link is reported', async () => {
    const robot = new FakeTaleBot({doneAfterMs: 400});
    await withBluetooth(robot, async () => {
        const runtime = new EventEmitter();
        const bot = new TaleBotPro(runtime);
        await bot.connectBluetooth();
        const moving = bot.move({DIRECTION: 'forward', STEPS: 5});
        await sleep(60);
        runtime.emit('PROJECT_STOP_ALL');
        await assert.rejects(moving, /cancelada/);
        await sleep(20);
        assert.deepEqual(robot.commands.filter(payload => payload[0] === CMD.move).length, 1);
        assert.deepEqual(robot.commands.at(-1), STOP_COMMAND);
        robot.gatt.disconnect();
        assert.equal(bot.isConnected(), false);
        assert.match(bot.connectionError(), /perdido la conexión/);
        await assert.rejects(bot.turn({SIDE: 'left', ANGLE: 90}), /Conecta Tale-Bot Pro/);
    });
});

test('Tale-Bot Pro is an enabled robot card with its guide and buttons', () => {
    assert.equal(entry.extensionId, 'taleBotPro');
    assert.equal(entry.disabled, false);
    assert.equal(entry.category, 'robots');
    assert.equal(entry.bluetoothRequired, true);
    assert.equal(guideFor('taleBotPro').openOnAdd, false);
    const info = new TaleBotPro(new EventEmitter()).getInfo();
    const opcodes = info.blocks.filter(block => typeof block === 'object').map(block => block.opcode || block.func);
    ['move', 'moveCm', 'turn', 'wheels', 'stop', 'dance', 'action', 'playNote', 'playMelody', 'playSong', 'eyes',
        'eyesOff', 'firmwareVersion', 'lastMessage', 'messages',
        'unifiscratchAction:connectBluetooth', 'unifiscratchAction:showHelp']
        .forEach(opcode => assert.ok(opcodes.includes(opcode), opcode));
    assert.equal(info.menus.notes.items.length, 14);
});

test('diagnostic raw command accepts spaced or packed hex', async () => {
    const {parseHexBytes} = await import('../../src/lib/libraries/extensions/preInstall/talebot-pro.mjs');
    assert.deepEqual(parseHexBytes('17 01 FF 00 00'), [0x17, 1, 0xff, 0, 0]);
    assert.deepEqual(parseHexBytes('1501060002'), [0x15, 1, 6, 0, 2]);
    assert.deepEqual(parseHexBytes('0x15, 0x01'), [0x15, 1]);
    assert.deepEqual(parseHexBytes(''), []);
});

test('Python diagnostic frame starts with 0x70, 0, 0 and the ASCII code', async () => {
    const {encodeFrame} = await import('../../src/lib/libraries/extensions/preInstall/talebot-pro.mjs');
    const frame = encodeFrame([0x70, 0, 0, ...Array.from('dir()', ch => ch.charCodeAt(0))]);
    assert.equal(frame[0], 0xfe);
    assert.equal(frame[1], 10);
    assert.deepEqual(Array.from(frame.slice(2, 5)), [0x70, 0, 0]);
});
