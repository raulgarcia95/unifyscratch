/* eslint-disable max-len */
// Edison V3 (Microbric) over WebUSB.
//
// Edison V3 runs MicroPython programs. Unifyscratch makes them itself: the
// blocks become EdPy text (edison-edpy.mjs), which its own compiler turns into
// the bytes Edison runs (edison-mpy.mjs), and they are stored on the robot over
// USB with the same commands as Microbric's app. No other application is needed.
//
// For live use, the robot runs a small EdPy "bridge"
// (static/extensions/edison/unifyscratch-puente-edison-v3.py), which Unifyscratch
// loads itself the first time. The bridge reads numbers sent over USB with
// Ed.ReadUSB() and answers with Ed.WriteUSB().
//
// USB framing (vendor 0x16D0, product 0x1207, endpoint 1, 8-byte commands
// starting with 0x58) is the one used by Microbric's own web app.
//
// Order number = id * 4096 + command * 256 + value (always below 32768 so it
// fits EdPy integers). Every movement carries its own distance or angle, so
// the robot stops by itself; the red flag uses the firmware's STOP_USER_PROGRAM.
//
// Edison V3 does not turn its wheels while the USB cable is plugged in
// (Microbric states it in the USB window of the EdPy V3 app). So the live link
// covers LEDs, sound and sensors, and the movement blocks say so at once instead
// of waiting for a movement that never ends. To drive, the «program Edison»
// button turns the sprite's blocks into an EdPy program (edison-edpy.mjs) that
// runs on the robot without the cable.
import {bindSafetyEvents, boundedNumber} from './micropython-transport.mjs';
import {msg} from './unifiscratch-extra-hardware.mjs';
import {deviceIconURL} from './device-icons.mjs';
import {openSetupGuide} from '../setup-guides.mjs';
import {actionButton} from './action-buttons.mjs';
import {tr} from './runtime-texts.mjs';
import {blockIconURL} from './block-icons.mjs';
import {edisonTargetOf, scratchToEdPy} from './edison-edpy.mjs';
import {compileEdPy} from './edison-mpy.mjs';
import {EDISON_FIRMWARE, EDISON_MAX_PROGRAM} from './edison-names.mjs';
import {BRIDGE_SOURCE} from './edison-bridge-source.mjs';

export const EDISON_VENDOR_ID = 0x16d0;
export const EDISON_PRODUCT_ID = 0x1207;
const HEADER = 0x58;
const USB = {
    firmwareVersion: 0x10,
    putUserProgram: 0x14,
    runProgram: 0x15,
    stopProgram: 0x16,
    dataOut: 0x17,
    dataIn: 0x18,
    changedState: 0x19
};
const STATE_PROGRAM_COMPLETE = 3;
export const BRIDGE_ID = 3001;
export const BRIDGE_FILE = 'unifyscratch-puente-edison-v3.py';
const bridgeHelp = () => tr(
    'Switch Edison off and on, check the USB cable and connect again. Press the «how to connect Edison» button to see the steps.',
    'Apaga y enciende el Edison, revisa el cable USB y vuelve a conectar. Pulsa el botón «cómo conectar Edison» para ver los pasos.',
    'Apaga i encén l’Edison, revisa el cable USB i torna a connectar. Prem el botó «com connectar Edison» per veure els passos.');

export const ORDER = {forward: 1, backward: 2, spinRight: 3, spinLeft: 4, leds: 5, beep: 6, sensor: 7, ping: 9};
export const SENSOR = {obstacle: 1, line: 2, leftLight: 3, rightLight: 4, keypad: 5, clap: 6};
const MAX_CM = 30;

export const encodeOrder = (id, command, value) => {
    if (!Number.isInteger(id) || id < 1 || id > 7) throw new Error(tr('Invalid command identifier.', 'Identificador de orden no válido.', 'Identificador d’ordre no vàlid.'));
    if (!Number.isInteger(command) || command < 0 || command > 15) throw new Error(tr('Invalid command.', 'Orden no válida.', 'Ordre no vàlida.'));
    if (!Number.isInteger(value) || value < 0 || value > 255) throw new Error(tr('Value out of range (0-255).', 'Valor fuera de rango (0-255).', 'Valor fora de rang (0-255).'));
    return (id * 4096) + (command * 256) + value;
};

