/* eslint-disable max-len */
import {tr, timeoutError, isTimeout} from './runtime-texts.mjs';
// Makeblock "live mode" transport for CyberPi (mBot2) and Codey Rocky over Web Serial
// (USB cable) or Web Bluetooth (the robot's own BLE radio).
//
// These robots do not expose a MicroPython raw REPL. Their factory firmware
// speaks a framed binary protocol instead:
//
//   F3, headerCheck, lenLo, lenHi, payload..., payloadCheck, F4
//
//   headerCheck  = (0xF3 + lenLo + lenHi) & 0xFF
//   len          = number of payload bytes
//   payloadCheck = sum(payload) & 0xFF
//
// Payload types used here:
//   0x0D mode switch:  [0x0D, 0x00, mode]           mode 1 = live (online), 0 = upload
//   0x28 run script:   [0x28, reply, idxLo, idxHi, textLenLo, textLenHi, ...utf8]
//                      reply 1 asks the robot to answer with the same idx and a
//                      Python dict text such as "{'ret': 42}".
//
// Written for Unifyscratch from the publicly observable frame format; no
// Makeblock source code is included.

const HEAD = 0xF3;
const TAIL = 0xF4;
const MAX_PAYLOAD = 4096;

export const TYPE_MODE = 0x0D;
export const TYPE_SCRIPT = 0x28;
export const MODE_LIVE = 0x01;
export const MODE_UPLOAD = 0x00;

const cancelled = () => Object.assign(new Error(tr('Operation cancelled because the device was stopped.', 'Operación cancelada por la parada del dispositivo.', 'Operació cancel·lada per l’aturada del dispositiu.')), {cancelled: true});

const sum = bytes => bytes.reduce((total, byte) => (total + byte) & 0xFF, 0);

export const encodeFrame = payload => {
    const body = Array.from(payload);
    if (body.length > MAX_PAYLOAD) throw new Error(tr('Command too long for the robot.', 'Orden demasiado larga para el robot.', 'Ordre massa llarga per al robot.'));
    const lenLo = body.length & 0xFF;
    const lenHi = (body.length >> 8) & 0xFF;
    return Uint8Array.from([HEAD, (HEAD + lenLo + lenHi) & 0xFF, lenLo, lenHi, ...body, sum(body), TAIL]);
};

export const modeFrame = mode => encodeFrame([TYPE_MODE, 0x00, mode]);

export const scriptFrame = (script, idx, reply = true) => {
    const text = Array.from(new TextEncoder().encode(String(script)));
    return encodeFrame([
        TYPE_SCRIPT, reply ? 1 : 0, idx & 0xFF, (idx >> 8) & 0xFF,
        text.length & 0xFF, (text.length >> 8) & 0xFF, ...text
    ]);
};

// Splits a byte stream into payloads. Bytes outside valid frames (boot logs,
// print output) are skipped.
export class FrameParser {
    constructor () {
        this.buffer = [];
    }

    push (chunk) {
        for (const byte of chunk) this.buffer.push(byte);
        const frames = [];
        let start = 0;
        while (start + 4 <= this.buffer.length) {
            const b = this.buffer;
            if (b[start] !== HEAD || b[start + 1] !== ((HEAD + b[start + 2] + b[start + 3]) & 0xFF)) {
                start++;
                continue;
            }
            const length = b[start + 2] | (b[start + 3] << 8);
            if (length > MAX_PAYLOAD) {
                start++;
                continue;
            }
            const end = start + 4 + length + 2;
            if (end > b.length) break; // wait for the rest of the frame
            const payload = b.slice(start + 4, start + 4 + length);
            if (b[end - 1] === TAIL && b[end - 2] === sum(payload)) {
                frames.push(payload);
                start = end;
            } else {
                start++;
            }
        }
        this.buffer = this.buffer.slice(start);
        if (this.buffer.length > 65536) this.buffer = [];
        return frames;
    }
}

export const decodeScriptReply = payload => {
    if (payload[0] !== TYPE_SCRIPT || payload.length < 6) return null;
    const idx = payload[2] | (payload[3] << 8);
    const length = payload[4] | (payload[5] << 8);
    const text = new TextDecoder().decode(Uint8Array.from(payload.slice(6, 6 + length)));
    return {idx, text};
};

