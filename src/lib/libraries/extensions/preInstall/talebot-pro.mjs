/* eslint-disable max-len */
// MatataStudio (Matatalab) Tale-Bot Pro, live control by Web Bluetooth.
//
// Written for Unifyscratch. MatataStudio does not publish the protocol. What we
// use are interoperability facts read from Matatalab's public web editor
// (create.matatalab.com), which drives its sister robot MatataBot live over
// Bluetooth (only these facts, no code taken from it):
//  - Nordic UART service 6e400001-…; commands are written to 6e400002-…
//    (without response) and the robot answers on 6e400003-….
//  - Frame: 0xFE, LEN, payload, CRC high, CRC low. LEN = payload length + 2.
//    CRC-16/CCITT-FALSE (poly 0x1021, start 0xFFFF) over LEN and the payload.
//    In the payload and CRC, 0xFE is sent as FD DE and 0xFD as FD DD.
//  - On connection: 7E 02 02 00 00 ("new protocol"), then 01 01 (version).
//  - Commands (first payload byte): 10 move, 11 wheels, 12 dance, 13 action,
//    15 tone, 16 melody/song, 17 eye LEDs. The robot answers 88 when a command
//    has finished, so the blocks wait for it.
// Tale-Bot Pro is listed with MatataBot in MatataCode, so the same protocol is
// used. Every message is kept in a diagnostics reporter: the robot's own
// messages (for example the cards and map squares it reads) show up there.
import {bindSafetyEvents, boundedNumber} from './micropython-transport.mjs';
import {msg, colorToRgb} from './unifiscratch-extra-hardware.mjs';
import {deviceIconURL} from './device-icons.mjs';
import {openSetupGuide} from '../setup-guides.mjs';
import {actionButton} from './action-buttons.mjs';
import {taleBotProTexts} from './talebot-pro-texts.mjs';
import {tr} from './runtime-texts.mjs';
import {blockIconURL} from './block-icons.mjs';

const id = 'taleBotPro';
const name = 'Tale-Bot Pro';
const t = key => msg(`taleBotPro.${key}`, taleBotProTexts[key][0]);
const colors = {color1: '#f59e0b', color2: '#d97706', color3: '#b45309'};

export const UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
export const UART_WRITE = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
export const UART_NOTIFY = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
export const NAME_PREFIXES = ['Tale', 'TBP', 'Matata'];

export const CMD = {
    version: 0x01,
    move: 0x10,
    wheels: 0x11,
    dance: 0x12,
    action: 0x13,
    tone: 0x15,
    melody: 0x16,
    eyes: 0x17,
    python: 0x70,
    newProtocol: 0x7e,
    deviceType: 0x87,
    done: 0x88
};
export const MOVE = {forward: 1, backward: 2, left: 3, right: 4};
export const STEP_MM = 100;
export const NOTES = {C: 262, D: 294, E: 330, F: 349, G: 392, A: 440, B: 494};
const BEAT_MS = 500;
const MAX_WHEEL = 250;
const HISTORY = 12;

// Usual durations (ms), used when the robot does not say it has finished.
const STEP_MS = 1500;
const TURN_MS_PER_90 = 1000;
const DANCE_MS = 6000;
const ACTION_MS = 3000;
const MELODY_MS = 5000;
const SHORT_MS = 150;
// Extra time a command may take before we stop waiting for its answer.
const DONE_MARGIN_MS = 4000;
const HANDSHAKE_MS = 3000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(' ');

/**
 * CRC-16/CCITT-FALSE.
 * @param {Iterable.<number>} bytes - data.
 * @param {number} crc - starting value (0xFFFF for a new frame).
 * @returns {number} the 16-bit CRC.
 */
