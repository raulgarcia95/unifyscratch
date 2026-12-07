import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    IR_KEYS, KitI2cDevices, NecTracker, dhtFromPulses, kitBlocks, kitMenus, lm35, necFromPulses, percent,
    sonarFromPulses, withKit
} from '../../src/lib/libraries/extensions/preInstall/kit-core.mjs';
import {
    K, buildKitChunks, i2cPayload, microBlocksKitDriver, necHalves, servoMicros
} from '../../src/lib/libraries/extensions/preInstall/microblocks-kit.mjs';
import {buildChunks} from '../../src/lib/libraries/extensions/preInstall/ed1-board.mjs';
import {blockClass as Ed1} from '../../src/lib/libraries/extensions/preInstall/ed1-board.mjs';
import {blockClass as Esp32} from '../../src/lib/libraries/extensions/preInstall/keyestudio-esp32.mjs';
import {sensorKitTexts} from '../../src/lib/libraries/extensions/preInstall/microbit-sensor-kit-texts.mjs';

// ---------- pulse trains like the MicroBlocks capture records them ----------
const necPulses = (cmd, address = 0) => {
    const bits = address | ((~address & 0xff) << 8) | (cmd << 16) | ((~cmd & 0xff) << 24);
    const list = [-30000, -9000, 4500];
    for (let i = 0; i < 32; i++) list.push(-560, ((bits >>> i) & 1) ? 1690 : 560);
    list.push(-560);
    return list;
};

const dhtPulses = bytes => {
    const list = [-20000, 30, -80, 80];
    for (const byte of bytes) {
        for (let i = 7; i >= 0; i--) list.push(-50, ((byte >> i) & 1) ? 70 : 27);
    }
    list.push(-50);
    return list;
};

test('kit conversions and decoders', () => {
    assert.equal(percent(1023), 100);
    assert.equal(percent(0), 0);
    assert.equal(lm35(77, 3300), 24.8);
    assert.equal(lm35(51, 5000), 24.9);
    assert.equal(necFromPulses(necPulses(IR_KEYS.ok)), 0x40);
    assert.equal(necFromPulses(necPulses(IR_KEYS['5']).slice(0, 40)), -1);
    assert.equal(necFromPulses([-30000, -9000, 2250, -560]), -2);
    assert.equal(necFromPulses([]), -1);
    const tracker = new NecTracker();
    assert.deepEqual(tracker.push(-2), {code: -1, count: 0});
    assert.deepEqual(tracker.push(0x16), {code: 0x16, count: 1});
    assert.deepEqual(tracker.push(-2), {code: 0x16, count: 2});
    assert.deepEqual(tracker.push(-1), {code: 0x16, count: 2});
    assert.deepEqual(dhtFromPulses(dhtPulses([45, 0, 23, 0, 68])), {humidity: 45, temperature: 23});
    assert.equal(dhtFromPulses(dhtPulses([45, 0, 23, 0, 99])), null);
    assert.equal(dhtFromPulses([1, 2, 3]), null);
    assert.equal(sonarFromPulses([-120, 580, -3]), 10);
    assert.equal(sonarFromPulses([]), 400);
});

// ---------- I2C devices on a fake bus ----------
class FakeBus {
    constructor () {
        this.maxWrite = 32;
        this.writes = [];
        this.regs = {
            0x68: {0x3b: [0x40, 0x00, 0x00, 0x00, 0xc0, 0x00, 0, 0, 0x00, 0x83, 0, 0, 0xff, 0x7d]},
            0x5a: {0x20: [0x81], 0x00: [0x98], 0x02: [0x01, 0xa4, 0x00, 0x12]},
            0x76: {
                0xd0: [0x58],
                // BMP280 datasheet example calibration (section 8.2)
                0x88: [0x70, 0x6b, 0x43, 0x67, 0x18, 0xfc, 0x7d, 0x8e, 0x43, 0xd6, 0xd0, 0x0b, 0x27, 0x0b,
                    0x8c, 0x00, 0xf9, 0xff, 0x8c, 0x3c, 0xf8, 0xc6, 0x70, 0x17],
                0xf7: [0x65, 0x5a, 0xc0, 0x7e, 0xed, 0x00]
            }
        };
    }
    write (addr, bytes) {
        this.writes.push({addr, bytes});
        assert.ok(bytes.length <= this.maxWrite, 'I2C write longer than the board buffer');
        return Promise.resolve();
    }
    read (addr, reg, length) {
        const device = this.regs[addr];
        if (!device || !device[reg]) return Promise.resolve(new Array(length).fill(255));
        return Promise.resolve(device[reg].slice(0, length));
    }
}

