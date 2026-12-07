/* eslint-disable max-len */
// Sensors and actuators of the XTEC sensor kit on boards other than the
// micro:bit + micro:shield: Arduino UNO, ED1, Keyestudio ESP32 and wappsto:bit.
// Shared here: the block list (same texts as the "Kit de sensores" extension,
// so es/ca/en come for free), unit conversions, decoders for pulse captures
// (NEC infrared, DHT11, HC-SR04) and the I2C devices of the kit (MPU6050,
// CCS811, BMP280/BMP180 and the SSD1306 OLED), written from their datasheets.
// Own code (MIT).
//
// Each board gives a driver (this.kitDriver) with what it can do:
//   vref                           ADC reference in mV (3300 or 5000)
//   analogRead(pin)       -> 0..1023
//   digitalRead(pin)      -> 0 | 1
//   digitalWrite(pin, on)
//   pwm(pin, value)       value 0..1023
//   servo(pin, angle)
//   tone(pin, freq, ms)   resolves when the note ends
//   ultrasonic(trig, echo) -> cm
//   dht(pin)              -> {temperature, humidity}
//   irRead(pin)           -> {code, count} (code -1: nothing yet; count grows with every message)
//   irSend(pin, code)
//   strip(pin, count, index, r, g, b)   count 0 = keep, index 0 = every LED
//   i2c: {maxWrite, write(addr, bytes), read(addr, reg, length) -> bytes}
// Only the blocks whose feature the board lists in `features` are shown.
import {boundedNumber} from './micropython-transport.mjs';
import {colorToRgb} from './unifiscratch-extra-hardware.mjs';
import {sensorKitTexts} from './microbit-sensor-kit-texts.mjs';
import {tr, defaultText} from './runtime-texts.mjs';

export const kitText = key => ({
    id: `unifiscratch.extensions.sensorKit.${key}`,
    default: sensorKitTexts[key][0],
    description: `Unifyscratch hardware extension text: sensorKit.${key}`
});

export const MAX_PUMP_SECONDS = 10;
export const MAX_TONE_SECONDS = 3;
const CACHE_MS = 60;

// NEC command of each key of the 17-key remote in the kit.
export const IR_KEYS = {
    '1': 0x16, '2': 0x19, '3': 0x0d, '4': 0x0c, '5': 0x18, '6': 0x5e, '7': 0x08, '8': 0x1c, '9': 0x5a, '0': 0x52, '*': 0x42, '#': 0x4a, 'up': 0x46, 'down': 0x15, 'left': 0x44, 'right': 0x43, 'ok': 0x40
};
export const IR_NAMES = Object.fromEntries(Object.entries(IR_KEYS).map(([key, code]) => [code, key]));

export const integer = (value, min, max) => Math.round(boundedNumber(value, min, max));
export const round = (value, digits) => Math.round(value * (10 ** digits)) / (10 ** digits);

// ---------- conversions ----------
export const percent = raw => Math.round(boundedNumber(raw, 0, 1023) * 100 / 1023);
// LM35: 10 mV per °C.
export const lm35 = (raw, vref = 3300) => round(raw * vref / 1023 / 10, 1);
// Pressure (Pa) to altitude (m) with the standard atmosphere.
export const altitude = pa => round(44330 * (1 - ((pa / 101325) ** (1 / 5.255))), 1);

const onWords = ['1', 'true', 'on', 'high', 'encender', 'encén'];
export const isOn = value => onWords.includes(String(value).trim()
    .toLowerCase());

// The OLED font is plain ASCII plus the degree sign.
export const oledSafe = text => String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ñÑ]/g, c => (c === 'ñ' ? 'n' : 'N'))
    .replace(/[^\x20-\x7e°]/g, '?')
    .slice(0, 21);

// ---------- pulse captures ----------
// A capture is a list of microseconds between edges: positive for a high
// part of the signal, negative for a low part (as MicroBlocks records them).

// HC-SR04: the echo pin stays high for 58 us per cm (there and back).
export const sonarFromPulses = pulses => {
    const high = (pulses || []).find(us => us > 0);
    if (!high) return 400;
    return Math.min(400, round(high / 58, 1));
};