export const crc16 = (bytes, crc = 0xffff) => {
    for (const byte of bytes) {
        crc ^= byte << 8;
        for (let bit = 0; bit < 8; bit++) {
            crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
    }
    return crc;
};

const ESCAPE = 0xfd;
const START = 0xfe;

/**
 * One frame for the robot.
 * @param {Array.<number>} payload - command byte and its data.
 * @returns {Uint8Array} 0xFE, length, escaped payload and CRC.
 */
export const encodeFrame = payload => {
    const length = payload.length + 2;
    const crc = crc16([length, ...payload]);
    const out = [START, length];
    for (const byte of [...payload, crc >> 8, crc & 0xff]) {
        if (byte === START) out.push(ESCAPE, 0xde);
        else if (byte === ESCAPE) out.push(ESCAPE, 0xdd);
        else out.push(byte);
    }
    return Uint8Array.from(out);
};

// Collects the robot's notifications (a frame may arrive in pieces) and gives
// back the payload of every frame with a correct CRC.
export class FrameReader {
    constructor () {
        this.reset();
    }

    reset () {
        this.length = -1;
        this.body = null;
        this.escaped = false;
    }

    push (bytes) {
        const payloads = [];
        for (const byte of bytes) {
            if (byte === START) {
                this.length = -1;
                this.body = [];
                this.escaped = false;
                continue;
            }
            if (!this.body) continue;
            if (this.length < 0) {
                this.length = byte;
                if (this.length < 3) this.reset();
                continue;
            }
            let value = byte;
            if (this.escaped) {
                this.escaped = false;
                value = byte === 0xde ? START : (byte === 0xdd ? ESCAPE : -1);
                if (value < 0) {
                    this.reset();
                    continue;
                }
            } else if (byte === ESCAPE) {
                this.escaped = true;
                continue;
            }
            this.body.push(value);
            if (this.body.length === this.length) {
                const payload = this.body.slice(0, -2);
                const crc = (this.body[this.body.length - 2] << 8) | this.body[this.body.length - 1];
                if (crc16([this.length, ...payload]) === crc) payloads.push(payload);
                this.reset();
            }
        }
        return payloads;
    }
}

const RAW_ANSWER_MS = 1500;
const BLE_PIECE = 20;
const PYTHON_ANSWER_MS = 5000;
const PYTHON_MAX = 240;

export const parseHexBytes = text => String(text || '').replace(/0x/gi, ' ')
    .split(/[^0-9a-fA-F]+/)
    .filter(Boolean)
    .flatMap(chunk => (chunk.match(/.{1,2}/g) || []))
    .map(pair => parseInt(pair, 16) & 0xff);

const word = value => [(value >> 8) & 0xff, value & 0xff];

export const moveCommand = (direction, amount) => [CMD.move, MOVE[direction], ...word(Math.round(amount))];

export const wheelValue = power => {
    const value = Math.round(Math.abs(boundedNumber(power, -100, 100)) * MAX_WHEEL / 100);
    return [Number(power) < 0 ? 2 : 1, ...word(value)];
};

export const wheelsCommand = (left, right) => [CMD.wheels, 3, ...wheelValue(left), ...wheelValue(right)];
export const STOP_COMMAND = [CMD.wheels, 3, 1, 0, 0, 1, 0, 0];

export const toneCommand = (frequency, ms) => [CMD.tone, ...word(Math.round(frequency)), ...word(Math.round(ms))];

const EYE_SIDE = {left: 1, right: 2, both: 3};
export const eyesCommand = (side, color) => {
    const {r, g, b} = colorToRgb(color);
    return [CMD.eyes, EYE_SIDE[side] || 3, r, g, b];
};

export const noteFrequency = note => {
    const text = String(note).trim();
    const high = /\+$/.test(text);
    const base = NOTES[text.replace('+', '').toUpperCase()];
    if (!base) {
        const hz = Number(text);
        if (Number.isFinite(hz) && hz >= 50 && hz <= 5000) return hz;
        throw new Error(tr(`Unknown note: ${note}.`, `Nota desconocida: ${note}.`, `Nota desconeguda: ${note}.`));
    }
    return high ? base * 2 : base;
};

export class TaleBotLink {
    constructor () {
        this.device = null;
        this.writeChar = null;
        this.notifyChar = null;
        this.reader = new FrameReader();
        this.epoch = 0;
        this.queue = Promise.resolve();
        this.waiters = [];
        this.history = [];
        this.lastMessage = '';
        this.lastError = '';
        this.version = '';
        this.answers = false;
        this.connecting = false;
        this.listeners = [];
        this.onNotification = event => {
            const view = event.target.value;
            this.receive(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
        };
        this.onBleDisconnected = () => {
            this.epoch++;
            this.writeChar = null;
            this.rejectWaiters();
            this.lastError = tr('The Bluetooth connection with Tale-Bot Pro was lost.', 'Se ha perdido la conexión Bluetooth con Tale-Bot Pro.', 'S’ha perdut la connexió Bluetooth amb Tale-Bot Pro.');
            this.changed(false);
        };
    }

    onConnectionChange (fn) {
        this.listeners.push(fn);
        return () => {
            this.listeners = this.listeners.filter(other => other !== fn);
        };
    }

    changed (up) {
        for (const fn of this.listeners) {
            try {
                fn(up);
            } catch (error) {
                // A listener must not break the link.
            }
        }
    }

    isConnected () {
        return Boolean(this.writeChar && this.device && this.device.gatt && this.device.gatt.connected);
    }

    remember (direction, bytes) {
        this.history.push(`${direction} ${hex(bytes)}`);
        if (this.history.length > HISTORY) this.history.shift();
    }

    receive (bytes) {
        this.remember('←', bytes);
        for (const payload of this.reader.push(bytes)) {
            this.answers = true;
            this.lastMessage = hex(payload);
            if (payload[0] === CMD.version && payload.length >= 5) {
                this.version = payload.slice(-3).join('.');
            }
            const pending = this.waiters;
            this.waiters = [];
            for (const waiter of pending) {
                if (waiter.match(payload)) waiter.resolve(payload);
                else this.waiters.push(waiter);
            }
        }
    }

    // Resolves with the first payload that matches, or null after `ms`.
    waitFor (match, ms, epoch = this.epoch) {
        return new Promise((resolve, reject) => {
            const timers = {};
            const waiter = {match};
            const finish = () => {
                clearInterval(timers.check);
                clearTimeout(timers.limit);
                this.waiters = this.waiters.filter(other => other !== waiter);
            };
            waiter.resolve = value => {
                finish();
                resolve(value);
            };
            timers.limit = setTimeout(() => waiter.resolve(null), ms);
            timers.check = setInterval(() => {
                if (epoch !== this.epoch) {
                    finish();
                    reject(new Error(tr('Operation cancelled because the device was stopped.', 'Operación cancelada por la parada del dispositivo.', 'Operació cancel·lada per l’aturada del dispositiu.')));
                }
            }, 50);
            this.waiters.push(waiter);
        });
    }

    rejectWaiters () {
        const pending = this.waiters;
        this.waiters = [];
        for (const waiter of pending) waiter.resolve(null);
    }

    async connect () {
        if (this.isConnected()) return;
        if (typeof navigator === 'undefined' || !navigator.bluetooth) {
            throw new Error(tr('Web Bluetooth is not available. Use Chrome or Edge on HTTPS or localhost.', 'Web Bluetooth no está disponible. Usa Chrome o Edge en HTTPS o localhost.', 'Web Bluetooth no està disponible. Fes servir Chrome o Edge en HTTPS o localhost.'));
        }
        if (this.connecting) throw new Error(tr('Connection busy.', 'Conexión ocupada.', 'Connexió ocupada.'));
        this.connecting = true;
        this.epoch++;
        try {
            const device = await navigator.bluetooth.requestDevice({
                filters: [{services: [UART_SERVICE]}, ...NAME_PREFIXES.map(namePrefix => ({namePrefix}))],
                optionalServices: [UART_SERVICE]
            });
            this.device = device;
            device.addEventListener('gattserverdisconnected', this.onBleDisconnected);
            const server = await device.gatt.connect();
            let service;
            try {
                service = await server.getPrimaryService(UART_SERVICE);
            } catch (error) {
                throw new Error(tr('This device is not a Tale-Bot Pro (it lacks its Bluetooth service).', 'Este dispositivo no es un Tale-Bot Pro (no tiene su servicio Bluetooth).', 'Aquest dispositiu no és un Tale-Bot Pro (no té el seu servei Bluetooth).'));
            }
            this.writeChar = await service.getCharacteristic(UART_WRITE);
            this.notifyChar = await service.getCharacteristic(UART_NOTIFY);
            this.notifyChar.addEventListener('characteristicvaluechanged', this.onNotification);
            await this.notifyChar.startNotifications();
            this.reader.reset();
            this.answers = false;
            this.version = '';
            this.lastError = '';
            await this.handshake();
            this.changed(true);
        } catch (error) {
            this.lastError = `${name}: ${error.message}`;
            await this.close();
            throw new Error(this.lastError);
        } finally {
            this.connecting = false;
        }
    }

    async handshake () {
        await this.write([CMD.newProtocol, 2, 2, 0, 0]);
        await this.waitFor(payload => payload[0] === CMD.newProtocol, HANDSHAKE_MS);
        await this.write([CMD.version, 1]);
        await this.waitFor(payload => payload[0] === CMD.version, HANDSHAKE_MS);
    }

    close () {
        this.epoch++;
        const device = this.device;
        const notify = this.notifyChar;
        const wasConnected = this.isConnected();
        this.writeChar = null;
        this.notifyChar = null;
        this.device = null;
        this.rejectWaiters();
        if (notify) notify.removeEventListener('characteristicvaluechanged', this.onNotification);
        if (device) {
            device.removeEventListener('gattserverdisconnected', this.onBleDisconnected);
            if (device.gatt && device.gatt.connected) device.gatt.disconnect();
        }
        if (wasConnected) this.changed(false);
        return Promise.resolve();
    }

    disconnect () {
        return this.close();
    }

    // Red stop sign: cancel the blocks that wait and stop the wheels.
    async emergencyStop () {
        this.epoch++;
        if (this.isConnected()) await this.write(STOP_COMMAND);
    }

    write (payload) {
        const run = async () => {
            if (!this.isConnected()) {
                throw new Error(tr('Connect Tale-Bot Pro (Bluetooth) before using the blocks.', 'Conecta Tale-Bot Pro (Bluetooth) antes de usar los bloques.', 'Connecta Tale-Bot Pro (Bluetooth) abans de fer servir els blocs.'));
            }
            const bytes = encodeFrame(payload);
            this.remember('→', bytes);
            const char = this.writeChar;
            const send = piece => (char.writeValueWithoutResponse ?
                char.writeValueWithoutResponse(piece) : char.writeValue(piece));
            if (bytes.length <= BLE_PIECE) {
                await send(bytes);
                return;
            }
            // Long frames (Python lines): whole if the link allows it, else
            // in 20-byte pieces; the robot rebuilds the frame from 0xFE.
            try {
                await send(bytes);
            } catch (error) {
                for (let at = 0; at < bytes.length; at += BLE_PIECE) {
                    await send(bytes.slice(at, at + BLE_PIECE));
                }
            }
        };
        const result = this.queue.then(run, run);
        this.queue = result.catch(() => {});
        return result;
    }

    // Sends a command and waits until the robot says it has finished (or for
    // its usual duration if this robot does not answer).
    async run (payload, usualMs) {
        const epoch = this.epoch;
        const done = this.waitFor(answer => answer[0] === CMD.done, this.answers ? usualMs + DONE_MARGIN_MS : usualMs, epoch);
        try {
            await this.write(payload);
        } catch (error) {
            this.lastError = error.message;
            this.rejectWaiters();
            throw error;
        }
        await done;
        if (epoch !== this.epoch) {
            throw new Error(tr('Operation cancelled because the device was stopped.', 'Operación cancelada por la parada del dispositivo.', 'Operació cancel·lada per l’aturada del dispositiu.'));
        }
    }
}

class TaleBotPro {
    constructor (runtime) {
        this.runtime = runtime;
        this.link = new TaleBotLink();
        bindSafetyEvents(runtime, this.link);
    }

    getInfo () {
        const number = (max, defaultValue = 1) => ({type: 'number', menu: `upTo${max}`, defaultValue});
        const numbers = max => ({acceptReporters: true, items: Array.from({length: max}, (_, i) => String(i + 1))});
        const notes = [
            ...Object.keys(NOTES).map(note => ({text: t(`note${note}`), value: note})),
            ...Object.keys(NOTES).map(note => ({text: t(`note${note}High`), value: `${note}+`}))
        ];
        return {
            id,
            name,
            ...colors,
            blockIconURI: blockIconURL('taleBotPro'),
            menuIconURI: blockIconURL('taleBotPro'),
            blocks: [
                ...actionButton('showHelp', t('showHelp')),
                ...actionButton('connectBluetooth', t('connectBluetooth')),
                {opcode: 'disconnect', blockType: 'command', text: t('disconnect')},
                {opcode: 'isConnected', blockType: 'Boolean', text: t('connected')},
                {opcode: 'connectionError', blockType: 'reporter', text: msg('connectionError', 'last connection error')},
                '---',
                {
                    opcode: 'move',
                    blockType: 'command',
                    text: t('move'),
                    arguments: {
                        DIRECTION: {type: 'string', menu: 'directions', defaultValue: 'forward'},
                        STEPS: {type: 'number', defaultValue: 1}
                    }
                },
                {
                    opcode: 'moveCm',
                    blockType: 'command',
                    text: t('moveCm'),
                    arguments: {
                        DIRECTION: {type: 'string', menu: 'directions', defaultValue: 'forward'},
                        CM: {type: 'number', defaultValue: 10}
                    }
                },
                {
                    opcode: 'turn',
                    blockType: 'command',
                    text: t('turn'),
                    arguments: {
                        SIDE: {type: 'string', menu: 'sides', defaultValue: 'right'},
                        ANGLE: {type: 'number', menu: 'angles', defaultValue: '90'}
                    }
                },
                {
                    opcode: 'wheels',
                    blockType: 'command',
                    text: t('wheels'),
                    arguments: {
                        LEFT: {type: 'number', defaultValue: 50},
                        RIGHT: {type: 'number', defaultValue: 50}
                    }
                },
                {opcode: 'stop', blockType: 'command', text: t('stop')},
                '---',
                {opcode: 'dance', blockType: 'command', text: t('dance'), arguments: {NUMBER: number(6)}},
                {opcode: 'action', blockType: 'command', text: t('action'), arguments: {NUMBER: number(6)}},
                '---',
                {
                    opcode: 'playNote',
                    blockType: 'command',
                    text: t('playNote'),
                    arguments: {
                        NOTE: {type: 'string', menu: 'notes', defaultValue: 'C'},
                        BEATS: {type: 'number', defaultValue: 1}
                    }
                },
                {opcode: 'playMelody', blockType: 'command', text: t('playMelody'), arguments: {NUMBER: number(10)}},
                {opcode: 'playSong', blockType: 'command', text: t('playSong'), arguments: {NUMBER: number(6)}},
                '---',
                {
                    opcode: 'eyes',
                    blockType: 'command',
                    text: t('eyes'),
                    arguments: {
                        SIDE: {type: 'string', menu: 'eyeSides', defaultValue: 'both'},
                        COLOR: {type: 'color', defaultValue: '#ff0000'}
                    }
                },
                {opcode: 'eyesOff', blockType: 'command', text: t('eyesOff')},
                '---',
                {opcode: 'firmwareVersion', blockType: 'reporter', text: t('version')},
                {opcode: 'lastMessage', blockType: 'reporter', text: t('lastMessage')},
                {opcode: 'messages', blockType: 'reporter', text: t('history')},
                {
                    opcode: 'runPython',
                    blockType: 'reporter',
                    text: t('runPython'),
                    arguments: {CODE: {type: 'string', defaultValue: 'dir()'}}
                },
                {
                    opcode: 'sendRaw',
                    blockType: 'reporter',
                    text: t('sendRaw'),
                    arguments: {BYTES: {type: 'string', defaultValue: '17 01 FF 00 00'}}
                }
            ],
            menus: {
                directions: {
                    acceptReporters: true,
                    items: [{text: t('forward'), value: 'forward'}, {text: t('backward'), value: 'backward'}]
                },
                sides: {
                    acceptReporters: true,
                    items: [{text: t('left'), value: 'left'}, {text: t('right'), value: 'right'}]
                },
                eyeSides: {
                    acceptReporters: true,
                    items: [
                        {text: t('both'), value: 'both'},
                        {text: t('eyeLeft'), value: 'left'},
                        {text: t('eyeRight'), value: 'right'}
                    ]
                },
                angles: {acceptReporters: true, items: ['90', '45', '30', '60', '120', '180', '360']},
                notes: {acceptReporters: true, items: notes},
                upTo6: numbers(6),
                upTo10: numbers(10)
            }
        };
    }

    showHelp () {
        openSetupGuide(id);
    }

    connectBluetooth () {
        return this.link.connect();
    }

    disconnect () {
        return this.link.disconnect();
    }

    isConnected () {
        return this.link.isConnected();
    }

    connectionError () {
        return this.link.lastError;
    }

    firmwareVersion () {
        return this.link.version;
    }

    lastMessage () {
        return this.link.lastMessage;
    }

    messages () {
        return this.link.history.join(' | ');
    }

    // Diagnostics: MatataStudio's newer robots (VinciBot) run MicroPython and
    // accept a line of Python in command 0x70 (0x70, 0, sequence, ASCII code);
    // they answer 0x70, ?, sequence, status (0 = fine), text. Used to learn
    // what Tale-Bot Pro's own firmware offers (eyes, microphone, recordings).
    async runPython (args) {
        const code = Array.from(String(args.CODE || ''), ch => {
            const c = ch.charCodeAt(0);
            return c < 128 ? c : 63;
        }).slice(0, PYTHON_MAX);
        if (code.length === 0) return '';
        const answer = this.link.waitFor(payload => payload[0] === CMD.python, PYTHON_ANSWER_MS);
        await this.link.write([CMD.python, 0, 0, ...code]);
        const reply = await answer;
        if (!reply) return tr('(no answer)', '(sin respuesta)', '(sense resposta)');
        const text = new TextDecoder().decode(new Uint8Array(reply.slice(4)));
        return reply[3] ? `${tr('error', 'error', 'error')} ${reply[3]}: ${text}` : text;
    }

    // Diagnostics: sends any command (hex bytes, framed here) and reports what
    // the robot answers within 1.5 s. Used to learn Tale-Bot Pro's commands.
    async sendRaw (args) {
        const payload = parseHexBytes(args.BYTES);
        if (payload.length === 0) return '';
        const answer = this.link.waitFor(() => true, RAW_ANSWER_MS);
        await this.link.write(payload);
        const reply = await answer;
        return reply ? hex(reply) : '';
    }

    direction (value) {
        return String(value).toLowerCase() === 'backward' ? 'backward' : 'forward';
    }

    async move (args) {
        const steps = Math.round(boundedNumber(args.STEPS, 0, 50));
        const direction = this.direction(args.DIRECTION);
        for (let i = 0; i < steps; i++) {
            await this.link.run(moveCommand(direction, STEP_MM), STEP_MS);
        }
    }

    moveCm (args) {
        const cm = boundedNumber(args.CM, 0, 100);
        if (cm === 0) return Promise.resolve();
        return this.link.run(moveCommand(this.direction(args.DIRECTION), cm * 10), STEP_MS * cm / 10);
    }

    turn (args) {
        const angle = Math.round(boundedNumber(args.ANGLE, 0, 360));
        if (angle === 0) return Promise.resolve();
        const side = String(args.SIDE).toLowerCase() === 'left' ? 'left' : 'right';
        return this.link.run(moveCommand(side, angle), TURN_MS_PER_90 * angle / 90);
    }

    async wheels (args) {
        await this.link.write(wheelsCommand(args.LEFT, args.RIGHT));
        await sleep(SHORT_MS);
    }

    async stop () {
        await this.link.write(STOP_COMMAND);
        await sleep(SHORT_MS);
    }

    dance (args) {
        return this.link.run([CMD.dance, Math.round(boundedNumber(args.NUMBER, 1, 6))], DANCE_MS);
    }

    action (args) {
        return this.link.run([CMD.action, Math.round(boundedNumber(args.NUMBER, 1, 6))], ACTION_MS);
    }

    playNote (args) {
        const ms = Math.round(boundedNumber(args.BEATS, 0, 8) * BEAT_MS);
        if (ms === 0) return Promise.resolve();
        return this.link.run(toneCommand(noteFrequency(args.NOTE), ms), ms);
    }

    playMelody (args) {
        return this.link.run([CMD.melody, 1, Math.round(boundedNumber(args.NUMBER, 1, 10))], MELODY_MS);
    }

    playSong (args) {
        return this.link.run([CMD.melody, 1, 16 + Math.round(boundedNumber(args.NUMBER, 1, 6))], MELODY_MS);
    }

    async eyes (args) {
        const side = ['left', 'right'].includes(String(args.SIDE)) ? String(args.SIDE) : 'both';
        await this.link.write(eyesCommand(side, args.COLOR));
        await sleep(SHORT_MS);
    }

    async eyesOff () {
        await this.link.write([CMD.eyes, 3, 0, 0, 0]);
        await sleep(SHORT_MS);
    }
}
TaleBotPro.EXTENSION_ID = id;

const iconURL = deviceIconURL('taleBotPro');

export const blockClass = TaleBotPro;
export const entry = {
    name,
    extensionId: id,
    collaborator: 'MatataStudio / Unifyscratch',
    iconURL,
    insetIconURL: iconURL,
    description: t('description'),
    tags: ['device', 'hardware'],
    featured: true,
    disabled: false,
    bluetoothRequired: true,
    category: 'robots',
    helpLink: 'https://www.matatastudio.com/tale-bot-pro.html'
};
