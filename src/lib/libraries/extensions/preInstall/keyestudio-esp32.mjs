/* eslint-disable max-len */
// Keyestudio ESP32 PLUS (KS5016, ESP32-WROOM-32) over USB with the
// MicroBlocks firmware, the same way as the ED1: the firmware is loaded once
// from the browser (microblocks.fun, «update firmware», board «ESP32») and
// then Unifyscratch stores its small helper programs on connect
// (microblocks-kit.mjs). Blocks: the two pin blocks it had, plus the sensor
// kit (kit-core.mjs). Replaces the old MicroPython profile; the extension id
// and the old opcodes are kept so saved projects still load.
import {MicroBlocksTransport} from './microblocks-transport.mjs';
import {bindSafetyEvents, boundedNumber} from './micropython-transport.mjs';
import {msg} from './unifiscratch-extra-hardware.mjs';
import {deviceIconURL} from './device-icons.mjs';
import {actionButton} from './action-buttons.mjs';
import {openSetupGuide} from '../setup-guides.mjs';
import {tr} from './runtime-texts.mjs';
import {blockIconURL} from './block-icons.mjs';
import {checkedPin, kitBlocks, kitMenus, withKit} from './kit-core.mjs';
import {buildKitChunks, microBlocksKitDriver} from './microblocks-kit.mjs';

const id = 'keyestudioEsp32';
const name = 'Keyestudio ESP32';
const t = key => msg(`${id}.${key}`, {
    showHelp: 'how to connect the ESP32 (help)',
    connect: 'connect ESP32 by USB',
    disconnect: 'disconnect ESP32',
    connected: 'ESP32 connected?',
    pinDigital: 'pin [PIN] digital [VALUE] for [SECONDS] s (max 5)',
    pinPwm: 'pin [PIN] PWM [VALUE] (0-1023) for [SECONDS] s (max 5)'
}[key]);
const MAX_SECONDS = 5;

// GPIOs the MicroBlocks firmware lets us use (it reserves the flash and UART
// pins); 21/22 are the I2C bus; 34-39 are inputs only; ADC1 for analog.
const io = list => list.map(n => ({text: `IO${n}`, value: String(n)}));
const OUTPUTS = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 23, 25, 26, 27, 32, 33];
export const ESP32_KIT_PINS = {
    pins: io([...OUTPUTS, 34, 35, 36, 39]),
    analogPins: io([32, 33, 34, 35, 36, 39]),
    pwmPins: io(OUTPUTS)
};
const ESP32_KIT = {
    has: ['analog', 'digital', 'outputs', 'pwm', 'pwmPins', 'servo', 'buzzer', 'tone', 'sonar', 'dht', 'imu', 'air', 'oled', 'ir', 'irSend', 'strip'],
    defaults: {digital: '4', analog: '34', pwm: '25', ir: '4', trig: '12', echo: '13', rgb: ['25', '26', '27'], stripCount: 30}
};

class KeyestudioEsp32 {
    constructor (runtime) {
        this.transport = new MicroBlocksTransport(name, {
            // The generic ESP32 firmware calls itself «ESP32».
            boardMatch: /^ESP32$/i,
            boardHint: () => tr('an ESP32 with the MicroBlocks firmware (board «ESP32»)', 'una ESP32 con el firmware de MicroBlocks (placa «ESP32»)', 'una ESP32 amb el firmware de MicroBlocks (placa «ESP32»)'),
            chunks: buildKitChunks(),
            onReady: () => {
                this.kitResetState();
                this.kitDriver.reset();
            }
        });
        this.kitPins = ESP32_KIT_PINS;
        this.kitDriver = microBlocksKitDriver(this.transport);
        this.kitWait = seconds => this.transport.wait(seconds * 1000);
        bindSafetyEvents(runtime, this.transport);
    }