const command = (code, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0) => new Uint8Array([HEADER, code, b2, b3, b4, b5, b6, 0]);
export const dataOutPacket = value => command(USB.dataOut, value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff);

export const wheelsNeedProgram = () => tr(
    'With the USB cable plugged in, Edison does not turn its wheels (Microbric design). Press «program Edison» to load the blocks on the robot and run them without the cable.',
    'Con el cable USB conectado, el Edison no mueve las ruedas (así lo diseñó Microbric). Pulsa «programar Edison» para cargar los bloques en el robot y ejecutarlos sin cable.',
    'Amb el cable USB connectat, l’Edison no mou les rodes (així ho va dissenyar Microbric). Prem «programa l’Edison» per carregar els blocs al robot i executar-los sense cable.');

// Header of a program upload: size and a 16-bit XOR of the bytes (even
// positions as they are, odd positions shifted 8 bits), as the official app sends it.
export const programChecksum = bytes => {
    let sum = 0;
    bytes.forEach((byte, index) => {
        sum ^= index % 2 === 0 ? byte : byte << 8; // eslint-disable-line no-bitwise
    });
    return sum & 0xffff; // eslint-disable-line no-bitwise
};
export const programHeader = bytes => {
    const sum = programChecksum(bytes);
    return command(USB.putUserProgram, bytes.length & 0xff, bytes.length >> 8, 0, sum & 0xff, sum >> 8); // eslint-disable-line no-bitwise
};
const versionText = (data, start, length) => {
    let text = '';
    for (let index = start; index < Math.min(start + length, data.byteLength); index++) {
        const code = data.getUint8(index);
        if (code === 0) break;
        text += String.fromCharCode(code);
    }
    return text;
};

/**
 * The EdPy program made from blocks, compiled as Edison's firmware expects it.
 * @param {string} code - EdPy program.
 * @param {string} [firmware] - firmware version of the robot, if known.
 * @returns {Uint8Array} the program bytes.
 */
export const edisonProgramBytes = (code, firmware = EDISON_FIRMWARE) => {
    const bytes = compileEdPy(code, {edison: true, nameIds: firmware === EDISON_FIRMWARE});
    if (bytes.length > EDISON_MAX_PROGRAM) {
        throw new Error(tr(`The program is too long for Edison (${bytes.length} of ${EDISON_MAX_PROGRAM} bytes).`, `El programa es demasiado largo para el Edison (${bytes.length} de ${EDISON_MAX_PROGRAM} bytes).`, `El programa és massa llarg per a l’Edison (${bytes.length} de ${EDISON_MAX_PROGRAM} bytes).`));
    }
    return bytes;
};

const cancelled = () => new Error(tr('Command cancelled because Edison was stopped.', 'Orden cancelada por la parada de Edison.', 'Ordre cancel·lada per l’aturada de l’Edison.'));

export class EdisonLink {
    constructor (label = 'Edison V3', {timeout = 2000} = {}) {
        this.label = label;
        this.timeout = timeout;
        this.device = null;
        this.ready = false;
        this.epoch = 0;
        this.nextId = 0;
        this.queue = Promise.resolve();
        this.replyWaiters = [];
        this.ackWaiter = null;
        this.lastError = '';
        this.pingTimeout = 3000;
        this.uploadTimeout = 8000;
        this.firmware = null;
    }

    isConnected () {
        return Boolean(this.ready && this.device && this.device.opened);
    }

