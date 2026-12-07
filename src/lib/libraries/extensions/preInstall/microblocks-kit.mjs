/* eslint-disable max-len */
// The sensor kit on a board running MicroBlocks (ED1, Keyestudio ESP32):
// small helper programs ("chunks") stored on the board, written with the
// bytecode assembler of microblocks-transport.mjs, plus the driver that
// kit-core.mjs expects. Pulse captures (ultrasonic, DHT11, infrared) use the
// board's [sensors:captureStart]/[sensors:captureEnd] primitives and are
// decoded here; I2C devices are driven from kit-core.mjs over
// [sensors:i2cWrite]/[sensors:i2cRead]. Primitive names and arguments follow
// the MicroBlocks VM (MPL-2.0); the code is our own (MIT).
import {ChunkBuilder, CHUNK_COMMAND, CHUNK_REPORTER} from './microblocks-transport.mjs';
import {NecTracker, dhtFromPulses, necFromPulses, sonarFromPulses} from './kit-core.mjs';
import {tr} from './runtime-texts.mjs';

// Argument slots: global variables set right before each run, apart from
// the ED1 helpers' slots (116-127), so a moving ED1 motor is not disturbed.
// High numbers, so they do not collide with a MicroBlocks project's variables.
// `strip` and `capture` keep the LED strip colours and the last capture.
export const K = Object.freeze({data: 100, tonePin: 101, toneFreq: 102, toneMs: 103, a: 104, b: 105, c: 106, d: 107, strip: 108, capture: 109});

// Lists come back from the board 32 items at a time.
const SLICE = 32;
export const KIT_CHUNK_BASE = 240;

const dwrite = (b, pin, on) => {
    pin(b);
    b.bool(on).op('digitalWrite', 2);
};