// NEC: 9 ms low + 4.5 ms high, then 32 bits (560 us low + 560 us high for 0,
// 1690 us high for 1), LSB first: address, ~address, command, ~command.
// A repeat (key held) is 9 ms low + 2.25 ms high. Returns the command, -2
// for a repeat, or -1.
export const necFromPulses = pulses => {
    const list = pulses || [];
    for (let i = 0; i < list.length; i++) {
        const us = list[i];
        if (us > 3500 && us < 5500) {
            let bits = 0;
            let count = 0;
            for (let k = i + 1; k < list.length && count < 32; k++) {
                const high = list[k];
                if (high <= 0) continue;
                if (high < 300 || high > 2000) break;
                if (high > 1100) bits |= 1 << count;
                count++;
            }
            if (count === 32) {
                const cmd = (bits >>> 16) & 0xff;
                const inv = (bits >>> 24) & 0xff;
                if (cmd === (~inv & 0xff)) return cmd;
            }
        } else if (us > 1800 && us < 2700 && i > 0 && list[i - 1] < -7000) {
            return -2;
        }
    }
    return -1;
};

// Counts messages like the micro:bit firmware does: {code, count}.
export class NecTracker {
    constructor () {
        this.code = -1;
        this.count = 0;
    }

    push (result) {
        if (result >= 0) {
            this.code = result;
            this.count++;
        } else if (result === -2 && this.code >= 0) {
            this.count++;
        }
        return {code: this.code, count: this.count};
    }
}

export const dhtFromBytes = bytes => ({
    humidity: bytes[0] + (bytes[1] / 10),
    temperature: (bytes[2] & 0x7f) + (bytes[3] / 10)
});

// DHT11: 40 bits, each a 50 us low part then 26-28 us (0) or 70 us (1) high.
export const dhtFromPulses = pulses => {
    const highs = (pulses || []).filter(us => us > 0);
    if (highs.length < 40) return null;
    const bits = highs.slice(-40);
    const bytes = [0, 0, 0, 0, 0];
    bits.forEach((us, i) => {
        if (us > 45) bytes[i >> 3] |= 0x80 >> (i & 7);
    });
    if (((bytes[0] + bytes[1] + bytes[2] + bytes[3]) & 0xff) !== bytes[4]) return null;
    if (bytes[0] === 0 && bytes[2] === 0) return null;
    return dhtFromBytes(bytes);
};


// ---------- I2C devices of the kit ----------
const int16be = (b, i) => {
    const v = (b[i] << 8) | b[i + 1];
    return v > 32767 ? v - 65536 : v;
};
const uint16le = (b, i) => b[i] | (b[i + 1] << 8);
const int16le = (b, i) => {
    const v = uint16le(b, i);
    return v > 32767 ? v - 65536 : v;
};
const uint16be = (b, i) => (b[i] << 8) | b[i + 1];

export const KIT_FONT = (() => {
    const hex = '000000000000005f00000007000700147f147f14242a7f2a12231308646236495522500004030000001c2241000041221c0014083e081408083e080800503000000808080808006060000020100804023e5149453e00427f400042615149462141454b311814127f1027454545393c4a49493001710905033649494936064949291e003636000000563600000814224100141414141400412214080201510906324979413e7e0909097e7f494949363e414141227f4141221c7f494949417f090909013e4149497a7f0808087f00417f41002040413f017f081422417f404040407f020c027f7f0408107f3e4141413e7f090909063e4151215e7f09192946464949493101017f01013f4040403f1f2040201f3f4038403f631408146303047804036151494543007f41410002040810200041417f0004020102044040404040000102040020545454787f484444383844444420384444487f3854545418087e0901020c5252523e7f0804047800447d40002040443d007f1028440000417f40007c041804787c0804047838444444387c14141408081414187c7c080404084854545420043f4440203c4040207c1c2040201c3c4030403c44281028440c5050503c4464544c44000836410000007f0000004136080008040810080609090600';
    const bytes = [];
    for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16));
    return bytes;
})();

const OLED = 0x3c;
const OLED_INIT = [0xae, 0xd5, 0x80, 0xa8, 0x3f, 0xd3, 0x00, 0x40, 0x8d, 0x14, 0x20, 0x00,
    0xa1, 0xc8, 0xda, 0x12, 0x81, 0xcf, 0xd9, 0xf1, 0xdb, 0x40, 0xa4, 0xa6, 0xaf];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const notAnswering = what => new Error(tr(
    `The sensor does not answer (${what}): check the cable and the pins.`,
    `El sensor no responde (${what}): revisa el cable y los pines.`,
    `El sensor no respon (${what}): revisa el cable i els pins.`));

// The kit's I2C devices over any bus with write(addr, bytes) and
// read(addr, reg, length). State (calibration, detected address) is kept
// until reset(), which the board calls on every new connection.
export class KitI2cDevices {
    constructor (bus) {
        this.bus = bus;
        this.reset();
    }

    reset () {
        this.imuReady = false;
        this.co2Addr = 0;
        this.co2Last = null;
        this.baro = null;
        this.oledReady = false;
    }

    async reg (addr, reg, value) {
        await this.bus.write(addr, [reg, value]);
    }

    read (addr, reg, length) {
        return this.bus.read(addr, reg, length);
    }

