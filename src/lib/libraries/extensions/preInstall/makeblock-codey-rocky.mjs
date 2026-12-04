/* eslint-disable max-len */
import {bindSafetyEvents} from './micropython-transport.mjs';
import {
    MakeblockSerialTransport,
    clamp,
    colorToRgb,
    msg,
    pyArgs
} from './makeblock-serial.mjs';
import {deviceIconURL} from './device-icons.mjs';
import {actionButton} from './action-buttons.mjs';
import {openSetupGuide} from '../setup-guides.mjs';
import {tr, defaultText} from './runtime-texts.mjs';
import {blockIconURL} from './block-icons.mjs';

const EXTENSION_ID = 'makeblockCodeyRocky';
const iconURL = deviceIconURL('codeyRocky');

// In live mode Codey evaluates one Python expression per frame. Unlike CyberPi,
// its live namespace is not guaranteed to have `codey` and `rocky` imported
// (a bare `rocky.forward()` would then fail with NameError and Rocky would not
// move), so every call reaches the modules through __import__, which returns the
// already loaded module when it is there.
const CODEY = "__import__('codey')";
const ROCKY = "__import__('rocky')";
const codey = call => `${CODEY}.${call}`;
const rocky = call => `${ROCKY}.${call}`;
const ROCKY_STOP = rocky('stop()');
const MOVES = {
    forward: 'forward',
    backward: 'backward',
    left: 'turn_left',
    right: 'turn_right'
};
const BUTTONS = {a: 'button_a', b: 'button_b', c: 'button_c'};
// Modules a real Codey Rocky reported over Neuron (used if none answered this time).
const DEFAULT_NEURON_DEVICES = [{id: 1, type: 0x67, subtype: 0x01}, {id: 2, type: 0x63, subtype: 0x10}];