test('kit I2C devices: MPU6050, CCS811, BMP280 and OLED text', async () => {
    const bus = new FakeBus();
    const devices = new KitI2cDevices(bus);
    const imu = await devices.imu();
    assert.equal(imu.ax, 1);
    assert.equal(imu.az, -1);
    assert.equal(imu.gx, 1);
    assert.equal(imu.gz, -1);
    assert.deepEqual(await devices.co2(), {eco2: 420, tvoc: 18});
    const baro = await devices.baroRead();
    assert.ok(Math.abs(baro.pressure - 100653) < 5, `pressure ${baro.pressure}`);
    assert.ok(Math.abs(baro.temperature - 25.08) < 0.01, `temperature ${baro.temperature}`);
    bus.writes = [];
    await devices.oledText(2, 3, 'Hola°');
    const data = bus.writes.filter(w => w.addr === 0x3c && w.bytes[0] === 0x40)
        .flatMap(w => w.bytes.slice(1));
    // the first text also clears the whole screen: 1024 bytes, then 5 characters x 6 columns
    assert.equal(data.length, 1024 + 30);
    assert.deepEqual(data.slice(1024, 1030), [0x7f, 0x08, 0x08, 0x08, 0x7f, 0]); // "H"
    assert.deepEqual(data.slice(1048, 1054), [0x06, 0x09, 0x09, 0x06, 0x00, 0]); // "°"
    await assert.rejects(new KitI2cDevices(new FakeBus()).baroRead.call({
        read: () => Promise.resolve([0]), baro: null, bus: {}
    }));
});

// ---------- MicroBlocks helpers ----------
test('kit helper chunks fit in one message and do not clash with the ED1 ones', () => {
    const kit = buildKitChunks();
    const ed1 = buildChunks();
    const ids = [...Object.values(kit), ...Object.values(ed1)].map(chunk => chunk.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const [name, chunk] of Object.entries(kit)) {
        assert.ok(chunk.bytes.length < 900, `${name} is ${chunk.bytes.length} bytes`);
        assert.ok(chunk.id >= 240 && chunk.id <= 253, name);
    }
    // Argument slots stay away from the ED1 helpers (116-127).
    for (const slot of Object.values(K)) assert.ok(slot >= 100 && slot < 116);
    assert.equal(servoMicros(0), 500);
    assert.equal(servoMicros(90), 1500);
    assert.equal(servoMicros(180), 2500);
    assert.deepEqual(necHalves(0x16), [0xff00, 0xe916]);
    assert.deepEqual(i2cPayload([0, 0]), [0, 0, 0xff, 0xff, 0xff, 0xff]);
});

// A fake transport that answers the helper chunks like the board would.
class FakeTransport {
    constructor (answers = {}) {
        this.answers = answers;
        this.calls = [];
        this.capture = [];
    }
    run (name, globals = {}) {
        this.calls.push({name, globals});
        if (name === 'kitDht' || name === 'kitIrListen') {
            this.capture = (this.answers[name] || []).shift() || [];
            return Promise.resolve(this.capture.length);
        }
        if (name === 'kitSlice') {
            const part = this.capture.slice(globals[K.a] - 1, globals[K.b]);
            assert.ok(part.length <= 32);
            return Promise.resolve(part);
        }
        const answer = this.answers[name];
        return Promise.resolve(typeof answer === 'function' ? answer(globals) : answer);
    }
    wait () {
        return Promise.resolve();
    }
}

test('MicroBlocks kit driver: pins, captures, strip and I2C', async () => {
    const transport = new FakeTransport({
        kitAnalog: 512,
        kitDigital: true,
        kitSonar: [-200, 1160, -5],
        kitDht: [dhtPulses([50, 0, 21, 0, 71])],
        kitIrListen: [necPulses(IR_KEYS.up), [], [-30000, -9000, 2250, -560]],
        kitI2cRead: Uint8Array.from([1, 2, 3])
    });
    const driver = microBlocksKitDriver(transport);
    assert.equal(await driver.analogRead('1'), 512);
    assert.equal(await driver.digitalRead('2'), 1);
    assert.equal(await driver.ultrasonic('1', '2'), 20);
    assert.deepEqual(await driver.dht('1'), {humidity: 50, temperature: 21});
    assert.deepEqual(await driver.irRead('35'), {code: IR_KEYS.up, count: 1});
    assert.deepEqual(await driver.irRead('35'), {code: IR_KEYS.up, count: 1});
    assert.deepEqual(await driver.irRead('35'), {code: IR_KEYS.up, count: 2});
    assert.throws(() => driver.strip('1', 0, 1, 255, 0, 0), /tira|strip/i);
    await driver.strip('1', 30, 0, 255, 0, 0);
    await driver.strip('1', 0, 3, 0, 0, 255);
    const strips = transport.calls.filter(c => c.name === 'kitStrip').map(c => c.globals);
    assert.deepEqual(strips[0], {[K.a]: 1, [K.b]: 30, [K.c]: 'all', [K.d]: 0xff0000});
    assert.deepEqual(strips[1], {[K.a]: 1, [K.b]: 0, [K.c]: 3, [K.d]: 0x0000ff});
    await driver.i2c.write(0x3c, [0x00, 0xaf]);
    const write = transport.calls.find(c => c.name === 'kitI2cWrite').globals;
    assert.deepEqual(write[K.data], [0x00, 0xaf, 0xff, 0xff, 0xff, 0xff]);
    assert.equal(write[K.b], 2);
    assert.deepEqual(await driver.i2c.read(0x68, 0x3b, 3), [1, 2, 3]);
    await driver.tone('25', 440, 100);
    const tone = transport.calls.find(c => c.name === 'kitTone').globals;
    assert.deepEqual(tone, {[K.tonePin]: 25, [K.toneFreq]: 440, [K.toneMs]: 100});
});