// Converts the Python literal the robot sends back ("{'ret': True}") into a JS value.
export const parseReturnValue = text => {
    const match = /['"]ret['"]\s*:\s*([\s\S]*?)\s*}\s*$/.exec(String(text));
    if (!match) return '';
    const raw = match[1];
    if (raw === 'True') return true;
    if (raw === 'False') return false;
    if (raw === 'None' || raw === '') return '';
    if (/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(raw)) return Number(raw);
    const quoted = /^(['"])([\s\S]*)\1$/.exec(raw);
    if (quoted) return quoted[2].replace(/\\(['"\\])/g, '$1');
    try {
        return JSON.stringify(JSON.parse(raw.replace(/'/g, '"')
            .replace(/\bTrue\b/g, 'true')
            .replace(/\bFalse\b/g, 'false')
            .replace(/\bNone\b/g, 'null')));
    } catch (error) {
        return raw;
    }
};

// ---------- Neuron protocol (Codey Rocky's live mode) ----------
// Frame: F0, device id, type, subtype, body..., sum(id..body) & 0x7F, F7.
// Every byte between F0 and F7 is 7-bit; numbers are packed in 7-bit groups.
// Learned from the robot's own answers and Makeblock's MIT-licensed
// neuron-engine; no source code copied.
const NEURON_HEAD = 0xF0;
const NEURON_TAIL = 0xF7;
export const NEURON_DISCOVER = [0xF0, 0xFF, 0x10, 0x00, 0x0F, 0xF7];
const sum7 = bytes => bytes.reduce((total, byte) => total + byte, 0) & 0x7F;

export const neuronFrame = (id, type, subtype, body = []) => {
    const inner = [id, type, subtype, ...body].map(byte => byte & 0xFF);
    return Uint8Array.from([NEURON_HEAD, ...inner, sum7(inner), NEURON_TAIL]);
};

// Signed 8-bit value as two 7-bit bytes, 16-bit value as three.
export const neuronByte = value => {
    const byte = Math.round(value) & 0xFF;
    return [byte & 0x7F, (byte >> 7) & 0x01];
};
export const neuronShort = value => {
    const word = Math.round(value) & 0xFFFF;
    return [word & 0x7F, (word >> 7) & 0x7F, (word >> 14) & 0x03];
};

// Picks Neuron frames (without F0, checksum and F7) out of a byte stream.
export class NeuronParser {
    constructor () {
        this.buffer = null;
    }

    push (chunk) {
        const frames = [];
        for (const byte of chunk) {
            if (byte === NEURON_HEAD) {
                this.buffer = [];
            } else if (byte === NEURON_TAIL && this.buffer) {
                const inner = this.buffer.slice(0, -1);
                if (inner.length >= 2 && this.buffer[this.buffer.length - 1] === sum7(inner)) frames.push(inner);
                this.buffer = null;
            } else if (this.buffer) {
                if (byte > 0x7F || this.buffer.length > 256) this.buffer = null;
                else this.buffer.push(byte);
            }
        }
        return frames;
    }
}

export const pyArgs = (...values) => values.map(value => {
    if (typeof value === 'number') {
        if (!Number.isFinite(value)) throw new Error(tr('The value must be a finite number.', 'El valor debe ser un número finito.', 'El valor ha de ser un nombre finit.'));
        return String(value);
    }
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    return JSON.stringify(String(value));
}).join(', ');

// ---------- Bluetooth: the same F3 frames over the robot's BLE serial service ----------
// Makeblock boards expose a serial-like GATT service (0xFFE1): one characteristic
// to write and one that notifies. The characteristics are picked by their
// properties, so a board that numbers them differently still works.
export const BLE_SERVICES = [0xFFE1, 0xFFE0];
export const BLE_NAME_PREFIXES = ['Makeblock', 'CyberPi', 'Codey', 'mBot'];
const BLE_CHUNK = 20;
const BLE_MAX_WRITE = 512;
const BLE_RETRY_DELAY = 60;
const BLE_BUSY = /in progress|busy/i;

const pickCharacteristics = async service => {
    const all = await service.getCharacteristics();
    const tx = all.find(c => c.properties && (c.properties.writeWithoutResponse || c.properties.write));
    const rx = all.find(c => c.properties && (c.properties.notify || c.properties.indicate));
    if (!tx || !rx) throw new Error(tr('The robot does not offer the Makeblock Bluetooth service.', 'El robot no ofrece el servicio Bluetooth de Makeblock.', 'El robot no ofereix el servei Bluetooth de Makeblock.'));
    return {tx, rx};
};

// Wraps a Bluetooth device in the same shape as a Web Serial port
// (open, readable, writable, close), so the transport does not change.
export class BluetoothSerialPort {
    constructor (device) {
        this.device = device;
        this.readable = null;
        this.writable = null;
    }

    async open () {
        const device = this.device;
        if (!device.gatt) throw new Error(tr('This Bluetooth device does not accept connections.', 'Este dispositivo Bluetooth no admite conexión.', 'Aquest dispositiu Bluetooth no admet connexió.'));
        const server = await device.gatt.connect();
        let service = null;
        for (const uuid of BLE_SERVICES) {
            try {
                service = await server.getPrimaryService(uuid);
                break;
            } catch (error) {
                // try the next one
            }
        }
        if (!service) {
            device.gatt.disconnect();
            throw new Error(tr('The robot does not offer the Makeblock Bluetooth service.', 'El robot no ofrece el servicio Bluetooth de Makeblock.', 'El robot no ofereix el servei Bluetooth de Makeblock.'));
        }
        const {tx, rx} = await pickCharacteristics(service);
        this.tx = tx;
        this.rx = rx;
        const short = uuid => String(uuid || '').slice(4, 8);
        this.description = `${device.name || ''} svc ${short(service.uuid)} tx ${short(tx.uuid)}` +
            `${tx.properties.writeWithoutResponse ? '(nr)' : '(r)'} rx ${short(rx.uuid)}`;
        let output = null;
        const finish = () => {
            if (!output) return;
            try {
                output.close();
            } catch (error) {
                // already closed
            }
            output = null;
        };
        this.onValue = event => {
            const view = event.target.value;
            if (output) output.enqueue(new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice());
        };
        this.onGone = finish;
        this.readable = new ReadableStream({
            start: controller => {
                output = controller;
            },
            cancel: finish
        });
        rx.addEventListener('characteristicvaluechanged', this.onValue);
        device.addEventListener('gattserverdisconnected', this.onGone);
        await rx.startNotifications();
        const write = tx.properties.writeWithoutResponse && tx.writeValueWithoutResponse ?
            chunk => tx.writeValueWithoutResponse(chunk) :
            chunk => (tx.writeValueWithResponse ? tx.writeValueWithResponse(chunk) : tx.writeValue(chunk));
        // A busy radio ("GATT operation already in progress") refuses a write now
        // and then; one more try a moment later almost always goes through.
        this.writeChunk = async chunk => {
            try {
                await write(chunk);
            } catch (error) {
                if (!device.gatt || !device.gatt.connected) throw error;
                await new Promise(resolve => setTimeout(resolve, BLE_RETRY_DELAY));
                await write(chunk);
            }
        };
        // The transport calls send() directly: a failed write then fails only that
        // block, while a write error inside a WritableStream would break the stream
        // for good and leave the robot deaf until it was switched off.
        this.writable = new WritableStream({write: data => this.send(data)});
    }

    async send (data) {
        const bytes = Uint8Array.from(data);
        // Some firmwares (Codey) read each Bluetooth write as one frame, so with
        // wholeFrames the frame goes in a single write when the link accepts it,
        // and in 20-byte pieces otherwise.
        if (this.wholeFrames && bytes.length > BLE_CHUNK && bytes.length <= BLE_MAX_WRITE) {
            try {
                await this.writeChunk(bytes);
                return;
            } catch (error) {
                // Only a size refusal moves to pieces for good. A busy radio must
                // not: Codey ignores frames that arrive split, so it would go deaf.
                if (!this.isLinked() || BLE_BUSY.test(String(error && error.message))) throw error;
                this.wholeFrames = false;
                if (this.onFallback) this.onFallback(error);
            }
        }
        for (let start = 0; start < bytes.length; start += BLE_CHUNK) {
            await this.writeChunk(bytes.slice(start, start + BLE_CHUNK));
        }
    }

    isLinked () {
        return Boolean(this.device && this.device.gatt && this.device.gatt.connected);
    }

    async close () {
        const device = this.device;
        if (this.rx) {
            this.rx.removeEventListener('characteristicvaluechanged', this.onValue);
            await this.rx.stopNotifications().catch(() => {});
        }
        if (this.onGone) {
            device.removeEventListener('gattserverdisconnected', this.onGone);
            this.onGone();
        }
        if (device.gatt && device.gatt.connected) device.gatt.disconnect();
        this.readable = null;
        this.writable = null;
    }
}

const requestPort = async kind => {
    if (kind === 'bluetooth') {
        if (typeof navigator === 'undefined' || !navigator.bluetooth) {
            throw new Error(tr('Web Bluetooth is not available. Use Chrome or Edge on HTTPS and turn on Bluetooth.', 'Web Bluetooth no está disponible. Usa Chrome o Edge en HTTPS y activa el Bluetooth.', 'Web Bluetooth no està disponible. Fes servir Chrome o Edge en HTTPS i activa el Bluetooth.'));
        }
        const device = await navigator.bluetooth.requestDevice({
            filters: [
                ...BLE_SERVICES.map(service => ({services: [service]})),
                ...BLE_NAME_PREFIXES.map(namePrefix => ({namePrefix}))
            ],
            optionalServices: BLE_SERVICES
        });
        return new BluetoothSerialPort(device);
    }
    if (typeof navigator === 'undefined' || !navigator.serial) {
        throw new Error(tr('Web Serial is not available. Use Chrome or Edge on HTTPS or localhost.', 'Web Serial no está disponible. Usa Chrome o Edge en HTTPS o localhost.', 'Web Serial no està disponible. Fes servir Chrome o Edge en HTTPS o localhost.'));
    }
    return navigator.serial.requestPort();
};

const usbBusyMessage = () => tr(
    'The USB port could not be opened. Usually another program is using it: close mBlock, mLink, ' +
        'the Arduino IDE and other tabs of this editor. Also check that you chose the robot\'s port ' +
        '(USB-SERIAL CH340 or CP210x), not a Bluetooth COM port, that the cable carries data and that ' +
        'the USB driver is installed. Unplug and plug the robot back in and try again.',
    'No se ha podido abrir el puerto USB. Normalmente es porque otro programa lo está usando: cierra mBlock, ' +
        'mLink, el Arduino IDE y otras pestañas de este editor. Comprueba también que has elegido el puerto ' +
        'del robot (USB-SERIAL CH340 o CP210x) y no un puerto COM de Bluetooth, que el cable transmite datos ' +
        'y que el driver USB está instalado. Desconecta y vuelve a conectar el robot y prueba de nuevo.',
    'No s’ha pogut obrir el port USB. Normalment és perquè un altre programa l’està fent servir: tanca mBlock, ' +
        'mLink, l’Arduino IDE i altres pestanyes d’aquest editor. Comprova també que has triat el port ' +
        'del robot (USB-SERIAL CH340 o CP210x) i no un port COM de Bluetooth, que el cable transmet dades ' +
        'i que el driver USB està instal·lat. Desconnecta i torna a connectar el robot i prova-ho de nou.');

// Opens a Web Serial port. A port left open by an earlier attempt in this tab is
// closed and opened again; a port that the system refuses (busy, just plugged
// in) gets one more try before a clear explanation replaces Chrome's message
// "Failed to open serial port".
export const openSerialPort = async (port, baudRate, retryDelay = 600) => {
    const open = () => port.open({baudRate});
    try {
        await open();
        return;
    } catch (error) {
        if (error && error.name === 'InvalidStateError') {
            // Already open (an earlier attempt did not finish): reopen it cleanly.
            await port.close().catch(() => {});
        } else {
            await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
    }
    try {
        await open();
    } catch (error) {
        const busy = new Error(usbBusyMessage());
        busy.cause = error;
        throw busy;
    }
};

export class MakeblockF3Transport {
    constructor (label, {
        probe = '',
        stop = '',
        baudRate = 115200,
        timeout = 3000,
        connectTimeout = 6000,
        probeInterval = 400,
        bleWholeFrames = false,
        discoveryFrames = [],
        acceptNeuron = false,
        liveMode = MODE_LIVE,
        restartOnLive = false,
        writeGap = 0,
        keepAlive = 3000,
        healthTimeout = 1500,
        failureLimit = 2
    } = {}) {
        this.label = label;
        // One probe script, or several tried in turn (the first answered wins).
        this.probes = (Array.isArray(probe) ? probe : [probe]).filter(Boolean);
        if (this.probes.length === 0) this.probes = ['1'];
        this.probeAnswered = '';
        this.bleWholeFrames = bleWholeFrames;
        // Extra frames sent with each live-mode request while probing, and whose
        // answers (any bytes outside F3 frames) are logged: used to learn which
        // other protocol a robot speaks (Codey: Neuron "who is there" broadcast).
        this.discoveryFrames = discoveryFrames.map(frame => Uint8Array.from(frame));
        // A robot that answers the Neuron broadcast counts as connected ('neuron' protocol).
        this.acceptNeuron = acceptNeuron;
        this.neuronParser = new NeuronParser();
        this.neuronDevices = [];
        this.protocol = 'f3';
        // Live-mode number: CyberPi uses 1. Codey uses 3 (as mBlock does), and
        // then restarts its firmware and sends a ready frame (08 ..) before it
        // takes scripts; resending the mode would restart it again.
        this.liveMode = liveMode;
        this.restartOnLive = restartOnLive;
        // Pause before each write (mBlock waits 100 ms between Codey frames).
        this.writeGap = writeGap;
        this.readyWaiter = null;
        this.readyDelay = 800;
        this.stopCode = stop;
        this.baudRate = baudRate;
        this.timeout = timeout;
        this.connectTimeout = connectTimeout;
        this.probeInterval = probeInterval;
        this.port = null;
        this.reader = null;
        this.ready = false;
        this.epoch = 0;
        this.idx = 0;
        this.queue = Promise.resolve();
        this.writes = Promise.resolve();
        this.pending = new Map();
        this.sleepers = new Set();
        this.parser = new FrameParser();
        this.lastError = '';
        this.keepAlive = keepAlive;
        this.healthTimeout = healthTimeout;
        this.failureLimit = failureLimit;
        this.failures = 0;
        this.lastSeen = 0;
        this.lastSent = 0;
        this.monitor = null;
        this.checking = null;
        this.recovering = null;
        // Changes on every connect and close, so late work from an old link is ignored.
        this.session = 0;
        this.connectionListeners = [];
        // Last exchanges with the robot, readable from a diagnostics block.
        this.history = [];
        this.received = [];
    }

    get probe () {
        return this.probes[0];
    }

    // Keeps the last few exchanges so a user without developer tools can report them.
    // Repeated lines (the same text apart from the frame number) are counted, not repeated.
    note (text, key = String(text).replace(/#\d+/g, '#')) {
        const time = new Date().toISOString()
            .slice(11, 19);
        const last = this.history[this.history.length - 1];
        if (last && last.key === key) {
            last.count++;
            last.time = time;
            return;
        }
        this.history.push({key, text, time, count: 1});
        if (this.history.length > 10) this.history.shift();
    }

    // Frames from the robot are kept apart so the probes cannot push them out.
    noteReceived (text) {
        const time = new Date().toISOString()
            .slice(11, 19);
        this.received.push(`${time} ${text}`);
        if (this.received.length > 6) this.received.shift();
    }

    // Logs incoming bytes that are not an F3 frame, such as Neuron frames (F0 … F7).
    noteRaw (chunk) {
        const bytes = Array.from(chunk);
        if (bytes.length === 0 || bytes[0] === 0xF3) return;
        const head = bytes.slice(0, 24).map(byte => byte.toString(16).padStart(2, '0'))
            .join(' ');
        this.noteReceived(`raw ${head}${bytes.length > 24 ? ' …' : ''}`);
    }

    // Answer to the Neuron broadcast: id, 0x10, type, subtype (one per module).
    handleNeuron (frame) {
        if (frame[1] !== 0x10 || frame.length < 4) return;
        const [id, , type, subtype] = frame;
        if (!this.neuronDevices.some(device => device.id === id)) this.neuronDevices.push({id, type, subtype});
    }

    neuronSummary () {
        const hex = byte => byte.toString(16).padStart(2, '0');
        return this.neuronDevices.map(device => `${hex(device.id)}=${hex(device.type)}/${hex(device.subtype)}`).join(', ');
    }

    // 7-bit number packing, here so extensions need only the transport.
    neuronByte (value) {
        return neuronByte(value);
    }

    neuronShort (value) {
        return neuronShort(value);
    }

    // Writes one Neuron frame right away (live motor commands must not wait behind slow blocks).
    sendNeuron (id, type, subtype, body = []) {
        const bytes = neuronFrame(id, type, subtype, body);
        if (!this.isConnected()) {
            return Promise.reject(new Error(tr('Connect the device with its connect button before running blocks.', 'Conecta explícitamente el dispositivo antes de ejecutar bloques.', 'Connecta explícitament el dispositiu abans d’executar blocs.')));
        }
        const hex = Array.from(bytes).map(byte => byte.toString(16).padStart(2, '0'))
            .join(' ');
        this.note(`-> neuron ${hex}`);
        return this.write(bytes);
    }

    diagnostics () {
        const sent = this.history.map(line => `${line.time} ${line.text}${line.count > 1 ? ` (×${line.count})` : ''}`);
        const got = this.received.length ? this.received.join('  |  ') : tr('nothing', 'nada', 'res');
        const neuron = this.neuronDevices.length ? `NEURON: ${this.neuronSummary()}  ||  ` : '';
        return `${neuron}${tr('RECEIVED', 'RECIBIDO', 'REBUT')}: ${got}  ||  ${sent.join('  |  ')}`;
    }

    // True only while the link is up and the robot keeps answering (see checkHealth).
    isConnected () {
        const port = this.port;
        return Boolean(this.ready && port && port.writable && (!port.isLinked || port.isLinked()));
    }

    // Calls fn(true|false) whenever the connection comes up or goes down,
    // including a Bluetooth drop or a robot that stopped answering.
    onConnectionChange (fn) {
        this.connectionListeners.push(fn);
        return () => {
            this.connectionListeners = this.connectionListeners.filter(other => other !== fn);
        };
    }

    setReady (ready) {
        if (this.ready === ready) return;
        this.ready = ready;
        if (ready) this.startMonitor();
        else this.stopMonitor();
        for (const fn of this.connectionListeners) {
            try {
                fn(ready);
            } catch (error) {
                // a listener must not break the connection
            }
        }
    }

    // Keeps the link in use and checks that the robot still answers: after a
    // few quiet seconds a small probe goes out. Two missed answers in a row
    // (probes or blocks) re-enter live mode; if the robot is still silent the
    // link is closed, so the connect button works again without switching the
    // robot off.
    startMonitor () {
        this.stopMonitor();
        this.failures = 0;
        this.lastSeen = Date.now();
        if (!this.keepAlive) return;
        this.monitor = setInterval(() => this.checkHealth(), Math.max(250, Math.floor(this.keepAlive / 2)));
        if (this.monitor && this.monitor.unref) this.monitor.unref();
    }

    stopMonitor () {
        if (this.monitor) clearInterval(this.monitor);
        this.monitor = null;
    }

    checkHealth () {
        if (!this.ready || this.checking || this.recovering || this.connecting || this.closing) return;
        if (!this.isConnected()) {
            this.lose(this.kind === 'bluetooth' ?
                tr('The robot has disconnected from Bluetooth.', 'El robot se ha desconectado del Bluetooth.', 'El robot s’ha desconnectat del Bluetooth.') :
                tr('The USB device has been disconnected.', 'El dispositivo USB se ha desconectado.', 'El dispositiu USB s’ha desconnectat.'));
            return;
        }
        if (Date.now() - Math.max(this.lastSeen, this.lastSent) < this.keepAlive) return;
        const session = this.session;
        this.checking = this.queue.then(async () => {
            if (session !== this.session || !this.ready) return;
            try {
                await this.send(this.probeAnswered || this.probe, {timeout: this.healthTimeout, quiet: true, key: 'keepalive'});
                this.failures = 0;
            } catch (error) {
                if (isTimeout(error)) this.missedAnswer();
            }
        }).finally(() => {
            this.checking = null;
        });
        this.queue = this.checking.catch(() => {});
    }

    // Counts a missed answer; enough of them in a row start a recovery.
    missedAnswer () {
        this.failures = (this.failures || 0) + 1;
        if (this.failures >= this.failureLimit && !this.recovering) this.recover();
    }

    recover () {
        const session = this.session;
        this.note(tr('robot not answering: live mode is switched on again', 'el robot no responde: se reactiva el modo en vivo', 'el robot no respon: es reactiva el mode en viu'));
        this.recovering = this.queue.then(async () => {
            if (session !== this.session || !this.ready) return;
            try {
                this.readySeen = false;
                await this.write(modeFrame(this.liveMode));
                if (this.restartOnLive) {
                    const ready = await this.readyFrame(this.connectTimeout);
                    if (ready) await new Promise(resolve => setTimeout(resolve, this.readyDelay));
                }
                let answered = false;
                for (let attempt = 0; attempt < 3 && !answered && session === this.session; attempt++) {
                    try {
                        await this.send(this.probeAnswered || this.probe, {timeout: this.healthTimeout, quiet: true, key: 'recover'});
                        answered = true;
                    } catch (error) {
                        if (!isTimeout(error)) throw error;
                    }
                }
                if (session !== this.session) return;
                if (!answered) throw new Error('silent');
                this.failures = 0;
                this.note(tr('robot answering again', 'el robot vuelve a responder', 'el robot torna a respondre'));
            } catch (error) {
                // A stop pressed meanwhile is not a lost robot: the next check decides.
                if (session === this.session && !error.cancelled) {
                    this.lose(tr('The robot stopped answering. Press its connect button again (no need to switch it off).',
                        'El robot ha dejado de responder. Pulsa otra vez su botón de conectar (no hace falta apagarlo).',
                        'El robot ha deixat de respondre. Torna a prémer el seu botó de connectar (no cal apagar-lo).'));
                }
            }
        }).finally(() => {
            this.recovering = null;
        });
        this.queue = this.recovering.catch(() => {});
    }

    lose (reason) {
        this.lastError = `${this.label}: ${reason}`;
        this.note(this.lastError);
        this.closePort().catch(() => {});
    }

    nextIdx () {
        this.idx = (this.idx % 0xFFFF) + 1;
        return this.idx;
    }

    // kind: 'usb' (Web Serial, default) or 'bluetooth' (Web Bluetooth).
    async connect (kind = 'usb') {
        if (this.isConnected()) return;
        if (this.connecting || this.closing) throw new Error(tr('Connection busy.', 'Conexión ocupada.', 'Connexió ocupada.'));
        this.connecting = true;
        const epoch = this.epoch;
        const bluetooth = kind === 'bluetooth';
        this.kind = bluetooth ? 'bluetooth' : 'usb';
        try {
            const selected = await requestPort(this.kind);
            if (epoch !== this.epoch) throw cancelled();
            this.port = selected;
            this.session++;
            if (bluetooth) {
                selected.wholeFrames = this.bleWholeFrames;
                selected.onFallback = error => this.note(`BLE: ${tr('single writes refused, using 20-byte pieces', 'escritura entera rechazada, se usan trozos de 20 bytes', 'escriptura sencera rebutjada, s’usen trossos de 20 bytes')} (${error.message})`);
            }
            await (bluetooth ? selected.open() : openSerialPort(selected, this.baudRate));
            if (!selected.readable || !selected.writable) {
                throw new Error(bluetooth ? tr('Bluetooth connection not available.', 'Conexión Bluetooth no disponible.', 'Connexió Bluetooth no disponible.') : tr('USB port not available.', 'Puerto USB no disponible.', 'Port USB no disponible.'));
            }
            this.parser = new FrameParser();
            this.history = [];
            this.received = [];
            this.probeAnswered = '';
            this.neuronParser = new NeuronParser();
            this.neuronDevices = [];
            this.protocol = 'f3';
            this.note(bluetooth ? `BLE ${selected.description || ''}${this.bleWholeFrames ? ' whole' : ''}`.trim() : 'USB');
            this.reader = selected.readable.getReader();
            this.readTask = this.readLoop(this.reader);
            // Ask for live mode, then ping until the firmware answers a script frame.
            this.readySeen = false;
            await this.write(modeFrame(this.liveMode));
            if (this.restartOnLive) await this.waitForReady(epoch);
            await this.waitForFirmware(epoch);
            if (this.stopCode && this.protocol === 'f3') await this.send(this.stopCode, {reply: false});
            this.lastError = '';
            this.setReady(true);
        } catch (error) {
            let reason = error.message;
            if (isTimeout(error)) {
                reason = bluetooth ?
                    tr('The robot does not answer by Bluetooth. Check that it is on and close, and that mBlock ' +
                        'is not connected to it.',
                    'El robot no responde por Bluetooth. Comprueba que está encendido y cerca, y que mBlock ' +
                        'no está conectado a él.',
                    'El robot no respon per Bluetooth. Comprova que està encès i a prop, i que mBlock ' +
                        'no hi està connectat.') :
                    tr('The robot does not answer. Check that it is on, that the USB cable carries data ' +
                        'and that mBlock or another tab is not using the port.',
                    'El robot no responde. Comprueba que está encendido, que el cable USB transmite datos ' +
                        'y que mBlock u otra pestaña no está usando el puerto.',
                    'El robot no respon. Comprova que està encès, que el cable USB transmet dades ' +
                        'i que mBlock o una altra pestanya no està fent servir el port.');
            }
            this.lastError = `${this.label}: ${reason}`;
            this.note(`${tr('CONNECTION FAILED', 'CONEXIÓN FALLIDA', 'CONNEXIÓ FALLIDA')}: ${reason}`);
            await this.closePort();
            throw new Error(this.lastError);
        } finally {
            this.connecting = false;
        }
    }

    // Robots that were running their own program (Codey's factory demo, for
    // example) can miss the first live-mode frame while they settle after the
    // link opens, so the mode switch is repeated every few probes. Bluetooth
    // gets more time than the cable.
    // After the live-mode switch Codey restarts and announces itself with a
    // ready frame (08 ..). Without it, the probes below still decide.
    readyFrame (timeout) {
        if (this.readySeen) return Promise.resolve(true);
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                this.readyWaiter = null;
                resolve(false);
            }, timeout);
            this.readyWaiter = () => {
                clearTimeout(timer);
                this.readyWaiter = null;
                resolve(true);
            };
        });
    }

    async waitForReady (epoch, timeout = 6000) {
        const ready = await this.readyFrame(timeout);
        if (epoch !== this.epoch) throw cancelled();
        this.note(ready ? tr('robot ready', 'robot listo', 'robot a punt') : tr('no ready frame, probing anyway', 'sin trama de listo, se sondea igualmente', 'sense trama de llest, se sondeja igualment'));
        // Give the restarted firmware a moment before the first script.
        if (ready) await new Promise(resolve => setTimeout(resolve, this.readyDelay));
    }

    async waitForFirmware (epoch) {
        const total = this.kind === 'bluetooth' ? Math.max(this.connectTimeout, 10000) : this.connectTimeout;
        const deadline = Date.now() + total;
        let lastError = timeoutError(tr('The robot did not answer in time.', 'El robot no respondió a tiempo.', 'El robot no ha respost a temps.'));
        let probes = 0;
        const neuronReady = () => {
            if (!this.acceptNeuron || this.neuronDevices.length === 0) return false;
            this.protocol = 'neuron';
            this.note(`Neuron: ${this.neuronSummary()}`);
            return true;
        };
        while (Date.now() < deadline) {
            if (epoch !== this.epoch) throw cancelled();
            if (neuronReady()) return;
            if (probes % 3 === 0) {
                if (probes > 0 && !this.restartOnLive) await this.write(modeFrame(this.liveMode));
                for (const frame of this.discoveryFrames) await this.write(frame);
            }
            probes++;
            const probe = this.probes[(probes - 1) % this.probes.length];
            try {
                await this.send(probe, {timeout: this.probeInterval, quiet: true});
                this.probeAnswered = probe;
                return;
            } catch (error) {
                if (!isTimeout(error)) throw error;
                lastError = error;
            }
        }
        if (neuronReady()) return;
        throw lastError;
    }

    async readLoop (reader) {
        try {
            while (this.reader === reader) {
                const {value, done} = await reader.read();
                if (done) break;
                if (this.discoveryFrames.length) {
                    this.noteRaw(value);
                    for (const frame of this.neuronParser.push(value)) this.handleNeuron(frame);
                }
                for (const payload of this.parser.push(value)) this.handlePayload(payload);
            }
            if (!this.closing) {
                throw new Error(this.kind === 'bluetooth' ?
                    tr('The robot has disconnected from Bluetooth.', 'El robot se ha desconectado del Bluetooth.', 'El robot s’ha desconnectat del Bluetooth.') :
                    tr('The USB device has been disconnected.', 'El dispositivo USB se ha desconectado.', 'El dispositiu USB s’ha desconnectat.'));
            }
        } catch (error) {
            if (!this.closing) {
                this.lastError = error.message;
                Promise.resolve().then(() => this.closePort())
                    .catch(() => {});
            }
        } finally {
            reader.releaseLock();
        }
    }

    handlePayload (payload) {
        this.lastSeen = Date.now();
        if (payload[0] === 0x08) {
            this.readySeen = true;
            if (this.readyWaiter) this.readyWaiter();
        }
        const reply = decodeScriptReply(payload);
        if (!reply) {
            const head = payload.slice(0, 12).map(byte => byte.toString(16).padStart(2, '0'))
                .join(' ');
            this.noteReceived(`[${head}${payload.length > 12 ? ' …' : ''}]`);
            return;
        }
        this.noteReceived(`#${reply.idx} ${reply.text.slice(0, 120)}`);
        const waiter = this.pending.get(reply.idx);
        if (waiter) waiter.resolve(reply.text);
    }

    write (bytes) {
        const operation = this.writes.then(async () => {
            if (this.writeGap) await new Promise(resolve => setTimeout(resolve, this.writeGap));
            const port = this.port;
            if (!port || !port.writable) throw new Error(tr('Connect the device first.', 'Conecta el dispositivo primero.', 'Connecta el dispositiu primer.'));
            // Bluetooth writes go straight to the radio; USB goes through the
            // port's stream. A slow write is not aborted: aborting would break
            // the stream for every later block.
            const writer = port.send ? null : port.writable.getWriter();
            let timer;
            this.lastSent = Date.now();
            try {
                await Promise.race([
                    writer ? writer.write(bytes) : port.send(bytes),
                    new Promise((resolve, reject) => {
                        timer = setTimeout(() => {
                            reject(new Error(tr('Sending to the robot did not finish in time.', 'El envío al robot no respondió a tiempo.', 'L’enviament al robot no ha respost a temps.')));
                        }, Math.max(this.timeout, 1000));
                    })
                ]);
            } finally {
                clearTimeout(timer);
                if (writer) writer.releaseLock();
            }
        });
        this.writes = operation.catch(() => {});
        return operation;
    }

    // Sends one script frame. With reply, resolves with the robot's raw answer text.
    // quiet: a connection probe, logged as one counted line without "no answer" lines.
    async send (script, {reply = true, timeout = this.timeout, quiet = false, key = 'probe'} = {}) {
        const idx = this.nextIdx();
        if (!reply) {
            this.note(`-> #${idx} ${script}`);
            await this.write(scriptFrame(script, idx, false));
            return '';
        }
        let timer;
        let expire;
        const answer = new Promise((resolve, reject) => {
            const finish = (error, text) => {
                clearTimeout(timer);
                this.pending.delete(idx);
                if (error) reject(error);
                else resolve(text);
            };
            this.pending.set(idx, {resolve: text => finish(null, text), reject: error => finish(error)});
            expire = () => finish((quiet ? null : this.note(`#${idx} ${tr('no answer', 'sin respuesta', 'sense resposta')}`)) || timeoutError(tr('The robot did not answer in time.', 'El robot no respondió a tiempo.', 'El robot no ha respost a temps.')));
        });
        answer.catch(() => {});
        if (quiet) this.note(`${key === 'probe' ? tr('probe', 'sondeo', 'sondeig') : key} -> ${key === 'probe' ? this.probes.join(' / ') : script}`, key);
        else this.note(`-> #${idx}? ${script}`);
        try {
            await this.write(scriptFrame(script, idx, true));
            // The wait for the answer starts once the frame is out (Codey spaces its writes).
            if (this.pending.has(idx)) timer = setTimeout(expire, timeout);
        } catch (error) {
            const waiter = this.pending.get(idx);
            if (waiter) waiter.reject(error);
        }
        return answer;
    }

    // Runs one block's script in order with the other blocks and returns its value.
    run (script, {timeout = this.timeout} = {}) {
        if (!this.isConnected()) {
            return Promise.reject(new Error(tr('Connect the device with its connect button before running blocks.', 'Conecta explícitamente el dispositivo antes de ejecutar bloques.', 'Connecta explícitament el dispositiu abans d’executar blocs.')));
        }
        const epoch = this.epoch;
        const operation = this.queue.then(async () => {
            if (epoch !== this.epoch) throw cancelled();
            try {
                const value = parseReturnValue(await this.send(script, {timeout}));
                this.failures = 0;
                return value;
            } catch (error) {
                if (epoch === this.epoch) this.lastError = error.message;
                // Started after this block leaves the queue, so the block fails at once.
                if (isTimeout(error)) Promise.resolve().then(() => this.missedAnswer());
                throw error;
            }
        });
        this.queue = operation.catch(() => {});
        return operation;
    }

    // Waits on the computer side; a stop or disconnect ends the wait early.
    wait (ms) {
        const epoch = this.epoch;
        return new Promise((resolve, reject) => {
            const sleeper = {
                cancel: () => {
                    clearTimeout(sleeper.timer);
                    this.sleepers.delete(sleeper);
                    reject(cancelled());
                }
            };
            sleeper.timer = setTimeout(() => {
                this.sleepers.delete(sleeper);
                if (epoch === this.epoch) resolve();
                else reject(cancelled());
            }, Math.max(0, ms));
            this.sleepers.add(sleeper);
        });
    }

    cancelAll () {
        this.epoch++;
        for (const waiter of [...this.pending.values()]) waiter.reject(cancelled());
        for (const sleeper of [...this.sleepers]) sleeper.cancel();
    }

    emergencyStop () {
        this.cancelAll();
        if (!this.port || this.connecting || this.closing || !this.stopCode) return Promise.resolve();
        // Bypass the block queue: the stop frame goes out right away.
        return this.send(this.stopCode, {reply: false}).catch(error => {
            this.lastError = error.message;
            throw error;
        });
    }

    async disconnect () {
        try {
            await this.emergencyStop();
        } finally {
            await this.closePort();
        }
    }

    async closePort () {
        if (this.closing) return this.closing;
        this.session++;
        this.setReady(false);
        this.cancelAll();
        const port = this.port;
        const reader = this.reader;
        this.port = null;
        this.reader = null;
        this.closing = Promise.resolve().then(async () => {
            if (reader) await reader.cancel().catch(() => {});
            if (this.readTask) await this.readTask;
            if (port) await port.close().catch(() => {});
        });
        try {
            await this.closing;
        } finally {
            this.closing = null;
        }
    }
}
