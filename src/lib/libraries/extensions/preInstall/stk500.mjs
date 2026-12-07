/* eslint-disable max-len */
// Loads a program into an Arduino UNO from the browser (Web Serial), talking
// to the board's bootloader with the STK500 v1 commands (the ones avrdude
// uses with «-c arduino»). Own code, written from Atmel's AVR061 application
// note. Works with the Optiboot bootloader of the UNO (115200 baud) and with
// the older 57600 baud bootloaders of clones.
import {tr} from './runtime-texts.mjs';

const OK = 0x10;
const INSYNC = 0x14;
const EOP = 0x20;
const PAGE = 128;
export const UNO_SIGNATURE = [0x1e, 0x95, 0x0f]; // ATmega328P
export const UNO_MAX_PROGRAM = 32256; // 32 KB minus the 512 byte bootloader

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Intel HEX text -> program bytes from address 0.
export const parseIntelHex = text => {
    const bytes = [];
    let base = 0;
    let end = 0;
    for (const raw of String(text).split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        if (line[0] !== ':') throw new Error('Intel HEX: bad line');
        const data = [];
        for (let i = 1; i < line.length; i += 2) data.push(parseInt(line.slice(i, i + 2), 16));
        const sum = data.reduce((a, b) => a + b, 0) & 0xff;
        if (sum !== 0 || data.some(Number.isNaN)) throw new Error('Intel HEX: bad checksum');
        const [count, hi, lo, type] = data;
        if (type === 0) {
            const address = base + ((hi << 8) | lo);
            for (let i = 0; i < count; i++) bytes[address + i] = data[4 + i];
            end = Math.max(end, address + count);
        } else if (type === 1) {
            break;
        } else if (type === 2) {
            base = ((data[4] << 8) | data[5]) << 4;
        } else if (type === 4) {
            base = ((data[4] << 8) | data[5]) << 16;
        }
    }
    const image = new Uint8Array(end);
    image.fill(0xff);
    bytes.forEach((value, index) => {
        if (typeof value === 'number') image[index] = value;
    });
    return image;
};

class ByteLink {
    constructor (port) {
        this.port = port;
        this.queue = [];
        this.wake = null;
        this.reader = port.readable.getReader();
        this.done = this.pump();
    }

    async pump () {
        try {
            for (;;) {
                const {value, done} = await this.reader.read();
                if (done) break;
                this.queue.push(...value);
                if (this.wake) this.wake();
            }
        } catch (error) {
            this.error = error;
        }
        if (this.wake) this.wake();
    }

    async write (bytes) {
        const writer = this.port.writable.getWriter();
        try {
            await writer.write(new Uint8Array(bytes));
        } finally {
            writer.releaseLock();
        }
    }

    async read (count, timeout) {
        const limit = Date.now() + timeout;
        while (this.queue.length < count) {
            const left = limit - Date.now();
            if (left <= 0 || this.error) return null;
            await new Promise(resolve => {
                const timer = setTimeout(resolve, left);
                this.wake = () => {
                    clearTimeout(timer);
                    resolve();
                };
            });
            this.wake = null;
        }
        return this.queue.splice(0, count);
    }

    drain () {
        this.queue.length = 0;
    }

    async close () {
        await this.reader.cancel().catch(() => {});
        await this.done;
        this.reader.releaseLock();
    }
}

const noAnswer = () => new Error(tr('The board does not answer. Check that it is an Arduino UNO, close other programs that use the port (Arduino IDE) and try again.',
    'La placa no responde. Comprueba que es una Arduino UNO, cierra otros programas que usen el puerto (Arduino IDE) y vuelve a probar.',
    'La placa no respon. Comprova que és una Arduino UNO, tanca altres programes que facin servir el port (Arduino IDE) i torna-ho a provar.'));

const command = async (link, bytes, answer = 0, timeout = 1000) => {
    await link.write([...bytes, EOP]);
    const reply = await link.read(answer + 2, timeout);
    if (!reply || reply[0] !== INSYNC || reply[reply.length - 1] !== OK) throw noAnswer();
    return reply.slice(1, -1);
};

// Resets the board (DTR/RTS pulse) and waits for the bootloader.
const sync = async (port, link) => {
    await port.setSignals({dataTerminalReady: false, requestToSend: false}).catch(() => {});
    await sleep(250);
    await port.setSignals({dataTerminalReady: true, requestToSend: true}).catch(() => {});
    await sleep(50);
    for (let attempt = 0; attempt < 8; attempt++) {
        link.drain();
        await link.write([0x30, EOP]); // STK_GET_SYNC
        const reply = await link.read(2, 200);
        if (reply && reply[0] === INSYNC && reply[1] === OK) {
            await sleep(20);
            link.drain();
            return true;
        }
    }
    return false;
};

const openAt = async (port, baudRate) => {
    await port.open({baudRate});
    return new ByteLink(port);
};

const closeLink = async (port, link) => {
    if (link) await link.close();
    await port.close().catch(() => {});
};

// Writes the program and reads it back. onProgress gets 0..1.
export const flashUno = async (port, image, {onProgress = () => {}, bauds = [115200, 57600]} = {}) => {
    if (image.length > UNO_MAX_PROGRAM) throw new Error('Program too big for an Arduino UNO');
    let link = null;
    try {
        let synced = false;
        for (const baud of bauds) {
            link = await openAt(port, baud);
            synced = await sync(port, link);
            if (synced) break;
            await closeLink(port, link);
            link = null;
        }
        if (!synced) throw noAnswer();
        const signature = await command(link, [0x75], 3); // STK_READ_SIGN
        if (signature.some((value, i) => value !== UNO_SIGNATURE[i])) {
            throw new Error(tr('This board is not an Arduino UNO (ATmega328P).', 'Esta placa no es una Arduino UNO (ATmega328P).', 'Aquesta placa no és una Arduino UNO (ATmega328P).'));
        }
        await command(link, [0x50]); // STK_ENTER_PROGMODE
        const pages = Math.ceil(image.length / PAGE);
        const pageAt = start => {
            const page = new Uint8Array(PAGE).fill(0xff);
            page.set(image.subarray(start, start + PAGE));
            return page;
        };
        const address = start => [0x55, (start >> 1) & 0xff, (start >> 9) & 0xff]; // STK_LOAD_ADDRESS (words)
        for (let i = 0; i < pages; i++) {
            const start = i * PAGE;
            await command(link, address(start));
            await command(link, [0x64, PAGE >> 8, PAGE & 0xff, 0x46, ...pageAt(start)], 0, 2000); // STK_PROG_PAGE flash
            onProgress((i + 1) / (pages * 2));
        }
        for (let i = 0; i < pages; i++) {
            const start = i * PAGE;
            await command(link, address(start));
            const data = await command(link, [0x74, PAGE >> 8, PAGE & 0xff, 0x46], PAGE, 2000); // STK_READ_PAGE
            const expected = pageAt(start);
            if (data.some((value, k) => value !== expected[k])) {
                throw new Error(tr('The program was not written correctly: try again.', 'El programa no se ha grabado bien: vuelve a probar.', 'El programa no s’ha gravat bé: torna-ho a provar.'));
            }
            onProgress((pages + i + 1) / (pages * 2));
        }
        await command(link, [0x51]); // STK_LEAVE_PROGMODE: the program starts
    } finally {
        await closeLink(port, link);
    }
};