export const buildKitChunks = () => {
    const chunks = {};
    const add = (name, id, type, build) => {
        const b = new ChunkBuilder(1);
        build(b);
        chunks[name] = {id, type, bytes: b.bytes()};
    };

    add('kitAnalog', 240, CHUNK_REPORTER, b => b.global(K.a).op('analogRead', 1)
        .ret());
    add('kitDigital', 241, CHUNK_REPORTER, b => b.global(K.a).op('digitalRead', 1)
        .ret());
    add('kitWrite', 242, CHUNK_COMMAND, b => b.global(K.a).global(K.b)
        .op('digitalWrite', 2));
    add('kitPwm', 243, CHUNK_COMMAND, b => b.global(K.a).global(K.b)
        .op('analogWrite', 2));
    // a pin, b pulse in microseconds
    add('kitServo', 244, CHUNK_COMMAND, b => b.global(K.a).global(K.b)
        .prim('io', 'setServo', 2, true));
    // Own slots, so a long note does not hold the other blocks back.
    add('kitTone', 245, CHUNK_COMMAND, b => {
        b.global(K.tonePin).global(K.toneFreq)
            .prim('io', 'playTone', 2, true);
        b.global(K.toneMs).op('waitMillis', 1);
        b.global(K.tonePin).int(0)
            .prim('io', 'playTone', 2, true);
    });
    // a trigger, b echo: 10 us pulse on the trigger, then capture the echo.
    add('kitSonar', 246, CHUNK_REPORTER, b => {
        dwrite(b, c => c.global(K.a), false);
        b.int(2).op('waitMicros', 1);
        dwrite(b, c => c.global(K.a), true);
        b.int(10).op('waitMicros', 1);
        dwrite(b, c => c.global(K.a), false);
        b.global(K.b).prim('sensors', 'captureStart', 1, true);
        b.int(30).op('waitMillis', 1);
        b.prim('sensors', 'captureEnd', 0, false).ret();
    });
    // a pin: 20 ms low wakes the DHT11, then capture its answer and keep it.
    add('kitDht', 247, CHUNK_REPORTER, b => {
        dwrite(b, c => c.global(K.a), false);
        b.int(20).op('waitMillis', 1);
        b.global(K.a).prim('sensors', 'captureStart', 1, true);
        b.int(10).op('waitMillis', 1);
        b.prim('sensors', 'captureEnd', 0, false).setGlobal(K.capture);
        b.global(K.capture).op('size', 1)
            .ret();
    });
    // a pin, c milliseconds: listen to an IR receiver and keep the capture.
    add('kitIrListen', 248, CHUNK_REPORTER, b => {
        b.global(K.a).prim('sensors', 'captureStart', 1, true);
        b.global(K.c).op('waitMillis', 1);
        b.prim('sensors', 'captureEnd', 0, false).setGlobal(K.capture);
        b.global(K.capture).op('size', 1)
            .ret();
    });
    // a from, b to (1-based): part of the kept capture.
    add('kitSlice', 249, CHUNK_REPORTER, b => b.global(K.capture).global(K.a)
        .global(K.b)
        .prim('data', 'copyFromTo', 3, false)
        .ret());
    // NEC with a 38 kHz carrier. a pin, b low 16 bits, c high 16 bits (LSB first).
    add('kitIrSend', 250, CHUNK_COMMAND, b => {
        const mark = us => {
            b.global(K.a).int(38000)
                .prim('io', 'playTone', 2, true);
            b.int(us).op('waitMicros', 1);
        };
        const space = pushUs => {
            b.global(K.a).int(0)
                .prim('io', 'playTone', 2, true);
            pushUs(b);
            b.op('waitMicros', 1);
        };
        mark(9000);
        space(c => c.int(4500));
        for (const half of [K.b, K.c]) {
            b.global(half).setLocal(0);
            b.int(16).repeat(c => {
                c.global(K.a).int(38000)
                    .prim('io', 'playTone', 2, true);
                c.int(560).op('waitMicros', 1);
                c.global(K.a).int(0)
                    .prim('io', 'playTone', 2, true);
                // 560 us for a 0, 1690 us for a 1
                c.local(0).int(1)
                    .op('bitAnd', 2)
                    .int(1130)
                    .op('multiply', 2)
                    .int(560)
                    .op('add', 2)
                    .op('waitMicros', 1);
                c.local(0).int(1)
                    .op('bitShiftRight', 2)
                    .setLocal(0);
            });
        }
        mark(560);
        b.global(K.a).int(0)
            .prim('io', 'playTone', 2, true);
    });
    // a pin, b count (0 = keep), c index (1-based, or "all"), d colour 0xRRGGBB
    add('kitStrip', 251, CHUNK_COMMAND, b => {
        b.int(0).global(K.b)
            .op('lessThan', 2);
        b.ifTrue(c => c.global(K.b).op('newList', 1)
            .setGlobal(K.strip));
        b.global(K.c).global(K.strip)
            .global(K.d)
            .op('atPut', 3);
        b.global(K.a).bool(false)
            .prim('io', 'neoPixelSetPin', 2, true);
        b.global(K.strip).prim('io', 'neoPixelSend', 1, true);
    });
    // a address, data bytes (+4 filler bytes), b count
    add('kitI2cWrite', 252, CHUNK_COMMAND, b => {
        b.global(K.a);
        b.global(K.data).prim('data', 'asByteArray', 1, false)
            .int(1)
            .global(K.b)
            .prim('data', 'copyFromTo', 3, false);
        b.prim('sensors', 'i2cWrite', 2, true);
    });
    // a address, b register, c count
    add('kitI2cRead', 253, CHUNK_REPORTER, b => {
        b.global(K.a).global(K.b)
            .prim('sensors', 'i2cWrite', 2, true);
        b.global(K.c).prim('data', 'newByteArray', 1, false)
            .setLocal(0);
        b.global(K.a).local(0)
            .prim('sensors', 'i2cRead', 2, true);
        b.local(0).ret();
    });
    return chunks;
};

// Pulse width (us) of a servo angle, 0.5-2.5 ms like the MicroBlocks servo library.
export const servoMicros = angle => Math.round(500 + (Math.max(0, Math.min(180, angle)) * 2000 / 180));

// NEC frame halves: address 0x00, ~address, command, ~command.
export const necHalves = code => {
    const cmd = code & 0xff;
    return [0xff00, ((~cmd & 0xff) << 8) | cmd];
};

const neoColor = (r, g, b) => ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);

// The data string must not end in zero bytes (the board finds its length from them).
export const i2cPayload = bytes => [...bytes, 0xff, 0xff, 0xff, 0xff];