    // MPU6050 at 0x68: accelerations in g, rotations in °/s.
    async imu () {
        if (!this.imuReady) {
            await this.reg(0x68, 0x6b, 0x00); // wake up
            await this.reg(0x68, 0x1b, 0x00); // ±250 °/s
            await this.reg(0x68, 0x1c, 0x00); // ±2 g
            this.imuReady = true;
        }
        const b = await this.read(0x68, 0x3b, 14);
        const v = i => int16be(b, i);
        if (b.length < 14 || b.every(x => x === 255) || (v(0) === 0 && v(2) === 0 && v(4) === 0 && v(8) === 0)) {
            this.imuReady = false;
            throw notAnswering('MPU6050');
        }
        return {
            ax: round(v(0) / 16384, 2),
            ay: round(v(2) / 16384, 2),
            az: round(v(4) / 16384, 2),
            gx: Math.round(v(8) / 131),
            gy: Math.round(v(10) / 131),
            gz: Math.round(v(12) / 131)
        };
    }

    // CCS811 at 0x5A or 0x5B: eCO2 (ppm) and TVOC (ppb), one measure per second.
    async co2 () {
        if (!this.co2Addr) {
            for (const addr of [0x5a, 0x5b]) {
                const [hw] = await this.read(addr, 0x20, 1).catch(() => [0]);
                if (hw === 0x81) {
                    await this.bus.write(addr, [0xf4]); // APP_START
                    await sleep(20);
                    await this.reg(addr, 0x01, 0x10);
                    this.co2Addr = addr;
                    break;
                }
            }
            if (!this.co2Addr) throw notAnswering('CCS811');
        }
        const [status] = await this.read(this.co2Addr, 0x00, 1);
        if (status & 0x01) {
            this.co2Addr = 0;
        } else if (status & 0x08) {
            const b = await this.read(this.co2Addr, 0x02, 4);
            this.co2Last = {eco2: uint16be(b, 0), tvoc: uint16be(b, 2)};
        }
        if (!this.co2Last) return {eco2: 0, tvoc: 0};
        return this.co2Last;
    }

    // BMP280 (0x76/0x77) or BMP180 (0x77): pressure in Pa, temperature in °C.
    async baroRead () {
        if (!this.baro) {
            for (const addr of [0x76, 0x77]) {
                const [chip] = await this.read(addr, 0xd0, 1).catch(() => [0]);
                if (chip === 0x58 || chip === 0x60) {
                    const b = await this.read(addr, 0x88, 24);
                    const cal = [uint16le(b, 0)];
                    for (let i = 1; i < 12; i++) cal.push(i === 3 ? uint16le(b, i * 2) : int16le(b, i * 2));
                    await this.reg(addr, 0xf5, 0xa0);
                    await this.reg(addr, 0xf4, 0x27);
                    await sleep(10);
                    this.baro = {addr, kind: 280, cal};
                    break;
                }
                if (chip === 0x55) {
                    const b = await this.read(addr, 0xaa, 22);
                    const cal = [];
                    for (let i = 0; i < 11; i++) {
                        cal.push(i >= 3 && i <= 5 ? uint16be(b, i * 2) : int16be(b, i * 2));
                    }
                    this.baro = {addr, kind: 180, cal};
                    break;
                }
            }
            if (!this.baro) throw notAnswering(tr('barometer', 'barómetro', 'baròmetre'));
        }
        return this.baro.kind === 280 ? this.bmp280() : this.bmp180();
    }

    async bmp280 () {
        const {addr, cal} = this.baro;
        const b = await this.read(addr, 0xf7, 6);
        const adcP = (b[0] << 12) | (b[1] << 4) | (b[2] >> 4);
        const adcT = (b[3] << 12) | (b[4] << 4) | (b[5] >> 4);
        let v1 = ((adcT / 16384) - (cal[0] / 1024)) * cal[1];
        const d = (adcT / 131072) - (cal[0] / 8192);
        const tFine = v1 + (d * d * cal[2]);
        const temperature = tFine / 5120;
        v1 = (tFine / 2) - 64000;
        let v2 = (v1 * v1 * cal[8] / 32768) + (v1 * cal[7] * 2);
        v2 = (v2 / 4) + (cal[6] * 65536);
        v1 = ((cal[5] * v1 * v1 / 524288) + (cal[4] * v1)) / 524288;
        v1 = (1 + (v1 / 32768)) * cal[3];
        if (v1 === 0) throw notAnswering('BMP280');
        let p = (1048576 - adcP - (v2 / 4096)) * 6250 / v1;
        p += ((cal[11] * p * p / 2147483648) + (p * cal[10] / 32768) + cal[9]) / 16;
        return {pressure: p, temperature};
    }

