/* eslint-disable max-len */
// Arduino UNO by USB with Unifyscratch's own program for the board
// (firmware/arduino-uno, text orders at 115200 baud). The program is loaded
// from the editor with one button (stk500.mjs), with no Arduino IDE. Blocks:
// the usual pin blocks plus the sensor kit (kit-core.mjs), including the I2C
// devices on A4 (SDA) / A5 (SCL).
import {MicrobitUartTransport} from './microbit-uart-transport.mjs';
import {bindSafetyEvents, boundedNumber} from './micropython-transport.mjs';
import {msg} from './unifiscratch-extra-hardware.mjs';
import {deviceIconURL} from './device-icons.mjs';
import {actionButton} from './action-buttons.mjs';
import {openSetupGuide} from '../setup-guides.mjs';
import {tr} from './runtime-texts.mjs';
import {blockIconURL} from './block-icons.mjs';
import {checkedPin, kitBlocks, kitMenus, withKit} from './kit-core.mjs';
import {lineKitDriver} from './line-kit-driver.mjs';
import {flashUno, parseIntelHex} from './stk500.mjs';

const id = 'arduinoUno';
const name = 'Kit de sensors + Arduino UNO';
export const UNO_HEX_PATH = 'static/extensions/arduino-uno/unifyscratch-uno.hex';
const t = key => msg(`${id}.${key}`, {
    showHelp: 'how to connect Arduino UNO (help)',
    upload: 'load the Unifyscratch program into the board',
    connect: 'connect Arduino UNO by USB',
    disconnect: 'disconnect Arduino UNO',
    connected: 'Arduino UNO connected?',
    digitalWrite: 'pin [PIN] digital [VALUE]',
    pwmWrite: 'pin [PIN] PWM [VALUE] (0-255)',
    digitalRead: 'digital pin [PIN] [MODE]',
    analogRead: 'analog pin [PIN] (0-1023)',
    servoOff: 'servo [PIN] off',
    modeInput: 'input',
    modePullup: 'input pull-up'
}[key]);

// 0 and 1 are the USB serial; A0-A5 are 14-19.
const digital = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(n => ({text: `D${n}`, value: String(n)}));
const analog = [0, 1, 2, 3, 4, 5].map(n => ({text: `A${n}`, value: String(14 + n)}));
export const UNO_KIT_PINS = {
    pins: digital.concat(analog),
    analogPins: analog,
    pwmPins: [3, 5, 6, 9, 10, 11].map(n => ({text: `D${n}`, value: String(n)}))
};
const UNO_KIT = {
    has: ['analog', 'digital', 'outputs', 'pwm', 'pwmPins', 'servo', 'buzzer', 'tone', 'sonar', 'dht', 'imu', 'air', 'oled', 'ir', 'irSend', 'strip'],
    defaults: {digital: '2', analog: '14', pwm: '5', ir: '2', trig: '7', echo: '8', rgb: ['9', '10', '11'], stripCount: 30}
};

const loadHex = async () => {
    const response = await fetch(UNO_HEX_PATH);
    if (!response.ok) throw new Error(`${UNO_HEX_PATH}: ${response.status}`);
    return parseIntelHex(await response.text());
};

class ArduinoUno {
    constructor (runtime) {
        this.runtime = runtime;
        this.transport = new MicrobitUartTransport(name, {
            expect: 'UN',
            usbFilters: [], // UNO, clones with CH340 or FTDI: any serial port
            helloTries: 3, // the board restarts when the port opens
            timeout: 1200,
            notConnected: () => tr('Connect the Arduino UNO (USB) before using the blocks.', 'Conecta la Arduino UNO (USB) antes de usar los bloques.', 'Connecta l’Arduino UNO (USB) abans de fer servir els blocs.'),
            noReply: () => tr('The board does not answer: press «load the Unifyscratch program into the board» once.', 'La placa no responde: pulsa una vez «cargar el programa de Unifyscratch en la placa».', 'La placa no respon: prem una vegada «carrega el programa d’Unifyscratch a la placa».'),
            cableLost: () => tr('The Arduino USB cable has been disconnected.', 'El cable USB de la Arduino se ha desconectado.', 'El cable USB de l’Arduino s’ha desconnectat.')
        });
        if (runtime) bindSafetyEvents(runtime, this.transport);
        this.kitPins = UNO_KIT_PINS;
        this.kitDriver = lineKitDriver(this.transport, {vref: 5000, i2c: true});
        this.kitWait = seconds => this.transport.wait(seconds);
    }