test('the driver runs one helper at a time (shared argument slots)', async () => {
    let busy = false;
    const transport = {
        run: async name => {
            assert.equal(busy, false, `${name} started while another helper was running`);
            busy = true;
            await new Promise(resolve => setTimeout(resolve, 2));
            busy = false;
            return name === 'kitDigital' ? false : 7;
        }
    };
    const driver = microBlocksKitDriver(transport);
    await Promise.all([driver.analogRead('1'), driver.digitalRead('2'), driver.pwm('3', 10), driver.analogRead('4')]);
});

// ---------- blocks ----------
const kitTextKeys = info => info.blocks
    .filter(block => block && block.text && block.text.id && block.text.id.includes('.sensorKit.'))
    .map(block => block.text.id.split('.').pop());

const checkInfo = info => {
    for (const block of info.blocks.filter(b => b && b.opcode)) {
        for (const arg of Object.values(block.arguments || {})) {
            if (arg.menu) assert.ok(info.menus[arg.menu], `${block.opcode}: menu ${arg.menu} missing`);
        }
    }
    for (const key of kitTextKeys(info)) assert.ok(sensorKitTexts[key], `text ${key} missing`);
};

test('ED1 and Keyestudio ESP32 show the kit blocks that work on them', () => {
    const ed1 = new Ed1({on () {}});
    const ed1Info = ed1.getInfo();
    checkInfo(ed1Info);
    const ed1Ops = ed1Info.blocks.filter(b => b && b.opcode).map(b => b.opcode);
    for (const op of ['robotMove', 'kitSoil', 'kitDistance', 'kitDht', 'kitCo2', 'kitIrKey', 'kitStripAll', 'kitServo']) {
        assert.ok(ed1Ops.includes(op), op);
    }
    for (const op of ['kitOledText', 'kitImu', 'kitTone', 'kitBuzzer']) assert.ok(!ed1Ops.includes(op), op);
    for (const op of ed1Ops) assert.equal(typeof ed1[op], 'function', op);

    const esp = new Esp32({on () {}});
    const espInfo = esp.getInfo();
    checkInfo(espInfo);
    const espOps = espInfo.blocks.filter(b => b && b.opcode).map(b => b.opcode);
    for (const op of ['digitalWrite', 'pwmTimed', 'pwmWrite', 'kitOledText', 'kitImu', 'kitTone', 'kitBuzzer']) {
        assert.ok(espOps.includes(op), op);
    }
    for (const op of espOps) assert.equal(typeof esp[op], 'function', op);
});

test('kit blocks check pins and read through the driver', async () => {
    class Board {}
    withKit(Board);
    const board = new Board();
    const calls = [];
    board.kitPins = {
        pins: [{text: 'D1', value: '1'}, {text: 'D2', value: '2'}],
        analogPins: [{text: 'A1', value: '1'}],
        pwmPins: [{text: 'D1', value: '1'}]
    };
    board.kitDriver = {
        vref: 5000,
        analogRead: pin => Promise.resolve(pin === '1' ? 51 : 0),
        digitalRead: () => Promise.resolve(0),
        digitalWrite: (pin, on) => calls.push(['w', pin, on]),
        pwm: (pin, value) => calls.push(['p', pin, value])
    };
    board.kitWait = () => Promise.resolve();
    assert.equal(await board.kitLm35({PIN: 'A1'}), 24.9);
    assert.equal(await board.kitCollision({PIN: 'D2'}), true);
    assert.throws(() => board.kitAnalog({PIN: '7'}), /no permitido/);
    await board.kitPumpTimed({PIN: '2', SECONDS: 1});
    await board.kitRgb({R: '1', G: 'D1', B: '1', COLOR: '#ff0000'});
    assert.deepEqual(calls, [['w', '2', true], ['w', '2', false], ['p', '1', 1023], ['p', '1', 0], ['p', '1', 0]]);
    const menus = kitMenus(board.kitPins);
    const blocks = kitBlocks({has: ['analog', 'pwm', 'pwmPins'], defaults: {analog: '1', pwm: '1', rgb: ['1', '1', '1']}});
    for (const block of blocks.filter(b => b.opcode)) {
        for (const arg of Object.values(block.arguments || {})) if (arg.menu) assert.ok(menus[arg.menu], arg.menu);
    }
});