    async connect () {
        if (this.isConnected()) return;
        if (this.connecting) throw new Error(tr('Connection busy.', 'Conexión ocupada.', 'Connexió ocupada.'));
        if (typeof navigator === 'undefined' || !navigator.usb) {
            throw new Error(tr('WebUSB is not available. Use Chrome or Edge on HTTPS or localhost.', 'WebUSB no está disponible. Usa Chrome o Edge en HTTPS o localhost.', 'WebUSB no està disponible. Fes servir Chrome o Edge en HTTPS o localhost.'));
        }
        this.connecting = true;
        try {
            await this.openDevice();
            // The bridge answers a ping with its number. If it does not, the robot
            // holds another program: Unifyscratch loads the bridge itself.
            if (await this.pingBridge() !== BRIDGE_ID) {
                await this.writeProgram(edisonProgramBytes(BRIDGE_SOURCE, this.firmware));
                if (await this.pingBridge() !== BRIDGE_ID) {
                    throw new Error(`${tr('The robot does not answer.', 'El robot no responde.', 'El robot no respon.')} ${bridgeHelp()}`);
                }
            }
            this.ready = true;
            this.lastError = '';
        } catch (error) {
            this.lastError = `${this.label}: ${error.message}`;
            await this.close();
            throw new Error(this.lastError);
        } finally {
            this.connecting = false;
        }
    }

    // Choose, open and identify the robot (once per page: an open robot is reused).
    async openDevice () {
        if (this.device && this.device.opened) return;
        if (typeof navigator === 'undefined' || !navigator.usb) {
            throw new Error(tr('WebUSB is not available. Use Chrome or Edge on HTTPS or localhost.', 'WebUSB no está disponible. Usa Chrome o Edge en HTTPS o localhost.', 'WebUSB no està disponible. Fes servir Chrome o Edge en HTTPS o localhost.'));
        }
        const device = await navigator.usb.requestDevice({
            filters: [{vendorId: EDISON_VENDOR_ID, productId: EDISON_PRODUCT_ID}]
        });
        this.device = device;
        await device.open();
        if (!device.configuration || device.configuration.configurationValue !== 1) {
            await device.selectConfiguration(1);
        }
        await device.claimInterface(0);
        this.readLoop(device);
        const version = await this.request(command(USB.firmwareVersion));
        if (version.getUint8(2) === 0) {
            throw new Error(tr('Edison is in firmware update mode. Update it with the official app.', 'Edison está en modo de actualización de firmware. Actualízalo con la app oficial.', 'L’Edison està en mode d’actualització de firmware. Actualitza’l amb l’app oficial.'));
        }
        const length = version.byteLength > 3 ? version.getUint8(3) : 0;
        this.firmware = versionText(version, 4 + length, length) || null;
    }

    // Start the program on the robot and ask it for the bridge's number.
    async pingBridge () {
        await this.restartBridge();
        this.ready = true;
        try {
            return await this.order(ORDER.ping, 0, this.pingTimeout);
        } catch (error) {
            return null;
        } finally {
            this.ready = false;
        }
    }

    // Replace the program stored on the robot (header, then the whole program).
    async writeProgram (bytes) {
        this.ready = false;
        this.epoch++;
        if (this.ackWaiter) this.ackWaiter(null);
        this.stoppedAt = Date.now();
        await this.request(command(USB.stopProgram));
        this.stoppedAt = Date.now();
        await this.request(programHeader(bytes));
        const done = await this.exchange(bytes, USB.putUserProgram, this.uploadTimeout);
        if (done.byteLength < 3 || done.getUint8(2) !== 1) {
            throw new Error(tr('Edison did not accept the program.', 'El Edison no ha aceptado el programa.', 'L’Edison no ha acceptat el programa.'));
        }
        this.stoppedAt = Date.now();
    }

    /**
     * Load a program made from blocks on the robot, to run without the cable.
     * @param {string} code - EdPy program.
     * @returns {Promise<number>} size of the program loaded, in bytes.
     */
    async uploadProgram (code) {
        if (this.connecting) throw new Error(tr('Connection busy.', 'Conexión ocupada.', 'Connexió ocupada.'));
        edisonProgramBytes(code); // compile errors appear before choosing the robot
        this.connecting = true;
        try {
            await this.openDevice();
            const bytes = edisonProgramBytes(code, this.firmware);
            await this.writeProgram(bytes);
            this.lastError = '';
            return bytes.length;
        } catch (error) {
            this.lastError = `${this.label}: ${error.message}`;
            throw new Error(this.lastError);
        } finally {
            this.connecting = false;
            // The live bridge is no longer on the robot: free the cable.
            await this.close();
        }
    }