    getInfo () {
        return {
            id,
            name,
            color1: '#00878f',
            color2: '#e47128',
            color3: '#005c5f',
            blockIconURI: blockIconURL('arduinoUno'),
            menuIconURI: blockIconURL('arduinoUno'),
            blocks: [
                ...actionButton('showHelp', t('showHelp')),
                ...actionButton('upload', t('upload')),
                ...actionButton('connect', t('connect')),
                {opcode: 'disconnect', blockType: 'command', text: t('disconnect')},
                {opcode: 'isConnected', blockType: 'Boolean', text: t('connected')},
                {opcode: 'connectionError', blockType: 'reporter', text: msg('connectionError', 'last connection error')},
                '---',
                {
                    opcode: 'digitalWrite',
                    blockType: 'command',
                    text: t('digitalWrite'),
                    arguments: {
                        PIN: {type: 'string', menu: 'kitPins', defaultValue: '13'},
                        VALUE: {type: 'string', menu: 'kitOnOff', defaultValue: '1'}
                    }
                },
                {
                    opcode: 'pwmWrite',
                    blockType: 'command',
                    text: t('pwmWrite'),
                    arguments: {
                        PIN: {type: 'string', menu: 'kitPwmPins', defaultValue: '5'},
                        VALUE: {type: 'number', defaultValue: 128}
                    }
                },
                {
                    opcode: 'digitalRead',
                    blockType: 'Boolean',
                    text: t('digitalRead'),
                    arguments: {
                        PIN: {type: 'string', menu: 'kitPins', defaultValue: '2'},
                        MODE: {type: 'string', menu: 'inputModes', defaultValue: 'input'}
                    }
                },
                {
                    opcode: 'analogRead',
                    blockType: 'reporter',
                    text: t('analogRead'),
                    arguments: {PIN: {type: 'string', menu: 'kitAnalogPins', defaultValue: '14'}}
                },
                {
                    opcode: 'servoOff',
                    blockType: 'command',
                    text: t('servoOff'),
                    arguments: {PIN: {type: 'string', menu: 'kitPwmPins', defaultValue: '9'}}
                },
                '---',
                ...kitBlocks(UNO_KIT)
            ],
            menus: {
                ...kitMenus(UNO_KIT_PINS),
                inputModes: {
                    acceptReporters: false,
                    items: [
                        {text: t('modeInput'), value: 'input'},
                        {text: t('modePullup'), value: 'pullup'}
                    ]
                }
            }
        };
    }

    showHelp () {
        openSetupGuide(id);
    }

    connect () {
        return this.transport.connectUsb();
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

    // Loads the board program, then connects to it.
    async upload () {
        if (typeof navigator === 'undefined' || !navigator.serial) {
            throw new Error(tr('Web Serial is not available. Use Chrome or Edge on HTTPS or localhost.', 'Web Serial no está disponible. Usa Chrome o Edge en HTTPS o localhost.', 'Web Serial no està disponible. Fes servir Chrome o Edge en HTTPS o localhost.'));
        }
        if (this.transport.isConnected()) await this.transport.disconnect();
        const port = await navigator.serial.requestPort({});
        const image = await loadHex();
        this.uploading = true;
        try {
            await flashUno(port, image);
        } finally {
            this.uploading = false;
        }
        await new Promise(resolve => setTimeout(resolve, 300));
        await this.transport.connectUsb(port);
        if (typeof window !== 'undefined' && window.alert) {
            // eslint-disable-next-line no-alert
            setTimeout(() => window.alert(tr('Program loaded. The Arduino UNO is connected.', 'Programa cargado. La Arduino UNO está conectada.', 'Programa carregat. L’Arduino UNO està connectada.')), 0);
        }
    }

    pin (value, kind = 'pins') {
        return checkedPin(value, UNO_KIT_PINS[kind]);
    }

    digitalWrite (args) {
        const pin = this.pin(args.PIN);
        if (this.kitCache) this.kitCache.delete(`d${pin}`);
        return this.kitDriver.digitalWrite(pin, String(args.VALUE).trim() === '1');
    }

    pwmWrite (args) {
        const value = Math.round(boundedNumber(args.VALUE, 0, 255));
        return this.kitDriver.pwm(this.pin(args.PIN, 'pwmPins'), Math.round(value * 1023 / 255));
    }

    async digitalRead (args) {
        const pin = this.pin(args.PIN);
        return (await this.kitDriver.digitalRead(pin, args.MODE === 'pullup')) === 1;
    }

    analogRead (args) {
        return this.kitDriver.analogRead(this.pin(args.PIN, 'analogPins'));
    }

    servoOff (args) {
        return this.kitDriver.servoOff(this.pin(args.PIN, 'pwmPins'));
    }
}
withKit(ArduinoUno);
ArduinoUno.EXTENSION_ID = id;

const iconURL = deviceIconURL('arduinoUno');

export const blockClass = ArduinoUno;
export const entry = {
    name,
    extensionId: id,
    collaborator: 'Unifyscratch',
    iconURL,
    insetIconURL: iconURL,
    description: msg('arduinoUno.description', 'Control Arduino UNO by USB and experiment with sensors and actuators (it uses its own program).'),
    tags: ['device', 'hardware'],
    featured: true,
    disabled: false,
    category: 'boards',
    helpLink: 'https://docs.arduino.cc/hardware/uno-rev3/'
};