    getInfo () {
        return {
            id,
            name,
            color1: '#2563eb',
            color2: '#f97316',
            color3: '#1e3a8a',
            blockIconURI: blockIconURL('keyestudioEsp32'),
            menuIconURI: blockIconURL('keyestudioEsp32'),
            blocks: [
                ...actionButton('showHelp', t('showHelp')),
                ...actionButton('connect', t('connect')),
                {opcode: 'disconnect', blockType: 'command', text: t('disconnect')},
                {opcode: 'isConnected', blockType: 'Boolean', text: t('connected')},
                {opcode: 'connectionError', blockType: 'reporter', text: msg('connectionError', 'last connection error')},
                '---',
                {
                    opcode: 'digitalWrite',
                    blockType: 'command',
                    text: t('pinDigital'),
                    arguments: {
                        PIN: {type: 'string', menu: 'kitPwmPins', defaultValue: '2'},
                        VALUE: {type: 'string', menu: 'kitOnOff', defaultValue: '1'},
                        SECONDS: {type: 'number', defaultValue: 1}
                    }
                },
                {
                    opcode: 'pwmTimed',
                    blockType: 'command',
                    text: t('pinPwm'),
                    arguments: {
                        PIN: {type: 'string', menu: 'kitPwmPins', defaultValue: '2'},
                        VALUE: {type: 'number', defaultValue: 512},
                        SECONDS: {type: 'number', defaultValue: 1}
                    }
                },
                // The MicroPython version had a frequency: old projects still load.
                {
                    opcode: 'pwmWrite',
                    blockType: 'command',
                    text: msg('pinPwmWriteTimed', 'pin [PIN] PWM [VALUE] frequency [FREQ] for [SECONDS] s (max 5)'),
                    hideFromPalette: true,
                    arguments: {
                        PIN: {type: 'number', defaultValue: 2},
                        VALUE: {type: 'number', defaultValue: 512},
                        FREQ: {type: 'number', defaultValue: 1000},
                        SECONDS: {type: 'number', defaultValue: 1}
                    }
                },
                '---',
                ...kitBlocks(ESP32_KIT)
            ],
            menus: kitMenus(ESP32_KIT_PINS)
        };
    }

    showHelp () {
        openSetupGuide(id);
    }

    connect () {
        return this.transport.connect();
    }

    disconnect () {
        return this.transport.disconnect();
    }

    isConnected () {
        return this.transport.isConnected();
    }

    connectionError () {
        return this.transport.lastError;
    }

    async timed (pin, on, off, seconds) {
        const wait = boundedNumber(typeof seconds === 'undefined' ? 1 : seconds, 0, MAX_SECONDS);
        await on();
        try {
            await this.transport.wait(wait * 1000);
        } finally {
            if (this.transport.isConnected()) await off();
        }
    }

    digitalWrite (args) {
        const pin = checkedPin(args.PIN, ESP32_KIT_PINS.pwmPins);
        const value = String(args.VALUE).trim() === '1';
        return this.timed(pin, () => this.kitDriver.digitalWrite(pin, value),
            () => this.kitDriver.digitalWrite(pin, false), args.SECONDS);
    }

    pwmTimed (args) {
        const pin = checkedPin(args.PIN, ESP32_KIT_PINS.pwmPins);
        const value = Math.round(boundedNumber(args.VALUE, 0, 1023));
        return this.timed(pin, () => this.kitDriver.pwm(pin, value),
            () => this.kitDriver.pwm(pin, 0), args.SECONDS);
    }

    pwmWrite (args) {
        return this.pwmTimed(args);
    }
}
withKit(KeyestudioEsp32);
KeyestudioEsp32.EXTENSION_ID = id;

const iconURL = deviceIconURL('keyestudioEsp32');

export const blockClass = KeyestudioEsp32;
export const entry = {
    name,
    extensionId: id,
    collaborator: 'Keyestudio / Unifyscratch',
    iconURL,
    insetIconURL: iconURL,
    description: msg('keyestudioEsp32.description', 'Keyestudio ESP32 PLUS by USB with MicroBlocks, with the sensor kit.'),
    tags: ['device', 'hardware'],
    featured: true,
    disabled: false,
    category: 'boards',
    helpLink: 'https://docs.keyestudio.com/projects/KS5016/en/latest/docs/'
};