    // Clear the last USB value first: a restarted bridge must never replay an
    // order received before the stop.
    async restartBridge () {
        await this.request(dataOutPacket(0));
        await this.request(command(USB.runProgram));
        await new Promise(resolve => setTimeout(resolve, 300));
    }

    async readLoop (device) {
        try {
            while (this.device === device && device.opened) {
                const result = await device.transferIn(1, 64);
                if (result.status === 'ok' && result.data) this.handle(result.data);
            }
        } catch (error) {
            if (this.device === device) this.lost(tr('Edison has disconnected from USB.', 'Edison se ha desconectado del USB.', 'L’Edison s’ha desconnectat de l’USB.'));
        }
    }

    handle (data) {
        if (data.byteLength < 2 || data.getUint8(0) !== HEADER) return;
        const code = data.getUint8(1);
        if (code === USB.dataIn && data.byteLength >= 6) {
            const value = data.getInt32(2, true);
            if (this.ackWaiter) this.ackWaiter(value);
            return;
        }
        if (code === USB.changedState && data.byteLength >= 4) {
            // Our own stop also ends the program; only an end we did not request counts.
            const ownStop = this.stopping || Date.now() - (this.stoppedAt || 0) < 2000;
            if (data.getUint8(2) === STATE_PROGRAM_COMPLETE && this.ready && !ownStop) {
                this.ready = false;
                this.epoch++;
                this.lastError = tr('The Edison bridge program has stopped (square button). Connect again.', 'El programa puente del Edison se ha detenido (botón cuadrado). Vuelve a conectar.', 'El programa pont de l’Edison s’ha aturat (botó quadrat). Torna a connectar.');
                if (this.ackWaiter) this.ackWaiter(null);
            }
            return;
        }
        const index = this.replyWaiters.findIndex(waiter => waiter.code === code);
        if (index !== -1) this.replyWaiters.splice(index, 1)[0].resolve(data);
    }

    // One USB command and its 8-byte reply.
    request (packet) {
        return this.exchange(packet, packet[1], this.timeout);
    }

    // Send bytes and wait for the robot's reply with that command code.
    exchange (packet, code, timeout = this.timeout) {
        if (!this.device || !this.device.opened) return Promise.reject(new Error(tr('Connect Edison first.', 'Conecta el Edison primero.', 'Connecta l’Edison primer.')));
        return new Promise((resolve, reject) => {
            const waiter = {
                code,
                resolve: data => {
                    clearTimeout(timer); // eslint-disable-line no-use-before-define
                    resolve(data);
                },
                reject: error => {
                    clearTimeout(timer); // eslint-disable-line no-use-before-define
                    reject(error);
                }
            };
            const timer = setTimeout(() => {
                this.replyWaiters.splice(this.replyWaiters.indexOf(waiter), 1);
                reject(new Error(tr('Edison did not answer in time.', 'Edison no respondió a tiempo.', 'L’Edison no ha respost a temps.')));
            }, timeout);
            this.replyWaiters.push(waiter);
            this.device.transferOut(1, packet).catch(error => {
                clearTimeout(timer);
                reject(error);
            });
        });
    }