// Driver for kit-core.mjs over a MicroBlocksTransport that holds buildKitChunks().
export const microBlocksKitDriver = (rawTransport, {vref = 3300, irWindowMs = 140} = {}) => {
    const trackers = new Map();
    const strips = new Map();
    // The helpers share their argument slots: one run at a time, so two
    // scripts cannot mix up each other's arguments.
    let chain = Promise.resolve();
    const exclusive = task => {
        const result = chain.then(task);
        chain = result.catch(() => {});
        return result;
    };
    const transport = {run: (...args) => exclusive(() => rawTransport.run(...args))};
    const readCapture = async size => {
        const items = [];
        for (let from = 1; from <= size; from += SLICE) {
            const part = await rawTransport.run('kitSlice', {[K.a]: from, [K.b]: Math.min(size, from + SLICE - 1)});
            items.push(...(Array.isArray(part) ? part : []));
        }
        return items.map(Number);
    };
    const driver = {
        vref,
        async analogRead (pin) {
            return Number(await transport.run('kitAnalog', {[K.a]: Number(pin)})) || 0;
        },
        async digitalRead (pin) {
            const value = await transport.run('kitDigital', {[K.a]: Number(pin)});
            return value === true || Number(value) === 1 ? 1 : 0;
        },
        digitalWrite (pin, on) {
            return transport.run('kitWrite', {[K.a]: Number(pin), [K.b]: Boolean(on)});
        },
        pwm (pin, value) {
            return transport.run('kitPwm', {[K.a]: Number(pin), [K.b]: Math.round(value)});
        },
        servo (pin, angle) {
            return transport.run('kitServo', {[K.a]: Number(pin), [K.b]: servoMicros(angle)});
        },
        tone (pin, freq, ms) {
            return rawTransport.run('kitTone', {[K.tonePin]: Number(pin), [K.toneFreq]: freq, [K.toneMs]: ms}, {timeout: ms + 3000});
        },
        async ultrasonic (trig, echo) {
            const pulses = await transport.run('kitSonar', {[K.a]: Number(trig), [K.b]: Number(echo)});
            return sonarFromPulses((Array.isArray(pulses) ? pulses : []).map(Number));
        },
        async dht (pin) {
            const pulses = await exclusive(async () => {
                const size = Number(await rawTransport.run('kitDht', {[K.a]: Number(pin)})) || 0;
                return readCapture(size);
            });
            const value = dhtFromPulses(pulses);
            if (!value) {
                throw new Error(tr('The DHT11 does not answer: check the cable and the pin.',
                    'El DHT11 no responde: revisa el cable y el pin.',
                    'El DHT11 no respon: revisa el cable i el pin.'));
            }
            return value;
        },
        async irRead (pin) {
            if (!trackers.has(pin)) trackers.set(pin, new NecTracker());
            const tracker = trackers.get(pin);
            const pulses = await exclusive(async () => {
                const size = Number(await rawTransport.run('kitIrListen', {[K.a]: Number(pin), [K.c]: irWindowMs},
                    {timeout: irWindowMs + 3000})) || 0;
                return size >= 3 ? readCapture(size) : [];
            });
            return tracker.push(necFromPulses(pulses));
        },
        irSend (pin, code) {
            const [low, high] = necHalves(code);
            return transport.run('kitIrSend', {[K.a]: Number(pin), [K.b]: low, [K.c]: high});
        },
        strip (pin, count, index, r, g, b) {
            const known = strips.get(pin) || 0;
            const size = count > 0 ? count : known;
            if (!size) {
                throw new Error(tr('Say first how many LEDs the strip has (block «LED strip … with … LEDs»).',
                    'Indica primero cuántos LED tiene la tira (bloque «tira de LED … con … LED»).',
                    'Indica primer quants LED té la tira (bloc «tira de LED … amb … LED»).'));
            }
            const fresh = count > 0 && count !== known;
            strips.set(pin, size);
            if (index > size) return Promise.resolve();
            return transport.run('kitStrip', {
                [K.a]: Number(pin),
                [K.b]: fresh ? size : 0,
                [K.c]: index > 0 ? index : 'all',
                [K.d]: neoColor(r, g, b)
            });
        },
        i2c: {
            maxWrite: 32,
            write (addr, bytes) {
                return transport.run('kitI2cWrite', {[K.a]: addr, [K.data]: i2cPayload(bytes), [K.b]: bytes.length});
            },
            async read (addr, reg, length) {
                const value = await transport.run('kitI2cRead', {[K.a]: addr, [K.b]: reg, [K.c]: length});
                return Array.from(value && typeof value.length === 'number' && typeof value !== 'string' ? value : []);
            }
        },
        reset () {
            trackers.clear();
            strips.clear();
        }
    };
    return driver;
};
