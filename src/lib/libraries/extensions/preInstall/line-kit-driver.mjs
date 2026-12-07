// Sensor kit driver for micro:bit firmwares that take kit orders as text
// lines: "<prefix> id OP args" -> "<prefix> id values" (Wappsto:bit uses "Q",
// see firmware/wappsto-bit/kit.ts and firmware/arduino-uno). Gives the interface kit-core.mjs expects.
import {tr} from './runtime-texts.mjs';

export const lineKitDriver = (transport, {prefix = 'Q', vref = 3300, i2c = false} = {}) => {
    let nextId = 1;
    const strips = new Map();
    const ask = async (op, what) => {
        const tag = nextId;
        nextId = (nextId % 9999) + 1;
        const line = await transport.request(`${prefix} ${tag} ${op}`, text => text.startsWith(`${prefix} ${tag} `));
        const values = line.trim().split(/\s+/)
            .slice(2);
        if (values[0] === 'E') {
            throw new Error(tr(`The sensor does not answer (${what}): check the cable and the pin.`,
                `El sensor no responde (${what}): revisa el cable y el pin.`,
                `El sensor no respon (${what}): revisa el cable i el pin.`));
        }
        return values.map(Number);
    };
    return {
        vref,
        async analogRead (pin) {
            return (await ask(`AR ${pin}`, 'analog'))[0] || 0;
        },
        async digitalRead (pin, pullup = false) {
            return (await ask(`${pullup ? 'DP' : 'DR'} ${pin}`, 'digital'))[0] === 1 ? 1 : 0;
        },
        async digitalWrite (pin, on) {
            await ask(`DW ${pin} ${on ? 1 : 0}`, 'pin');
        },
        async pwm (pin, value) {
            await ask(`PW ${pin} ${Math.round(value)}`, 'PWM');
        },
        async servo (pin, angle) {
            await ask(`SV ${pin} ${Math.round(angle)}`, 'servo');
        },
        async servoOff (pin) {
            await ask(`SX ${pin}`, 'servo');
        },
        async tone (pin, freq, ms) {
            const epoch = transport.epoch;
            await ask(`TN ${pin} ${Math.round(freq)} ${Math.round(ms)}`, 'buzzer');
            if (transport.wait) await transport.wait(ms / 1000, epoch);
        },
        async ultrasonic (trig, echo) {
            return (await ask(`US ${trig} ${echo}`, 'HC-SR04'))[0] || 0;
        },
        async dht (pin) {
            const [temp, humidity] = await ask(`DH ${pin}`, 'DHT11');
            return {temperature: temp / 100, humidity};
        },
        async irRead (pin) {
            const [code, count] = await ask(`IR ${pin}`, 'IR');
            return {code, count};
        },
        async irSend (pin, code) {
            await ask(`IS ${pin} ${code & 0xff}`, 'IR');
        },
        async strip (pin, count, index, r, g, b) {
            const known = strips.get(pin) || 0;
            const size = count > 0 ? count : known;
            if (!size) {
                throw new Error(tr('Say first how many LEDs the strip has (block «LED strip … with … LEDs»).',
                    'Indica primero cuántos LED tiene la tira (bloque «tira de LED … con … LED»).',
                    'Indica primer quants LED té la tira (bloc «tira de LED … amb … LED»).'));
            }
            strips.set(pin, size);
            if (index > size) return;
            await ask(`LS ${pin} ${count > 0 ? size : 0} ${index > 0 ? index : 0} ${r} ${g} ${b}`, 'LED');
        },
        i2c: i2c ? {
            maxWrite: 32,
            async write (addr, bytes) {
                await ask(`I2W ${addr} ${Array.from(bytes).join(' ')}`, 'I2C');
            },
            read (addr, reg, length) {
                return ask(`I2R ${addr} ${reg} ${length}`, 'I2C');
            }
        } : null,
        reset () {
            strips.clear();
        }
    };
};