const blockClass = class MakeblockCodeyRocky {
    constructor (runtime) {
        this.runtime = runtime;
        this.transport = new MakeblockSerialTransport('Codey Rocky', {
            // '1' fits in one Bluetooth packet and needs no module, so it tells
            // apart "the robot runs no scripts" from "the codey call fails".
            probe: ['1', codey('light_sensor.get_value()')],
            stop: ROCKY_STOP,
            // Over Bluetooth Codey answers the short live-mode frame but not
            // longer script frames sent in 20-byte pieces, so try whole frames.
            bleWholeFrames: true,
            // Codey ignores F3 script frames (it only echoes the live-mode frame),
            // so also ask, in the Neuron protocol its modules use, which blocks are
            // there; the answers appear in the diagnostics block as "raw f0 … f7".
            discoveryFrames: [[0xF0, 0xFF, 0x10, 0x00, 0x0F, 0xF7]],
            // A real Codey answered with two Neuron modules (01 = 67/01, 02 = 63/10)
            // and no F3 scripts, so the Neuron answer is enough to connect.
            acceptNeuron: true
        });
        this.motion = 0;
        bindSafetyEvents(runtime, this.transport);
    }

    getInfo () {
        return {
            id: EXTENSION_ID,
            name: 'Codey Rocky',
            color1: '#12a3c7',
            color2: '#0b86a4',
            color3: '#086177',
            blockIconURI: blockIconURL('codeyRocky'),
            menuIconURI: blockIconURL('codeyRocky'),
            blocks: [
                ...actionButton('showHelp', msg('codey.showHelp', 'how to connect Codey Rocky (help)')),
                ...actionButton('connectBluetooth', msg('codey.connectBluetooth', 'connect Codey Rocky by Bluetooth')),
                ...actionButton('connect', msg('codey.connect', 'connect Codey Rocky by USB')),
                {
                    opcode: 'disconnect',
                    blockType: 'command',
                    text: msg('codey.disconnect', 'disconnect Codey Rocky')
                },
                {
                    opcode: 'isConnected',
                    blockType: 'Boolean',
                    text: msg('codey.connected', 'Codey Rocky connected?')
                },
                {opcode: 'connectionError',
                    blockType: 'reporter',
                    text: msg('connectionError', 'last connection error')},
                {opcode: 'tryRockyVariant',
                    blockType: 'command',
                    text: msg('codey.tryVariant', 'test Rocky motion, variant [N] (experiment)'),
                    arguments: {N: {type: 'number', defaultValue: 1}}},
                {opcode: 'sweepRockyVariants',
                    blockType: 'command',
                    text: msg('codey.sweepVariants', 'test Rocky motion variants from [FROM] to [TO] (experiment)'),
                    arguments: {FROM: {type: 'number', defaultValue: 1}, TO: {type: 'number', defaultValue: 100}}},
                {opcode: 'lastVariantTried',
                    blockType: 'reporter',
                    text: msg('codey.lastVariant', 'last variant tried')},
                {opcode: 'robotLog',
                    blockType: 'reporter',
                    text: msg('robotLog', 'robot messages (diagnostics)')},
                '---',
                {
                    opcode: 'move',
                    blockType: 'command',
                    text: msg('codey.move', 'move [DIRECTION] power [POWER] for [SECONDS] s'),
                    arguments: {
                        DIRECTION: {type: 'string', menu: 'directions', defaultValue: 'forward'},
                        POWER: {type: 'number', defaultValue: 50},
                        SECONDS: {type: 'number', defaultValue: 1}
                    }
                },
                {
                    opcode: 'drive',
                    blockType: 'command',
                    text: msg('codey.drive', 'left wheel [LEFT] right [RIGHT] for [SECONDS] s'),
                    arguments: {
                        LEFT: {type: 'number', defaultValue: 50},
                        RIGHT: {type: 'number', defaultValue: 50},
                        SECONDS: {type: 'number', defaultValue: 1}
                    }
                },
                {
                    opcode: 'stop',
                    blockType: 'command',
                    text: msg('codey.stop', 'stop Rocky')
                },
                '---',
                {
                    opcode: 'showText',
                    blockType: 'command',
                    text: msg('codey.showText', 'show text [TEXT]'),
                    arguments: {
                        TEXT: {type: 'string', defaultValue: defaultText('hello', 'Hello!')}
                    }
                },
                {
                    opcode: 'clearDisplay',
                    blockType: 'command',
                    text: msg('codey.clearDisplay', 'clear display')
                },
                {
                    opcode: 'setLed',
                    blockType: 'command',
                    text: msg('codey.setLed', 'RGB LED [COLOR]'),
                    arguments: {
                        COLOR: {type: 'color', defaultValue: '#ff0000'}
                    }
                },
                {
                    opcode: 'playNote',
                    blockType: 'command',
                    text: msg('codey.playNote', 'play note [NOTE] for [BEATS] beats'),
                    arguments: {
                        NOTE: {type: 'note', defaultValue: 60},
                        BEATS: {type: 'number', defaultValue: 1}
                    }
                },
                '---',
                {
                    opcode: 'buttonPressed',
                    blockType: 'Boolean',
                    text: msg('codey.buttonPressed', 'button [BUTTON] pressed?'),
                    arguments: {
                        BUTTON: {type: 'string', menu: 'buttons', defaultValue: 'a'}
                    }
                },
                {
                    opcode: 'lightLevel',
                    blockType: 'reporter',
                    text: msg('codey.lightLevel', 'light level')
                },
                {
                    opcode: 'loudness',
                    blockType: 'reporter',
                    text: msg('codey.loudness', 'loudness')
                },
                {
                    opcode: 'dial',
                    blockType: 'reporter',
                    text: msg('codey.dial', 'gear potentiometer')
                }
            ],
            menus: {
                directions: {
                    acceptReporters: true,
                    items: [
                        {text: msg('codey.forward', 'forward'), value: 'forward'},
                        {text: msg('codey.backward', 'backward'), value: 'backward'},
                        {text: msg('codey.left', 'left'), value: 'left'},
                        {text: msg('codey.right', 'right'), value: 'right'}
                    ]
                },
                buttons: {
                    acceptReporters: true,
                    items: [
                        {text: 'A', value: 'a'},
                        {text: 'B', value: 'b'},
                        {text: 'C', value: 'c'}
                    ]
                }
            }
        };
    }

    showHelp () {
        openSetupGuide(EXTENSION_ID);
    }

    connectBluetooth () {
        return this.transport.connect('bluetooth');
    }

    connect () {
        return this.transport.connect('usb');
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

    // Rocky's Neuron motor command is not documented. Each variant sends one
    // candidate "both wheels at 40" command to one module for a second, then
    // the same command at 0; the user reports which variant moved the robot.
    // Candidate Neuron motor commands, numbered from 1. For each module that
    // answered: command ids 1..16 with two 'byte' speeds, one 'byte' speed and
    // two 'short' speeds; then each module id addressed as a Neuron DC motor
    // driver (type 62, subtypes 02 and 01).
    rockyVariants () {
        const t = this.transport;
        const devices = t.neuronDevices.length ? t.neuronDevices : DEFAULT_NEURON_DEVICES;
        const twoBytes = value => [...t.neuronByte(value), ...t.neuronByte(value)];
        const oneByte = value => t.neuronByte(value);
        const twoShorts = value => [...t.neuronShort(value), ...t.neuronShort(value)];
        const variants = [];
        for (const device of devices) {
            for (let command = 1; command <= 16; command++) {
                variants.push({device, command, encode: twoBytes, label: 'byte×2'});
                variants.push({device, command, encode: oneByte, label: 'byte'});
                variants.push({device, command, encode: twoShorts, label: 'short×2'});
            }
        }
        for (const device of devices) {
            variants.push({device: {id: device.id, type: 0x62, subtype: 0x02}, command: 1, encode: twoBytes, label: 'byte×2'});
            variants.push({device: {id: device.id, type: 0x62, subtype: 0x01}, command: 1, encode: oneByte, label: 'byte'});
        }
        return variants;
    }

    variantAt (number) {
        const variants = this.rockyVariants();
        const n = Math.round(Number(number));
        const variant = variants[n - 1];
        if (!variant) {
            throw new Error(tr(`Variants go from 1 to ${variants.length}.`, `Las variantes van de 1 a ${variants.length}.`, `Les variants van d’1 a ${variants.length}.`));
        }
        return {n, ...variant};
    }

    // Sends one candidate "both wheels at 40" for a second, then the same at 0.
    async runVariant ({n, device, command, encode, label}) {
        const hex = byte => byte.toString(16);
        this.lastVariant = n;
        this.transport.note(`${tr('variant', 'variante', 'variant')} ${n}: ${device.id}/${hex(device.type)}/${hex(device.subtype)} cmd ${command} ${label}`);
        await this.transport.sendNeuron(device.id, device.type, device.subtype, [command, ...encode(40)]);
        try {
            await this.transport.wait(1000);
        } finally {
            if (this.transport.isConnected()) {
                await this.transport.sendNeuron(device.id, device.type, device.subtype, [command, ...encode(0)]).catch(() => {});
            }
        }
    }

    tryRockyVariant (args) {
        return this.runVariant(this.variantAt(args.N));
    }

    // Tries the variants in turn; the red stop button ends the sweep, and
    // "last variant tried" tells which one was running when Rocky moved.
    async sweepRockyVariants (args) {
        const total = this.rockyVariants().length;
        const from = Math.max(1, Math.round(Number(args.FROM) || 1));
        const to = Math.min(total, Math.round(Number(args.TO) || total));
        for (let n = from; n <= to; n++) {
            await this.runVariant(this.variantAt(n));
            await this.transport.wait(500);
        }
    }

    lastVariantTried () {
        return this.lastVariant || 0;
    }

    robotLog () {
        return this.transport.diagnostics();
    }

    runPython () {
        throw new Error(tr('Running free Python code is disabled for this device.', 'La ejecución libre de Python está desactivada para este dispositivo.', 'L’execució lliure de Python està desactivada per a aquest dispositiu.'));
    }

    // Starts Rocky, waits on the computer, then stops unless a newer motion took over.
    async timedMotion (script, seconds) {
        const duration = clamp(seconds, 0, 5);
        const token = ++this.motion;
        if (duration === 0) return this.transport.run(ROCKY_STOP);
        await this.transport.run(script);
        try {
            await this.transport.wait(duration * 1000);
        } finally {
            if (token === this.motion && this.transport.isConnected()) {
                await this.transport.run(ROCKY_STOP).catch(() => {});
            }
        }
    }

    move (args) {
        const method = Object.prototype.hasOwnProperty.call(MOVES, args.DIRECTION) && MOVES[args.DIRECTION];
        if (!method) throw new Error(tr('Invalid direction.', 'Dirección no válida.', 'Direcció no vàlida.'));
        const power = clamp(args.POWER, -100, 100);
        return this.timedMotion(rocky(`${method}(${pyArgs(power)})`), args.SECONDS);
    }

    drive (args) {
        const left = clamp(args.LEFT, -100, 100);
        const right = clamp(args.RIGHT, -100, 100);
        return this.timedMotion(rocky(`drive(${pyArgs(left, right)})`), args.SECONDS);
    }

    stop () {
        this.motion++;
        return this.transport.emergencyStop();
    }

    showText (args) {
        return this.transport.run(codey(`display.show(${pyArgs(String(args.TEXT))})`));
    }

    clearDisplay () {
        return this.transport.run(codey('display.clear()'));
    }

    setLed (args) {
        const {r, g, b} = colorToRgb(args.COLOR);
        return this.transport.run(codey(`led.show(${pyArgs(r, g, b)})`));
    }

    playNote (args) {
        const note = clamp(args.NOTE, 48, 72);
        const beats = clamp(args.BEATS, 0, 16);
        // The robot answers when the note ends; allow for its length.
        return this.transport.run(codey(`speaker.play_note(${pyArgs(note, beats)})`), {timeout: 3000 + (beats * 1500)});
    }

    async buttonPressed (args) {
        const button = BUTTONS[String(args.BUTTON).toLowerCase()];
        if (!button) throw new Error(tr('Invalid button.', 'Botón no válido.', 'Botó no vàlid.'));
        return (await this.transport.run(codey(`${button}.is_pressed()`))) === true;
    }

    lightLevel () {
        return this.transport.run(codey('light_sensor.get_value()'));
    }

    loudness () {
        return this.transport.run(codey('sound_sensor.get_loudness()'));
    }

    dial () {
        return this.transport.run(codey('potentiometer.get_value()'));
    }
};

blockClass.EXTENSION_ID = EXTENSION_ID;

const entry = {
    name: 'Codey Rocky',
    extensionId: EXTENSION_ID,
    collaborator: 'Makeblock / Unifyscratch',
    iconURL,
    insetIconURL: iconURL,
    description: msg('codey.description', 'USB or Bluetooth control of Codey Rocky in live mode.'),
    tags: ['device', 'hardware'],
    featured: true,
    disabled: false,
    category: 'robots',
    helpLink: 'https://makeblock-micropython-api.readthedocs.io/en/latest/codey%26rocky/'
};

export {entry, blockClass};