    async bmp180 () {
        const {addr, cal} = this.baro;
        await this.reg(addr, 0xf4, 0x2e);
        await sleep(6);
        let b = await this.read(addr, 0xf6, 2);
        const ut = (b[0] << 8) | b[1];
        await this.reg(addr, 0xf4, 0x34);
        await sleep(6);
        b = await this.read(addr, 0xf6, 3);
        const up = ((b[0] << 16) | (b[1] << 8) | b[2]) >> 8;
        // cal: AC1 AC2 AC3 AC4 AC5 AC6 B1 B2 MB MC MD
        let x1 = (ut - cal[5]) * cal[4] / 32768;
        let x2 = cal[9] * 2048 / (x1 + cal[10]);
        const b5 = x1 + x2;
        const b6 = b5 - 4000;
        x1 = cal[7] * (b6 * b6 / 4096) / 2048;
        x2 = cal[1] * b6 / 2048;
        const b3 = ((cal[0] * 4) + x1 + x2 + 2) / 4;
        x1 = cal[2] * b6 / 8192;
        x2 = cal[6] * (b6 * b6 / 4096) / 65536;
        const b4 = cal[3] * (((x1 + x2 + 2) / 4) + 32768) / 32768;
        let p = (up - b3) * 50000 * 2 / b4;
        x1 = (p / 256) * (p / 256) * 3038 / 65536;
        x2 = -7357 * p / 65536;
        p += (x1 + x2 + 3791) / 16;
        return {pressure: p, temperature: (b5 + 8) / 160};
    }

    // ---------- SSD1306 128x64 OLED at 0x3C, text in 8 rows of 21 characters ----------
    async oledCommands (commands) {
        const max = Math.max(2, (this.bus.maxWrite || 32) - 1);
        for (let i = 0; i < commands.length; i += max) {
            await this.bus.write(OLED, [0x00, ...commands.slice(i, i + max)]);
        }
    }

    async oledData (bytes) {
        const max = Math.max(6, (this.bus.maxWrite || 32) - 1);
        for (let i = 0; i < bytes.length; i += max) {
            await this.bus.write(OLED, [0x40, ...bytes.slice(i, i + max)]);
        }
    }

    async oledClear () {
        await this.oledCommands(OLED_INIT);
        await this.oledCommands([0x21, 0, 127, 0x22, 0, 7]);
        await this.oledData(new Array(1024).fill(0));
        this.oledReady = true;
    }

    async oledText (row, col, text, fill = false) {
        if (!this.oledReady) await this.oledClear();
        const r = integer(row, 0, 7);
        const c = integer(col, 0, 20);
        const safe = oledSafe(text);
        const count = fill ? 21 - c : Math.min(safe.length, 21 - c);
        if (count <= 0) return;
        await this.oledCommands([0x21, c * 6, 127, 0x22, r, 7]);
        const bytes = [];
        for (let i = 0; i < count; i++) {
            let code = i < safe.length ? safe.charCodeAt(i) : 32;
            if (code === 0xb0) code = 127; // degree sign
            code = code >= 32 && code <= 127 ? code - 32 : 31; // unknown -> "?"
            for (let k = 0; k < 5; k++) bytes.push(KIT_FONT[(code * 5) + k]);
            bytes.push(0);
        }
        await this.oledData(bytes);
    }
}