    // Send one bridge order and wait until the robot reports it finished.
    order (code, value = 0, timeout = 15000) {
        // Orders issued after a stop queue behind it, with the new epoch.
        if (!this.isConnected()) {
            return Promise.reject(new Error(tr('Connect Edison with its connect button before running blocks.', 'Conecta explícitamente el Edison antes de ejecutar bloques.', 'Connecta explícitament l’Edison abans d’executar blocs.')));
        }
        const epoch = this.epoch;
        const operation = this.queue.then(async () => {
            if (epoch !== this.epoch) throw cancelled();
            this.nextId = (this.nextId % 7) + 1;
            const id = this.nextId;
            const answer = new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                    this.ackWaiter = null;
                    reject(new Error(tr('Edison did not confirm the command.', 'Edison no confirmó la orden.', 'L’Edison no ha confirmat l’ordre.')));
                }, timeout);
                this.ackWaiter = reply => {
                    if (reply === null) {
                        clearTimeout(timer);
                        this.ackWaiter = null;
                        reject(cancelled());
                    } else if (Math.floor(reply / 4096) === id) {
                        clearTimeout(timer);
                        this.ackWaiter = null;
                        resolve(reply - (id * 4096));
                    }
                };
            });
            await this.request(dataOutPacket(encodeOrder(id, code, value)));
            return answer;
        });
        this.queue = operation.catch(() => {});
        return operation;
    }

    emergencyStop () {
        if (this.stopping) return this.stopping;
        this.epoch++;
        if (this.ackWaiter) this.ackWaiter(null);
        if (!this.device || !this.device.opened || this.connecting) return Promise.resolve();
        const wasReady = this.ready;
        this.stopping = (async () => {
            try {
                // The firmware ends the program; then the bridge is re-armed with an empty order.
                this.stoppedAt = Date.now();
                await this.request(command(USB.stopProgram));
                this.stoppedAt = Date.now();
                if (wasReady) await this.restartBridge();
            } catch (error) {
                this.lastError = error.message;
                this.ready = false;
                throw error;
            }
        })().finally(() => {
            this.stopping = null;
        });
        this.queue = this.stopping.catch(() => {});
        return this.stopping;
    }

    async disconnect () {
        try {
            if (this.device && this.device.opened && !this.connecting) {
                this.epoch++;
                if (this.ackWaiter) this.ackWaiter(null);
                await this.request(command(USB.stopProgram)).catch(() => {});
            }
        } finally {
            await this.close();
        }
    }

    lost (message) {
        this.ready = false;
        this.epoch++;
        this.lastError = message;
        if (this.ackWaiter) this.ackWaiter(null);
    }

    async close () {
        this.ready = false;
        this.epoch++;
        const device = this.device;
        this.device = null;
        this.replyWaiters.splice(0).forEach(waiter => waiter.reject(new Error(tr('Edison disconnected.', 'Edison desconectado.', 'Edison desconnectat.'))));
        if (device && device.opened) await device.close().catch(() => {});
    }
}

const id = 'edisonV3';
const name = 'Edison V3';
const icon = {title: 'EDISON', body: 'V3', kind: 'edison', color1: '#475569', color2: '#f97316', color3: '#1f2937'};
const t = (key, text) => msg(`${id}.${key}`, text);
const own = (table, key) => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null);