// ---------- blocks ----------
// `has` lists the features of the board: analog, digital, outputs, pwm,
// servo, buzzer, tone, sonar, dht, imu, air (CO2 + barometer), oled, ir,
// irSend, strip; pwmPins / irPins when those blocks have their own pin menu.
// `defaults` gives the default pin of each kind: digital, analog, pwm, ir, trig, echo.
export const kitBlocks = ({has, defaults}) => {
    const can = feature => has.includes(feature);
    const d = defaults;
    const pin = value => ({type: 'string', menu: 'kitPins', defaultValue: value});
    const analog = value => ({type: 'string', menu: 'kitAnalogPins', defaultValue: value});
    const pwm = value => ({type: 'string', menu: can('pwmPins') ? 'kitPwmPins' : 'kitPins', defaultValue: value});
    const irPin = value => ({type: 'string', menu: can('irPins') ? 'kitIrPins' : 'kitPins', defaultValue: value});
    const state = {type: 'string', menu: 'kitOnOff', defaultValue: '1'};
    // Scratch has no section titles inside a category: a gap per group.
    const blocks = [];
    const add = (feature, list) => {
        if (!can(feature)) return;
        if (blocks.length && blocks[blocks.length - 1] !== '---') blocks.push('---');
        blocks.push(...list);
    };
    add('analog', [
        {opcode: 'kitSoil', blockType: 'reporter', text: kitText('soil'), arguments: {PIN: analog(d.analog)}},
        {opcode: 'kitLight', blockType: 'reporter', text: kitText('light'), arguments: {PIN: analog(d.analog)}},
        {opcode: 'kitLm35', blockType: 'reporter', text: kitText('lm35'), arguments: {PIN: analog(d.analog)}},
        {opcode: 'kitSound', blockType: 'reporter', text: kitText('sound'), arguments: {PIN: analog(d.analog)}},
        {opcode: 'kitAnalogValue', blockType: 'reporter', text: kitText('analogValue'), arguments: {PIN: analog(d.analog)}}
    ]);
    add('digital', [
        {opcode: 'kitCollision', blockType: 'Boolean', text: kitText('collision'), arguments: {PIN: pin(d.digital)}},
        {opcode: 'kitLine', blockType: 'Boolean', text: kitText('line'), arguments: {PIN: pin(d.digital)}},
        {opcode: 'kitPir', blockType: 'Boolean', text: kitText('pir'), arguments: {PIN: pin(d.digital)}},
        {opcode: 'kitButton', blockType: 'Boolean', text: kitText('button'), arguments: {PIN: pin(d.digital)}},
        {opcode: 'kitDigitalValue', blockType: 'reporter', text: kitText('digitalValue'), arguments: {PIN: pin(d.digital)}}
    ]);
    add('sonar', [
        {opcode: 'kitDistance', blockType: 'reporter', text: kitText('distance'), arguments: {TRIG: pin(d.trig), ECHO: pin(d.echo)}}
    ]);
    add('dht', [{
        opcode: 'kitDht',
        blockType: 'reporter',
        text: kitText('dht'),
        arguments: {PIN: pin(d.digital), VALUE: {type: 'string', menu: 'kitDhtValues', defaultValue: 'temperature'}}
    }]);
    add('imu', [
        {opcode: 'kitImu', blockType: 'reporter', text: kitText('imu'), arguments: {AXIS: {type: 'string', menu: 'kitAxes', defaultValue: 'ax'}}}
    ]);
    add('air', [
        {opcode: 'kitCo2', blockType: 'reporter', text: kitText('co2'), arguments: {VALUE: {type: 'string', menu: 'kitAirValues', defaultValue: 'eco2'}}},
        {opcode: 'kitBaro', blockType: 'reporter', text: kitText('baro'), arguments: {VALUE: {type: 'string', menu: 'kitBaroValues', defaultValue: 'pressure'}}}
    ]);
    add('ir', [
        {opcode: 'kitIrKey', blockType: 'reporter', text: kitText('irKey'), arguments: {PIN: irPin(d.ir)}},
        {
            opcode: 'kitIrPressed',
            blockType: 'Boolean',
            text: kitText('irPressed'),
            arguments: {KEY: {type: 'string', menu: 'kitIrKeys', defaultValue: '1'}, PIN: irPin(d.ir)}
        }
    ]);
    add('irSend', [
        {opcode: 'kitIrSend', blockType: 'command', text: kitText('irSend'), arguments: {PIN: pwm(d.pwm), CODE: {type: 'number', defaultValue: 22}}}
    ]);
    add('outputs', [
        {opcode: 'kitLed', blockType: 'command', text: kitText('led'), arguments: {PIN: pin(d.digital), STATE: state}}
    ]);
    add('pwm', [
        {opcode: 'kitLedBrightness', blockType: 'command', text: kitText('ledBrightness'), arguments: {PIN: pwm(d.pwm), VALUE: {type: 'number', defaultValue: 50}}},
        {
            opcode: 'kitRgb',
            blockType: 'command',
            text: kitText('rgb'),
            arguments: {R: pwm(d.rgb[0]), G: pwm(d.rgb[1]), B: pwm(d.rgb[2]), COLOR: {type: 'color', defaultValue: '#ff8800'}}
        }
    ]);
    add('buzzer', [
        {opcode: 'kitBuzzer', blockType: 'command', text: kitText('buzzer'), arguments: {PIN: pin(d.digital), STATE: state}}
    ]);
    add('tone', [{
        opcode: 'kitTone',
        blockType: 'command',
        text: kitText('toneOnPin'),
        arguments: {PIN: pwm(d.pwm), FREQ: {type: 'number', defaultValue: 392}, SECONDS: {type: 'number', defaultValue: 0.5}}
    }]);
    add('outputs', [
        {opcode: 'kitRelay', blockType: 'command', text: kitText('relay'), arguments: {PIN: pin(d.digital), STATE: state}},
        {opcode: 'kitPump', blockType: 'command', text: kitText('pump'), arguments: {PIN: pin(d.digital), STATE: state}},
        {opcode: 'kitPumpTimed', blockType: 'command', text: kitText('pumpTimed'), arguments: {PIN: pin(d.digital), SECONDS: {type: 'number', defaultValue: 2}}}
    ]);
    add('servo', [
        {opcode: 'kitServo', blockType: 'command', text: kitText('servoPin'), arguments: {PIN: pwm(d.pwm), ANGLE: {type: 'number', defaultValue: 90}}}
    ]);
    add('strip', [
        {
            opcode: 'kitStripAll',
            blockType: 'command',
            text: kitText('stripAll'),
            arguments: {PIN: pin(d.digital), COUNT: {type: 'number', defaultValue: d.stripCount || 30}, COLOR: {type: 'color', defaultValue: '#ff0000'}}
        },
        {
            opcode: 'kitStripPixel',
            blockType: 'command',
            text: kitText('stripPixel'),
            arguments: {PIN: pin(d.digital), INDEX: {type: 'number', defaultValue: 1}, COLOR: {type: 'color', defaultValue: '#0000ff'}}
        },
        {opcode: 'kitStripOff', blockType: 'command', text: kitText('stripOff'), arguments: {PIN: pin(d.digital)}}
    ]);
    add('oled', [
        {opcode: 'kitOledClear', blockType: 'command', text: kitText('oledClear')},
        {
            opcode: 'kitOledText',
            blockType: 'command',
            text: kitText('oledText'),
            arguments: {
                TEXT: {type: 'string', defaultValue: defaultText('hello', 'Hello!')},
                ROW: {type: 'number', defaultValue: 0},
                COL: {type: 'number', defaultValue: 0}
            }
        },
        {
            opcode: 'kitOledNumber',
            blockType: 'command',
            text: kitText('oledNumber'),
            arguments: {NUMBER: {type: 'number', defaultValue: 0}, ROW: {type: 'number', defaultValue: 1}}
        }
    ]);
    return blocks;
};

// pins/analogPins/pwmPins/irPins: [{text, value}] lists of the board.
export const kitMenus = ({pins, analogPins, pwmPins, irPins}) => ({
    kitPins: {acceptReporters: true, items: pins},
    kitAnalogPins: {acceptReporters: true, items: analogPins},
    ...(pwmPins ? {kitPwmPins: {acceptReporters: true, items: pwmPins}} : {}),
    ...(irPins ? {kitIrPins: {acceptReporters: true, items: irPins}} : {}),
    kitOnOff: {acceptReporters: true, items: [{text: kitText('on'), value: '1'}, {text: kitText('off'), value: '0'}]},
    kitDhtValues: {
        acceptReporters: false,
        items: [{text: kitText('temperature'), value: 'temperature'}, {text: kitText('humidity'), value: 'humidity'}]
    },
    kitAxes: {
        acceptReporters: false,
        items: ['accelX', 'accelY', 'accelZ', 'gyroX', 'gyroY', 'gyroZ'].map((key, i) => ({
            text: kitText(key), value: ['ax', 'ay', 'az', 'gx', 'gy', 'gz'][i]
        }))
    },
    kitAirValues: {acceptReporters: false, items: [{text: kitText('eco2'), value: 'eco2'}, {text: kitText('tvoc'), value: 'tvoc'}]},
    kitBaroValues: {
        acceptReporters: false,
        items: [
            {text: kitText('pressure'), value: 'pressure'},
            {text: kitText('temperature'), value: 'temperature'},
            {text: kitText('altitude'), value: 'altitude'}
        ]
    },
    kitIrKeys: {
        acceptReporters: true,
        items: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '*', '#', 'up', 'down', 'left', 'right', 'ok'].map(key => ({
            text: {up: '▲', down: '▼', left: '◀', right: '▶', ok: 'OK'}[key] || key,
            value: key
        }))
    }
});

// Checks a pin against a menu list; accepts the value or the label ("A0", "D3", "P1", "IO4").
export const checkedPin = (value, items) => {
    const text = String(value).trim();
    const found = items.find(item => String(item.value) === text) ||
        items.find(item => String(item.text).toLowerCase() === text.toLowerCase());
    if (!found) {
        const list = items.map(item => item.text).join(', ');
        throw new Error(tr(`Pin not allowed: ${value}. Use ${list}.`, `Pin no permitido: ${value}. Usa ${list}.`, `Pin no permès: ${value}. Fes servir ${list}.`));
    }
    return found.value;
};

const unsupported = () => new Error(tr(
    'This board cannot do that.', 'Esta placa no puede hacer eso.', 'Aquesta placa no pot fer això.'));