const blockClass = class EdisonV3 {
    constructor (runtime) {
        this.runtime = runtime;
        this.link = new EdisonLink(name);
        bindSafetyEvents(runtime, this.link);
    }

    getInfo () {
        return {
            id,
            name,
            color1: icon.color1,
            color2: icon.color2,
            color3: icon.color3,
            blockIconURI: blockIconURL('edisonV3'),
            menuIconURI: blockIconURL('edisonV3'),
            blocks: [
                ...actionButton('showHelp', t('showHelp', 'how to connect Edison (help)')),
                ...actionButton('connect', t('connect', 'connect Edison V3 by USB (live: lights, sound, sensors)')),
                ...actionButton('programRobot', t('programRobot', 'program Edison to run without the cable')),
                {opcode: 'disconnect', blockType: 'command', text: t('disconnect', 'disconnect Edison')},
                {opcode: 'isConnected', blockType: 'Boolean', text: t('connected', 'Edison connected?')},
                {opcode: 'connectionError', blockType: 'reporter', text: msg('connectionError', 'last connection error')},
                '---',
                {
                    opcode: 'move',
                    blockType: 'command',
                    text: t('move', 'move [DIRECTION] [DISTANCE] cm'),
                    arguments: {
                        DIRECTION: {type: 'string', menu: 'directions', defaultValue: 'forward'},
                        DISTANCE: {type: 'number', defaultValue: 10}
                    }
                },
                {
                    opcode: 'turn',
                    blockType: 'command',
                    text: t('turn', 'spin [SIDE] [DEGREES] degrees'),
                    arguments: {
                        SIDE: {type: 'string', menu: 'sides', defaultValue: 'right'},
                        DEGREES: {type: 'number', defaultValue: 90}
                    }
                },
                {opcode: 'stop', blockType: 'command', text: t('stop', 'stop Edison')},
                '---',
                {
                    opcode: 'setLeds',
                    blockType: 'command',
                    text: t('setLeds', 'LEDs left [LEFT] right [RIGHT]'),
                    arguments: {
                        LEFT: {type: 'string', menu: 'onOff', defaultValue: 'on'},
                        RIGHT: {type: 'string', menu: 'onOff', defaultValue: 'on'}
                    }
                },
                {opcode: 'beep', blockType: 'command', text: t('beep', 'beep')},
                '---',
                {
                    opcode: 'obstacle',
                    blockType: 'Boolean',
                    text: t('obstacle', 'obstacle [WHERE]?'),
                    arguments: {WHERE: {type: 'string', menu: 'obstacles', defaultValue: 'any'}}
                },
                {opcode: 'onBlack', blockType: 'Boolean', text: t('onBlack', 'line sensor on black?')},
                {
                    opcode: 'lightLevel',
                    blockType: 'reporter',
                    text: t('lightLevel', '[SIDE] light level'),
                    arguments: {SIDE: {type: 'string', menu: 'sides', defaultValue: 'left'}}
                },
                {
                    opcode: 'buttonPressed',
                    blockType: 'Boolean',
                    text: t('buttonPressed', '[BUTTON] button pressed?'),
                    arguments: {BUTTON: {type: 'string', menu: 'buttons', defaultValue: 'round'}}
                },
                {opcode: 'clap', blockType: 'Boolean', text: t('clap', 'clap heard?')}
            ],
            menus: {
                directions: {acceptReporters: true,
                    items: [
                        {text: t('forward', 'forward'), value: 'forward'},
                        {text: t('backward', 'backward'), value: 'backward'}
                    ]},
                sides: {acceptReporters: true,
                    items: [
                        {text: t('left', 'left'), value: 'left'},
                        {text: t('right', 'right'), value: 'right'}
                    ]},
                onOff: {acceptReporters: true,
                    items: [
                        {text: t('on', 'on'), value: 'on'},
                        {text: t('off', 'off'), value: 'off'}
                    ]},
                obstacles: {acceptReporters: true,
                    items: [
                        {text: t('any', 'anywhere'), value: 'any'},
                        {text: t('ahead', 'ahead'), value: 'ahead'},
                        {text: t('left', 'left'), value: 'left'},
                        {text: t('right', 'right'), value: 'right'}
                    ]},
                buttons: {acceptReporters: true,
                    items: [
                        {text: t('round', 'round'), value: 'round'},
                        {text: t('triangle', 'triangle'), value: 'triangle'}
                    ]}
            }
        };
    }

    showHelp () {
        openSetupGuide(id);
    }

    // Opens the window with the EdPy program made from the sprite's blocks.
    programRobot (args, util) {
        const editing = util && util.target;
        const target = editing && Object.values(editing.blocks._blocks || {}).some(block => block && String(block.opcode).startsWith(`${id}_`)) ?
            editing : edisonTargetOf(this.runtime);
        const result = target ? scratchToEdPy(target.blocks._blocks) : {
            code: '',
            problems: [tr('Build the program with the Edison blocks under «when green flag clicked» first.', 'Primero monta el programa con los bloques del Edison debajo de «al hacer clic en la bandera verde».', 'Primer munta el programa amb els blocs de l’Edison sota «quan es faci clic a la bandera verda».')]
        };
        if (result.problems.length === 0) {
            try {
                edisonProgramBytes(result.code);
                result.upload = () => this.link.uploadProgram(result.code);
            } catch (error) {
                result.problems = [error.message];
            }
        }
        openSetupGuide(`${id}Program`, {program: result});
        return result;
    }

    // Live over USB the wheels stay still: say so instead of waiting for them.
    noWheels () {
        this.link.lastError = wheelsNeedProgram();
        if (!this.warnedWheels && typeof window !== 'undefined' && typeof window.alert === 'function') {
            this.warnedWheels = true;
            const text = this.link.lastError;
            setTimeout(() => window.alert(text), 0); // eslint-disable-line no-alert
        }
        return Promise.resolve();
    }

    connect () {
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

    move (args) {
        const code = own({forward: ORDER.forward, backward: ORDER.backward}, args.DIRECTION);
        if (!code) throw new Error(tr('Invalid direction.', 'Dirección no válida.', 'Direcció no vàlida.'));
        const cm = Math.round(Math.abs(boundedNumber(args.DISTANCE, -MAX_CM, MAX_CM)));
        if (cm === 0) return Promise.resolve();
        return this.noWheels();
    }

    turn (args) {
        const code = own({right: ORDER.spinRight, left: ORDER.spinLeft}, args.SIDE);
        if (!code) throw new Error(tr('Invalid turning direction.', 'Sentido de giro no válido.', 'Sentit de gir no vàlid.'));
        // The bridge doubles the value: 0-180 covers 0-360 degrees.
        const half = Math.round(Math.abs(boundedNumber(args.DEGREES, -360, 360)) / 2);
        if (half === 0) return Promise.resolve();
        return this.noWheels();
    }

    stop () {
        return this.link.emergencyStop();
    }

    setLeds (args) {
        const left = own({on: 1, off: 0}, args.LEFT);
        const right = own({on: 1, off: 0}, args.RIGHT);
        if (left === null || right === null) throw new Error(tr('Invalid LED value.', 'Valor de LED no válido.', 'Valor de LED no vàlid.'));
        return this.link.order(ORDER.leds, left + (right * 2));
    }

    beep () {
        return this.link.order(ORDER.beep, 0);
    }

    sensor (which) {
        return this.link.order(ORDER.sensor, which, 3000);
    }

    obstacle (args) {
        const expected = own({any: null, left: 1, right: 2, ahead: 3}, args.WHERE);
        if (expected === null && args.WHERE !== 'any') throw new Error(tr('Invalid option.', 'Opción no válida.', 'Opció no vàlida.'));
        return this.sensor(SENSOR.obstacle).then(result => (args.WHERE === 'any' ? result > 0 : result === expected));
    }

    onBlack () {
        return this.sensor(SENSOR.line).then(result => result === 1);
    }

    lightLevel (args) {
        const which = own({left: SENSOR.leftLight, right: SENSOR.rightLight}, args.SIDE);
        if (!which) throw new Error(tr('Invalid sensor.', 'Sensor no válido.', 'Sensor no vàlid.'));
        return this.sensor(which);
    }

    buttonPressed (args) {
        const expected = own({triangle: 1, round: 2}, args.BUTTON);
        if (!expected) throw new Error(tr('Invalid button.', 'Botón no válido.', 'Botó no vàlid.'));
        return this.sensor(SENSOR.keypad).then(result => result === expected);
    }

    clap () {
        return this.sensor(SENSOR.clap).then(result => result === 1);
    }
};
blockClass.EXTENSION_ID = id;

const iconURL = deviceIconURL('edisonV3');
const entry = {
    name,
    extensionId: id,
    collaborator: 'Microbric / Unifyscratch',
    iconURL,
    insetIconURL: iconURL,
    description: msg('edisonV3.description', 'Live by USB (lights, sound and sensors) or programmed to drive on its own without the cable.'),
    tags: ['device', 'hardware'],
    featured: true,
    disabled: false,
    category: 'robots'
};

export {entry, blockClass};