// Methods of every kit block. The class gives this.kitDriver, this.kitPins
// ({pins, analogPins, pwmPins, irPins}) and, optionally, this.kitWait(seconds).
export const kitMethods = {
    kitPin (value, kind = 'pins') {
        return checkedPin(value, this.kitPins[kind] || this.kitPins.pins);
    },

    kitCached (key, read) {
        if (!this.kitCache) this.kitCache = new Map();
        const cached = this.kitCache.get(key);
        if (cached && Date.now() - cached.time < CACHE_MS) return cached.value;
        const value = Promise.resolve().then(read);
        this.kitCache.set(key, {time: Date.now(), value});
        value.catch(() => this.kitCache.delete(key));
        return value;
    },

    kitWaitSeconds (seconds) {
        if (this.kitWait) return this.kitWait(seconds);
        return sleep(seconds * 1000);
    },

    kitAnalog (args) {
        const pin = this.kitPin(args.PIN, 'analogPins');
        return this.kitCached(`a${pin}`, () => this.kitDriver.analogRead(pin));
    },

    kitDigital (args) {
        const pin = this.kitPin(args.PIN);
        return this.kitCached(`d${pin}`, () => this.kitDriver.digitalRead(pin));
    },

    async kitSoil (args) {
        return percent(await this.kitAnalog(args));
    },

    async kitLight (args) {
        return percent(await this.kitAnalog(args));
    },

    async kitLm35 (args) {
        return lm35(await this.kitAnalog(args), this.kitDriver.vref || 3300);
    },

    async kitSound (args) {
        return percent(await this.kitAnalog(args));
    },

    kitAnalogValue (args) {
        return this.kitAnalog(args);
    },

    // The collision module closes to ground when pressed.
    async kitCollision (args) {
        return (await this.kitDigital(args)) === 0;
    },

    // Line sensors give 1 over a black line (no light comes back).
    async kitLine (args) {
        return (await this.kitDigital(args)) === 1;
    },

    async kitPir (args) {
        return (await this.kitDigital(args)) === 1;
    },

    async kitButton (args) {
        return (await this.kitDigital(args)) === 1;
    },

    kitDigitalValue (args) {
        return this.kitDigital(args);
    },

    kitDistance (args) {
        const trig = this.kitPin(args.TRIG);
        const echo = this.kitPin(args.ECHO);
        if (!this.kitDriver.ultrasonic) throw unsupported();
        return this.kitCached(`u${trig}:${echo}`, () => this.kitDriver.ultrasonic(trig, echo));
    },

    async kitDht (args) {
        const pin = this.kitPin(args.PIN);
        if (!this.kitDriver.dht) throw unsupported();
        // The DHT11 gives a new value at most once per second.
        if (!this.kitDhtLast) this.kitDhtLast = {};
        const last = this.kitDhtLast[pin];
        let value;
        if (last && Date.now() - last.time < 1500) {
            value = await last.value;
        } else {
            const reading = this.kitDriver.dht(pin);
            this.kitDhtLast[pin] = {time: Date.now(), value: reading};
            try {
                value = await reading;
            } catch (error) {
                delete this.kitDhtLast[pin];
                throw error;
            }
        }
        return args.VALUE === 'humidity' ? value.humidity : value.temperature;
    },

    kitI2c () {
        if (!this.kitDriver.i2c) throw unsupported();
        if (!this.kitDevices || this.kitDevices.bus !== this.kitDriver.i2c) this.kitDevices = new KitI2cDevices(this.kitDriver.i2c);
        return this.kitDevices;
    },

    async kitImu (args) {
        const values = await this.kitCached('imu', () => this.kitI2c().imu());
        return Object.prototype.hasOwnProperty.call(values, args.AXIS) ? values[args.AXIS] : 0;
    },

    async kitCo2 (args) {
        const values = await this.kitCached('co2', () => this.kitI2c().co2());
        return args.VALUE === 'tvoc' ? values.tvoc : values.eco2;
    },

    async kitBaro (args) {
        const {pressure, temperature} = await this.kitCached('baro', () => this.kitI2c().baroRead());
        if (args.VALUE === 'temperature') return round(temperature, 1);
        if (args.VALUE === 'altitude') return altitude(pressure);
        return round(pressure / 100, 1);
    },

    kitIrRead (args) {
        const pin = this.kitPin(args.PIN, this.kitPins.irPins ? 'irPins' : 'pins');
        if (!this.kitDriver.irRead) throw unsupported();
        return this.kitCached(`ir${pin}`, () => this.kitDriver.irRead(pin));
    },

    async kitIrKey (args) {
        const {code} = await this.kitIrRead(args);
        if (code < 0) return '';
        return IR_NAMES[code] || String(code);
    },

    // True once for every new press (or repeat while held) of that key.
    async kitIrPressed (args) {
        const key = String(args.KEY).trim()
            .toLowerCase();
        const wanted = key in IR_KEYS ? IR_KEYS[key] : Number(key);
        const {code, count} = await this.kitIrRead(args);
        if (!this.kitIrSeen) this.kitIrSeen = {};
        const seen = `${args.PIN}:${key}`;
        if (code !== wanted || this.kitIrSeen[seen] === count) return false;
        const first = !(seen in this.kitIrSeen);
        this.kitIrSeen[seen] = count;
        // The first look only learns the counter: an old press does not count.
        return !first;
    },

    kitIrSend (args) {
        if (!this.kitDriver.irSend) throw unsupported();
        return this.kitDriver.irSend(this.kitPin(args.PIN, this.kitPins.pwmPins ? 'pwmPins' : 'pins'), integer(args.CODE, 0, 255));
    },

    kitOnOff (args) {
        const pin = this.kitPin(args.PIN);
        if (this.kitCache) this.kitCache.delete(`d${pin}`);
        return this.kitDriver.digitalWrite(pin, isOn(args.STATE));
    },

    kitLed (args) {
        return this.kitOnOff(args);
    },

    kitBuzzer (args) {
        return this.kitOnOff(args);
    },

    kitRelay (args) {
        return this.kitOnOff(args);
    },

    kitPump (args) {
        return this.kitOnOff(args);
    },

    async kitPumpTimed (args) {
        const pin = this.kitPin(args.PIN);
        const seconds = boundedNumber(args.SECONDS, 0, MAX_PUMP_SECONDS);
        await this.kitDriver.digitalWrite(pin, true);
        try {
            await this.kitWaitSeconds(seconds);
        } finally {
            await this.kitDriver.digitalWrite(pin, false);
        }
    },

    kitPwmPin (value) {
        return this.kitPin(value, this.kitPins.pwmPins ? 'pwmPins' : 'pins');
    },

    kitLedBrightness (args) {
        return this.kitDriver.pwm(this.kitPwmPin(args.PIN), Math.round(integer(args.VALUE, 0, 100) * 1023 / 100));
    },

    async kitRgb (args) {
        const pins = [args.R, args.G, args.B].map(p => this.kitPwmPin(p));
        const {r, g, b} = colorToRgb(args.COLOR);
        const levels = [r, g, b];
        for (let i = 0; i < 3; i++) {
            await this.kitDriver.pwm(pins[i], Math.round(levels[i] * 1023 / 255));
        }
    },

    kitTone (args) {
        if (!this.kitDriver.tone) throw unsupported();
        const freq = integer(args.FREQ, 20, 10000);
        const ms = Math.round(boundedNumber(args.SECONDS, 0, MAX_TONE_SECONDS) * 1000);
        return this.kitDriver.tone(this.kitPwmPin(args.PIN), freq, ms);
    },

    kitServo (args) {
        if (!this.kitDriver.servo) throw unsupported();
        return this.kitDriver.servo(this.kitPwmPin(args.PIN), integer(args.ANGLE, 0, 180));
    },

    kitStrip (args, count, index, color) {
        if (!this.kitDriver.strip) throw unsupported();
        const {r, g, b} = colorToRgb(color);
        return this.kitDriver.strip(this.kitPin(args.PIN), count, index, r, g, b);
    },

    kitStripAll (args) {
        return this.kitStrip(args, integer(args.COUNT, 1, 64), 0, args.COLOR);
    },

    kitStripPixel (args) {
        return this.kitStrip(args, 0, integer(args.INDEX, 1, 64), args.COLOR);
    },

    kitStripOff (args) {
        return this.kitStrip(args, 0, 0, '#000000');
    },

    kitOledClear () {
        return this.kitI2c().oledClear();
    },

    kitOledText (args) {
        return this.kitI2c().oledText(args.ROW, args.COL, String(args.TEXT));
    },

    kitOledNumber (args) {
        const value = Number(args.NUMBER);
        const text = Number.isFinite(value) ? String(round(value, 2)) : '0';
        // Blank the rest of the row, so a shorter number erases the old one.
        return this.kitI2c().oledText(args.ROW, 0, text, true);
    },

    // Call on every new connection: the board starts from scratch.
    kitResetState () {
        this.kitCache = new Map();
        this.kitDhtLast = {};
        this.kitIrSeen = {};
        if (this.kitDevices) this.kitDevices.reset();
    }
};

export const withKit = BlockClass => {
    Object.entries(kitMethods).forEach(([name, method]) => {
        if (!Object.prototype.hasOwnProperty.call(BlockClass.prototype, name)) BlockClass.prototype[name] = method;
    });
    return BlockClass;
};
