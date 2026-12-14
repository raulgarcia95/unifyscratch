import './spanish-locale.mjs';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {
    blockClass as Dash, DASH_COMMAND, DASH_SENSOR, DOT_SENSOR, movePayload, angleByte, decodeDotSensors
} from '../../src/lib/libraries/extensions/preInstall/dash-robot.mjs';
import {
    blockClass as Face, facePart, faceTilt, faceSize, partIndices
} from '../../src/lib/libraries/extensions/preInstall/face-sensing.mjs';
import {entries} from '../../src/lib/libraries/extensions/preInstall/unifiscratch-extra-hardware.mjs';
import {
    blockClass as Edison, encodeOrder, ORDER
} from '../../src/lib/libraries/extensions/preInstall/edison-v3.mjs';
import {
    SETUP_GUIDE_EVENT, cardLinksFor, guideFor, guideIds, guideLinksFor, guideOpensOnAdd, pickText
} from '../../src/lib/libraries/extensions/setup-guides.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));

// ---------- Dash: simulated Web Bluetooth peripheral ----------

class FakeCharacteristic extends EventTarget {
    constructor (uuid, device) {
        super();
        this.uuid = uuid;
        this.device = device;
    }
    async writeValueWithResponse (data) {
        if (this.device.hold) await this.device.hold;
        this.device.writes.push(Array.from(data));
    }
    async startNotifications () {
        this.device.notifying.push(this.uuid);
    }
    notify (bytes) {
        // Listeners read event.target.value, as in Web Bluetooth.
        this.value = new DataView(new Uint8Array(bytes).buffer);
        this.dispatchEvent(new Event('characteristicvaluechanged'));
    }
}

class FakeDash extends EventTarget {
    constructor ({dot = false} = {}) {
        super();
        this.writes = [];
        this.notifying = [];
        this.chars = {};
        [DASH_COMMAND, DOT_SENSOR].concat(dot ? [] : [DASH_SENSOR]).forEach(uuid => {
            this.chars[uuid] = new FakeCharacteristic(uuid, this);
        });
        const service = {getCharacteristic: async uuid => {
            if (!this.chars[uuid]) throw new Error('NotFoundError');
            return this.chars[uuid];
        }};
        this.gatt = {
            connected: false,
            connect: async () => { this.gatt.connected = true; return {getPrimaryService: async () => service}; },
            disconnect: () => { this.gatt.connected = false; }
        };
    }
    drop () {
        this.gatt.connected = false;
        this.dispatchEvent(new Event('gattserverdisconnected'));
    }
}

const dashFixture = options => {
    const device = new FakeDash(options);
    let requests = 0;
    Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {
        bluetooth: {requestDevice: async () => { requests++; return device; }}
    }});
    const runtime = new EventEmitter();
    const robot = new Dash(runtime);
    return {device, robot, runtime, requests: () => requests};
};

test('Dash move packet matches the community protocol (morseapi / dash_robot)', () => {
    // 100 mm in one second, as in morseapi move(100, 100).
    assert.deepEqual(movePayload({distanceMm: 100, seconds: 1}), [100, 0, 0, 0x03, 0xe8, 0, 0, 0x80]);
    // Backwards keeps the heading: last byte 0x81.
    assert.deepEqual(movePayload({distanceMm: -100, seconds: 1}), [0x9c, 0, 0, 0x03, 0xe8, 0x3f, 0, 0x81]);
    // 90 degrees = 157 centiradians; negative turns set 0xc0.
    assert.deepEqual(movePayload({degrees: 90, seconds: 0.75}), [0, 0, 0x9d, 0x02, 0xee, 0, 0, 0x80]);
    assert.deepEqual(movePayload({degrees: -90, seconds: 0.75}), [0, 0, 0x63, 0x02, 0xee, 0xc0, 0xc0, 0x80]);
    assert.equal(angleByte(-5), 0xfb);
    assert.throws(() => movePayload({distanceMm: 10, degrees: 10, seconds: 1}), /misma orden/);
});

test('Dash needs an explicit connection and never sends an unbounded drive', async () => {
    const {robot, device, requests} = dashFixture();
    await assert.rejects(robot.move({DIRECTION: 'forward', DISTANCE: 10, SPEED: 'fast'}), /explícitamente/);
    assert.equal(requests(), 0);
    await robot.connect();
    assert.equal(robot.isConnected(), true);
    assert.deepEqual(device.writes, [[0x02, 0, 0, 0]]);
    assert.deepEqual(device.notifying.sort(), [DASH_SENSOR, DOT_SENSOR].sort());
    // 1000 cm requested at 50 cm/s: capped to five seconds = 2500 mm.
    const moving = robot.move({DIRECTION: 'forward', DISTANCE: 1000, SPEED: 'fast'});
    await tick();
    const packet = device.writes.at(-1);
    assert.equal(packet[0], 0x23);
    const distance = packet[1] | (packet[6] << 8);
    const millis = (packet[4] << 8) | packet[5];
    assert.equal(distance, 2500);
    assert.equal(millis, 5000);
    assert.equal(device.writes.some(bytes => bytes[0] === 0x02 && bytes.slice(1).some(Boolean)), false);
    await robot.stop();
    await assert.rejects(moving, /cancelada/);
    await robot.disconnect();
});

test('Dash stop cancels queued commands and is sent last', async () => {
    const {robot, device} = dashFixture();
    await robot.connect();
    let release;
    device.hold = new Promise(resolve => { release = resolve; });
    // A slow write is in flight; a second command waits behind it.
    const first = robot.playSound({SOUND: 'hi'});
    await tick();
    const queued = robot.setLight({PART: 'front', COLOR: '#ff0000'});
    await tick();
    const stopping = robot.stop();
    device.hold = null;
    release();
    await first;
    await assert.rejects(queued, /cancelada/);
    await stopping;
    assert.deepEqual(device.writes.at(-1), [0x02, 0, 0, 0]);
    assert.equal(device.writes.some(bytes => bytes[0] === 0x03), false);
});

test('Dash project stop and Bluetooth loss end waiting blocks without reconnecting', async () => {
    const {robot, device, runtime, requests} = dashFixture();
    await robot.connect();
    const moving = robot.turn({SIDE: 'left', DEGREES: 360});
    await tick();
    runtime.emit('PROJECT_STOP_ALL');
    await assert.rejects(moving, /cancelada/);
    await tick();
    assert.deepEqual(device.writes.at(-1), [0x02, 0, 0, 0]);
    const again = robot.move({DIRECTION: 'backward', DISTANCE: 20, SPEED: 'slow'});
    await tick();
    device.drop();
    await assert.rejects(again, /cancelada/);
    assert.equal(robot.isConnected(), false);
    assert.match(robot.connectionError(), /desconectado/);
    await assert.rejects(robot.playSound({SOUND: 'hi'}), /explícitamente/);
    assert.equal(requests(), 1);
});

test('Dash decodes sensors and refuses motion on a Dot robot', async () => {
    const dot = new Array(20).fill(0);
    dot[8] = 0x10 | 0x40;
    dot[11] = 0x04 | 0x01;
    dot[7] = 77;
    assert.deepEqual(decodeDotSensors(dot), {
        buttonMain: true, button1: false, button2: true, button3: false, pickedUp: true, hit: true, micLevel: 77
    });
    const {robot, device} = dashFixture();
    await robot.connect();
    const dash = new Array(20).fill(0);
    dash[6] = 11;
    dash[7] = 22;
    dash[8] = 33;
    device.chars[DASH_SENSOR].notify(dash);
    device.chars[DOT_SENSOR].notify(dot);
    assert.equal(robot.proximity({SENSOR: 'left'}), 22);
    assert.equal(robot.proximity({SENSOR: 'rear'}), 33);
    assert.equal(robot.buttonPressed({BUTTON: '2'}), true);
    assert.equal(robot.pickedUp(), true);
    assert.equal(robot.soundLevel(), 77);
    await robot.disconnect();

    const {robot: dotRobot} = dashFixture({dot: true});
    await dotRobot.connect();
    assert.throws(() => dotRobot.move({DIRECTION: 'forward', DISTANCE: 10, SPEED: 'slow'}), /Dot/);
    await dotRobot.disconnect();
});

test('Dash rejects values outside its menus', async () => {
    const {robot} = dashFixture();
    await robot.connect();
    assert.throws(() => robot.move({DIRECTION: 'up', DISTANCE: 10}), /Dirección/);
    assert.throws(() => robot.turn({SIDE: 'up', DEGREES: 10}), /giro/);
    assert.throws(() => robot.setLight({PART: 'tail', COLOR: '#000000'}), /Luz/);
    assert.throws(() => robot.playSound({SOUND: '__proto__'}), /Sonido/);
    assert.throws(() => robot.move({DIRECTION: 'forward', DISTANCE: 'abc'}), /finito/);
    await robot.disconnect();
});

// ED1 tests live in ed1-microblocks.test.mjs.

// ---------- Face Sensing ----------

const fakeMesh = ({tilt = 0} = {}) => {
    const mesh = new Array(468).fill(null).map(() => [240, 180]);
    const radians = tilt * Math.PI / 180;
    const eye = (dx, index) => {
        mesh[index] = [240 + (dx * Math.cos(radians)), 150 + (dx * Math.sin(radians))];
    };
    // Unmirrored camera: the person's right eye (33/133) is on the image left.
    eye(-40, 33); eye(-20, 133); eye(40, 263); eye(20, 362);
    mesh[1] = [250, 190];
    mesh[234] = [180, 180];
    mesh[454] = [300, 180];
    return mesh;
};

test('Face Sensing maps keypoints to stage coordinates and sides', () => {
    const mesh = fakeMesh();
    assert.deepEqual(facePart(mesh, 'nose', false), {x: 10, y: -10});
    assert.deepEqual(facePart(mesh, 'leftEye', false), {x: 30, y: 30});
    assert.deepEqual(facePart(mesh, 'leftEye', true), {x: -30, y: 30});
    assert.deepEqual(partIndices('rightEar', false), [234]);
    assert.equal(facePart(mesh, 'constructor', false), null);
    assert.equal(faceTilt(mesh), 90);
    assert.equal(faceSize(mesh), 120);
    // Image y grows downward: the right-hand eye lower on screen = leaning right.
    assert.ok(faceTilt(fakeMesh({tilt: 20})) > 100);
    assert.ok(faceTilt(fakeMesh({tilt: -20})) < 80);
});

test('Face Sensing moves the sprite only while a face is visible', () => {
    const face = new Face(null);
    const target = {setXY (x, y) { this.pos = [x, y]; }, setDirection (d) { this.dir = d; }, setSize (s) { this.size = s; }};
    face.goToPart({PART: 'nose'}, {target});
    assert.equal(target.pos, undefined);
    assert.equal(face.faceDetected(), false);
    assert.match(face.status(), /Cámara no disponible/);
    face.mesh = fakeMesh();
    face.lastSeen = Date.now();
    face.goToPart({PART: 'nose'}, {target});
    assert.deepEqual(target.pos, [10, -10]);
    face.pointInTiltDirection({}, {target});
    assert.equal(target.dir, 90);
    face.setSizeToFace({}, {target});
    assert.equal(target.size, 120);
    assert.equal(face.partPosition({COORDINATE: 'y', PART: 'nose'}), -10);
    face.lastSeen = Date.now() - 5000;
    assert.equal(face.faceDetected(), false);
    assert.equal(face.size(), 0);
});

test('no robot or board remains as a disabled information card', () => {
    // The AI placeholders here are replaced by the working Stretch3 entries in stretch/index.js.
    const disabled = entries.filter(item => item.entry.disabled && item.entry.category !== 'ai')
        .map(item => item.entry.extensionId);
    assert.deepEqual(disabled, []);
});

// ---------- Edison V3: simulated WebUSB firmware running the bridge ----------

class FakeEdison {
    constructor ({bridge = true, bootloader = false, sensors = {}, acceptsPrograms = true, firmware = 'v1.5.0'} = {}) {
        this.acceptsPrograms = acceptsPrograms;
        this.firmware = firmware;
        this.expecting = null;
        this.programs = [];
        this.opened = false;
        this.configuration = null;
        this.bridge = bridge;
        this.bootloader = bootloader;
        this.sensors = sensors;
        this.running = false;
        this.usbValue = 0;
        this.lastOrder = 0;
        this.log = [];
        this.inbox = [];
        this.readers = [];
        this.hold = false;
    }
    async open () { this.opened = true; }
    async close () { this.opened = false; this.readers.splice(0).forEach(r => r.reject(new Error('closed'))); }
    async selectConfiguration () { this.configuration = {configurationValue: 1}; }
    async claimInterface () {}
    push (bytes) {
        const data = new DataView(new Uint8Array(bytes).buffer);
        const reader = this.readers.shift();
        if (reader) reader.resolve({status: 'ok', data});
        else this.inbox.push(data);
    }
    transferIn () {
        if (this.inbox.length) return Promise.resolve({status: 'ok', data: this.inbox.shift()});
        return new Promise((resolve, reject) => this.readers.push({resolve, reject}));
    }
    async transferOut (endpoint, packet) {
        assert.equal(endpoint, 1);
        // After a 0x14 header, the next transfer is the whole program.
        if (this.expecting) {
            const {size, sum} = this.expecting;
            this.expecting = null;
            const program = Uint8Array.from(packet);
            let check = 0;
            program.forEach((byte, index) => {
                check ^= index % 2 === 0 ? byte : byte << 8;
            });
            const ok = this.acceptsPrograms && program.length === size && check === sum;
            this.log.push(['program', program.length]);
            if (ok) {
                this.programs.push(program);
                this.bridge = true; // in this simulation any stored program is the bridge
            }
            this.push([0x58, 0x14, ok ? 1 : 0, 0, 0, 0, 0, 0]);
            return;
        }
        const [header, code] = packet;
        assert.equal(header, 0x58);
        assert.equal(packet.length, 8);
        if (code === 0x14) {
            this.log.push([0x14]);
            this.expecting = {size: packet[2] + (packet[3] << 8), sum: packet[5] + (packet[6] << 8)};
            this.push([0x58, 0x14, 0, 0, 0, 0, 0, 0]);
            return;
        }
        this.log.push(code === 0x17 ? ['data', new DataView(packet.buffer).getInt32(2, true)] : [code]);
        if (code === 0x10) {
            const boot = 'v1.2.0';
            const app = this.firmware;
            const field = text => [...text].map(c => c.charCodeAt(0)).concat(Array(8 - text.length).fill(0));
            this.push([0x58, 0x10, this.bootloader ? 0 : 2, 8, ...field(boot), ...field(app)]);
            return;
        }
        this.push([0x58, code, 1, 0, 0, 0, 0, 0]);
        if (code === 0x15) this.running = this.bridge;
        if (code === 0x16) {
            this.running = false;
            this.motorsStoppedBy = 'firmware';
        }
        if (code === 0x17) {
            this.usbValue = new DataView(packet.buffer).getInt32(2, true);
            if (this.running) setImmediate(() => this.step());
        }
    }
    // Same decoding as unifyscratch-puente-edison-v3.py.
    step () {
        const data = this.usbValue;
        const order = Math.floor(data / 4096);
        if (!this.running || data <= 0 || order === this.lastOrder || this.hold) return;
        this.lastOrder = order;
        const rest = data - (order * 4096);
        const command = Math.floor(rest / 256);
        const value = rest - (command * 256);
        this.executed = [...(this.executed || []), [command, value]];
        let result = 0;
        if (command === 7) result = this.sensors[value] || 0;
        if (command === 9) result = 3001;
        this.push([0x58, 0x18, ...new Uint8Array(new Int32Array([(order * 4096) + result]).buffer)]);
    }
}

const edisonFixture = options => {
    const device = new FakeEdison(options);
    let requests = 0;
    Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {
        usb: {requestDevice: async ({filters}) => {
            requests++;
            assert.deepEqual(filters, [{vendorId: 0x16d0, productId: 0x1207}]);
            return device;
        }}
    }});
    const runtime = new EventEmitter();
    const robot = new Edison(runtime);
    return {device, robot, runtime, requests: () => requests};
};

test('Edison card links to the bridge program and the help block opens the guide', async () => {
    const {access} = await import('node:fs/promises');
    const [guideLink, bridge] = cardLinksFor('edisonV3', 'es');
    await access(new URL(`../../${bridge.href}`, import.meta.url));
    assert.equal(bridge.download, 'unifyscratch-puente-edison-v3.py');
    assert.equal(bridge.text, 'Descargar programa puente');
    assert.equal(guideLink.guideId, 'edisonV3');
    const opened = [];
    const target = new EventTarget();
    target.addEventListener(SETUP_GUIDE_EVENT, event => opened.push(event.detail.id));
    Object.defineProperty(globalThis, 'window', {configurable: true, value: target});
    try {
        new Edison(new EventEmitter()).showHelp();
    } finally {
        delete globalThis.window;
    }
    assert.deepEqual(opened, ['edisonV3']);
});

test('Arduino behaves like the original: no guide on add, help opens its own page', () => {
    assert.equal(guideFor('xcxArduino'), null);
    assert.equal(guideOpensOnAdd('xcxArduino'), false);
});

test('every extension that needs preparation has a complete guide in three languages', () => {
    const required = [
        'edisonV3', 'ed1Board', 'keyestudioEsp32', 'microShield', 'wappstoBit', 'smartCutebot',
        'makeblockCodeyRocky', 'makeblockMbot2', 'microbitMore', 'spikeessential', 'legoble',
        'poweredup', 'legoremote', 'controlplus', 'duplotrain', 'legomario', 'legoluigi', 'legopeach',
        'ev3', 'boost', 'wedo2', 'gdxfor', 'legoSpikePrime', 'blueBot', 'arduinoUno', 'taleBotPro'
    ];
    // Extensions that send data outside the browser show a privacy notice instead.
    const privacy = ['chatgpt2scratch', 'gai', 'speech2scratch'];
    assert.deepEqual(guideIds().sort(), [...required, ...privacy].sort());
    const translated = text => assert.ok(
        Array.isArray(text) && text.length === 3 && text.every(item => typeof item === 'string' && item.length > 0),
        JSON.stringify(text)
    );
    required.forEach(id => {
        const guide = guideFor(id);
        translated(guide.intro);
        if (guide.note) translated(guide.note);
        if (guide.warning) translated(guide.warning);
        guide.actions.forEach(action => translated(action.label));
        assert.ok(guide.sections.length === 2, id);
        guide.sections.forEach(section => {
            translated(section.title);
            assert.ok(section.steps.length > 0, id);
            section.steps.forEach(translated);
        });
        ['en', 'es', 'ca', 'es-419', 'fr'].forEach(locale => {
            const links = cardLinksFor(id, locale, 'https://example.org/help');
            assert.ok(links.length >= 2, id);
            links.forEach(link => assert.equal(typeof link.text, 'string'));
            assert.equal(links[0].guideId, id);
            // The card repeats exactly the links of the guide, with the same labels.
            assert.deepEqual(links.slice(1), guideLinksFor(id, locale, 'https://example.org/help'));
        });
    });
    privacy.forEach(id => {
        const guide = guideFor(id);
        translated(guide.warning);
        translated(guide.intro);
        translated(guide.note);
        translated(guide.linkText);
        assert.ok(guideOpensOnAdd(id), id);
        guide.sections.forEach(section => section.steps.forEach(translated));
        assert.equal(cardLinksFor(id, 'es')[0].text, 'Datos y privacidad');
    });
    // Robots that work without preparation get no extra card links, and inherited keys are not guides.
    assert.deepEqual(cardLinksFor('dashRobot', 'es'), []);
    assert.deepEqual(cardLinksFor('dashRobot', 'es', 'https://example.org/dash').map(link => link.text), ['Más información']);
    // The sensor kit uses the micro:shield board, so its card opens that guide.
    assert.equal(cardLinksFor('microbitSensorKit', 'es')[0].guideId, 'microShield');
    assert.equal(guideFor('constructor'), null);
    assert.equal(pickText(['a', 'b', 'c'], 'ca-ES'), 'c');
    assert.equal(pickText(['a', 'b', 'c'], 'fr'), 'a');
    // LEGO BLE hubs, WeDo, BOOST and Force and Acceleration use the browser's Bluetooth:
    // no Scratch Link requirement and no guide popping up when added. EV3 (Bluetooth
    // Classic) still needs Scratch Link.
    ['spikeessential', 'legoble', 'poweredup', 'legoremote', 'controlplus', 'duplotrain',
        'legomario', 'legoluigi', 'legopeach', 'boost', 'wedo2', 'gdxfor'].forEach(id => {
        assert.equal(guideOpensOnAdd(id), false, id);
        assert.doesNotMatch(pickText(guideFor(id).intro, 'es'), /Scratch Link/, id);
        const [info] = cardLinksFor(id, 'es');
        assert.equal(info.guideId, id);
        assert.match(info.text, /Chrome o Edge/);
    });
    assert.equal(guideOpensOnAdd('ev3'), true);
    assert.equal(cardLinksFor('ev3', 'es')[1].text, 'Descargar Scratch Link');
    assert.equal(guideOpensOnAdd('edisonV3'), true);
    // Guides give plain instructions: no "not tested on real hardware" disclaimers.
    guideIds().forEach(id => {
        const text = JSON.stringify(guideFor(id));
        assert.doesNotMatch(text, /not (yet )?(been )?tested|sin probar|no se ha probado|sense provar|no s’ha provat|unconfirmed/i, id);
    });
});

test('Edison order numbers fit EdPy integers', () => {
    assert.equal(encodeOrder(1, ORDER.forward, 30), 4096 + 256 + 30);
    assert.equal(encodeOrder(7, 15, 255), 32767);
    assert.throws(() => encodeOrder(8, 1, 1), /Identificador/);
    assert.throws(() => encodeOrder(1, 1, 256), /rango/);
});

test('Edison connects only after the bridge answers, clearing stale orders first', async () => {
    const {robot, device, requests} = edisonFixture();
    await assert.rejects(robot.beep(), /explícitamente/);
    assert.equal(requests(), 0);
    await robot.connect();
    assert.equal(robot.isConnected(), true);
    // version, clear USB value, run program, then ping.
    assert.deepEqual(device.log.slice(0, 3), [[0x10], ['data', 0], [0x15]]);
    assert.deepEqual(device.executed, [[ORDER.ping, 0]]);
    await robot.disconnect();
    assert.equal(device.log.at(-1)[0], 0x16);
    assert.equal(device.opened, false);

    // A robot without the bridge that refuses programs: the connection fails with a clear message.
    const {robot: noBridge} = edisonFixture({bridge: false, acceptsPrograms: false});
    noBridge.link.pingTimeout = 50;
    await assert.rejects(Promise.race([noBridge.connect(), new Promise((r, j) => setTimeout(() => j(new Error('slow')), 5000))]), /no ha aceptado/);
    assert.equal(noBridge.isConnected(), false);

    const {robot: boot} = edisonFixture({bootloader: true});
    await assert.rejects(boot.connect(), /actualización/);
});

test('Edison live by USB: no wheel orders (they would never finish), LEDs and sensors answer', async () => {
    const {robot, device} = edisonFixture({sensors: {1: 3, 2: 1, 3: 812, 5: 2, 6: 0}});
    await robot.connect();
    // With the USB cable in, Edison's wheels do not turn: the blocks explain it at once.
    await robot.move({DIRECTION: 'backward', DISTANCE: 500});
    await robot.turn({SIDE: 'left', DEGREES: 1000});
    assert.match(robot.connectionError(), /cable USB.*programar Edison/);
    await robot.setLeds({LEFT: 'off', RIGHT: 'on'});
    assert.deepEqual(device.executed.slice(1), [[ORDER.leds, 2]]);
    assert.equal(await robot.obstacle({WHERE: 'ahead'}), true);
    assert.equal(await robot.obstacle({WHERE: 'left'}), false);
    assert.equal(await robot.onBlack(), true);
    assert.equal(await robot.lightLevel({SIDE: 'left'}), 812);
    assert.equal(await robot.buttonPressed({BUTTON: 'round'}), true);
    assert.equal(await robot.clap(), false);
    assert.throws(() => robot.move({DIRECTION: '__proto__', DISTANCE: 1}), /Dirección/);
    assert.throws(() => robot.setLeds({LEFT: 'constructor', RIGHT: 'on'}), /LED/);
    await robot.disconnect();
});

test('Edison red flag stops the program in firmware and re-arms the bridge without replaying orders', async () => {
    const {robot, device, runtime} = edisonFixture();
    await robot.connect();
    device.hold = true; // the robot is still busy
    const moving = robot.beep();
    await tick();
    runtime.emit('PROJECT_STOP_ALL');
    await assert.rejects(moving, /cancelada/);
    await robot.link.queue;
    assert.equal(device.motorsStoppedBy, 'firmware');
    const afterStop = device.log.slice(device.log.findIndex(entry => entry[0] === 0x16));
    assert.deepEqual(afterStop.slice(0, 3), [[0x16], ['data', 0], [0x15]]);
    device.hold = false;
    // The order cut off by the stop is not executed when the bridge restarts.
    assert.equal(device.executed.some(([code]) => code === ORDER.beep), false);
    await robot.beep();
    assert.deepEqual(device.executed.at(-1), [ORDER.beep, 0]);
    await robot.disconnect();
});

test('Edison square-button stop and USB loss require an explicit reconnection', async () => {
    const {robot, device, requests} = edisonFixture();
    await robot.connect();
    robot.link.stoppedAt = 0;
    device.push([0x58, 0x19, 3, 2]);
    await tick();
    assert.equal(robot.isConnected(), false);
    assert.match(robot.connectionError(), /cuadrado/);
    await robot.connect();
    device.readers.splice(0).forEach(reader => reader.reject(new Error('USB removed')));
    await tick();
    assert.equal(robot.isConnected(), false);
    assert.match(robot.connectionError(), /USB/);
    await assert.rejects(robot.beep(), /explícitamente/);
    // After the square button the robot was still open, so no new picker.
    assert.equal(requests(), 1);
});

// ---------- Edison V3: blocks to EdPy for running without the cable ----------

// Minimal block graph in the VM's format: one script under the green flag.
const edisonScript = list => {
    const blocks = {};
    let n = 0;
    const add = (opcode, extra = {}) => {
        const id = `b${++n}`;
        blocks[id] = {id, opcode, next: null, parent: null, topLevel: false, inputs: {}, fields: {}, ...extra};
        return id;
    };
    const number = value => add('math_number', {fields: {NUM: {name: 'NUM', value}}, shadow: true});
    const menu = (name, value) => add(`edisonV3_menu_${name}`, {fields: {[name]: {name, value}}, shadow: true});
    const input = (name, id) => ({name, block: id, shadow: id});
    const helpers = {add, number, menu, input, blocks};
    const hat = add('event_whenflagclicked', {topLevel: true});
    let previous = hat;
    list(helpers).forEach(id => {
        blocks[previous].next = id;
        blocks[id].parent = previous;
        previous = id;
    });
    return blocks;
};

test('Edison green flag script becomes an EdPy program with drives, loops and sensors', async () => {
    const {scratchToEdPy} = await import('../../src/lib/libraries/extensions/preInstall/edison-edpy.mjs');
    const blocks = edisonScript(({add, number, menu, input}) => {
        const obstacle = add('edisonV3_obstacle', {inputs: {WHERE: input('WHERE', menu('obstacles', 'ahead'))}});
        const turn = add('edisonV3_turn', {inputs: {SIDE: input('SIDE', menu('sides', 'left')), DEGREES: input('DEGREES', number('90'))}});
        const move = add('edisonV3_move', {inputs: {DIRECTION: input('DIRECTION', menu('directions', 'forward')), DISTANCE: input('DISTANCE', number('-20'))}});
        const ifElse = add('control_if_else', {inputs: {CONDITION: {name: 'CONDITION', block: obstacle, shadow: null},
            SUBSTACK: {name: 'SUBSTACK', block: turn, shadow: null}, SUBSTACK2: {name: 'SUBSTACK2', block: move, shadow: null}}});
        const forever = add('control_forever', {inputs: {SUBSTACK: {name: 'SUBSTACK', block: ifElse, shadow: null}}});
        return [
            add('edisonV3_connect'),
            add('edisonV3_setLeds', {inputs: {LEFT: input('LEFT', menu('onOff', 'on')), RIGHT: input('RIGHT', menu('onOff', 'off'))}}),
            add('control_wait', {inputs: {DURATION: input('DURATION', number('1.5'))}}),
            add('edisonV3_beep'),
            forever
        ];
    });
    const {code, problems} = scratchToEdPy(blocks);
    assert.deepEqual(problems, []);
    const lines = code.split('\n');
    assert.equal(lines.filter(line => line === 'import Ed').length, 1);
    assert.ok(lines.includes('Ed.EdisonVersion = Ed.V3'));
    assert.ok(lines.includes('Ed.DistanceUnits = Ed.CM'));
    assert.ok(lines.includes('Ed.ObstacleDetectionBeam(Ed.ON)'));
    const body = lines.slice(lines.indexOf('Ed.LeftLed(Ed.ON)'));
    assert.deepEqual(body.filter(Boolean), [
        'Ed.LeftLed(Ed.ON)',
        'Ed.RightLed(Ed.OFF)',
        'Ed.TimeWait(1500, Ed.TIME_MILLISECONDS)',
        'Ed.PlayBeep()',
        'while True:',
        '    if (Ed.ReadObstacleDetection() == Ed.OBSTACLE_AHEAD):',
        '        Ed.Drive(Ed.SPIN_LEFT, Ed.SPEED_5, 90)',
        '    else:',
        // A negative distance drives the other way.
        '        Ed.Drive(Ed.BACKWARD, Ed.SPEED_5, 20)'
    ]);
});

test('Edison program uses variables and reports blocks it cannot convert', async () => {
    const {scratchToEdPy} = await import('../../src/lib/libraries/extensions/preInstall/edison-edpy.mjs');
    const variable = {VARIABLE: {name: 'VARIABLE', id: 'v1', value: 'vueltas'}};
    const blocks = edisonScript(({add, number, input}) => {
        const read = add('data_variable', {fields: variable});
        const sum = add('operator_add', {inputs: {NUM1: {name: 'NUM1', block: read, shadow: null}, NUM2: input('NUM2', number('2'))}});
        return [
            add('data_setvariableto', {fields: variable, inputs: {VALUE: input('VALUE', number('3'))}}),
            add('control_repeat', {inputs: {TIMES: {name: 'TIMES', block: sum, shadow: null}}})
        ];
    });
    const ok = scratchToEdPy(blocks);
    assert.deepEqual(ok.problems, []);
    assert.match(ok.code, /^var1 = 0 {2}# vueltas$/m);
    assert.match(ok.code, /^var1 = 3$/m);
    assert.match(ok.code, /^for i0 in range\(\(var1 \+ 2\)\):\n {4}Ed\.TimeWait\(10, Ed\.TIME_MILLISECONDS\)$/m);

    const bad = edisonScript(({add}) => [add('looks_say'), add('edisonV3_beep')]);
    const result = scratchToEdPy(bad);
    assert.equal(result.code, '');
    assert.match(result.problems[0], /«looks_say»/);
    assert.match(scratchToEdPy({}).problems[0], /bandera verde/);
    const reporterInMenu = edisonScript(({add, number, input}) => [
        add('edisonV3_move', {inputs: {DIRECTION: {name: 'DIRECTION', block: number('1'), shadow: null}, DISTANCE: input('DISTANCE', number('5'))}})
    ]);
    assert.match(scratchToEdPy(reporterInMenu).problems[0], /menú/);
});

test('Edison «program» button opens the program window with the sprite\'s code', () => {
    const blocks = edisonScript(({add}) => [add('edisonV3_beep')]);
    const opened = [];
    const target = new EventTarget();
    target.addEventListener(SETUP_GUIDE_EVENT, event => opened.push(event.detail));
    Object.defineProperty(globalThis, 'window', {configurable: true, value: target});
    try {
        const robot = new Edison(new EventEmitter());
        robot.programRobot({}, {target: {blocks: {_blocks: blocks}}});
    } finally {
        delete globalThis.window;
    }
    assert.equal(opened.length, 1);
    assert.equal(opened[0].id, 'edisonV3Program');
    assert.deepEqual(opened[0].program.problems, []);
    assert.match(opened[0].program.code, /^Ed\.PlayBeep\(\)$/m);
});

test('Edison without the bridge gets it loaded by Unifyscratch, as Microbric\'s compiler would make it', async () => {
    const {robot, device} = edisonFixture({bridge: false});
    robot.link.pingTimeout = 50;
    await robot.connect();
    assert.equal(robot.isConnected(), true);
    assert.equal(device.programs.length, 1);
    // Same bytes as the official compiler service answered for the bridge.
    const official = readFileSync(new URL('../fixtures/edison-mpy/puente.microbric', import.meta.url));
    assert.equal(Buffer.from(device.programs[0]).toString('hex'), official.toString('hex'));
    // Stop, header, program; then the bridge is started and answers.
    const upload = device.log.findIndex(entry => entry[0] === 0x14);
    assert.deepEqual(device.log.slice(upload - 1, upload + 2), [[0x16], [0x14], ['program', official.length]]);
    await robot.beep();
    assert.deepEqual(device.executed.at(-1), [ORDER.beep, 0]);
    await robot.disconnect();
});

test('Edison bridge source in the extension is the published bridge file', async () => {
    const {BRIDGE_SOURCE} = await import('../../src/lib/libraries/extensions/preInstall/edison-bridge-source.mjs');
    assert.equal(BRIDGE_SOURCE, readFileSync(new URL('../../static/extensions/edison/unifyscratch-puente-edison-v3.py', import.meta.url), 'utf8'));
});

test('Edison «program» window loads the blocks on the robot over USB and frees the cable', async () => {
    const {programHeader, programChecksum, edisonProgramBytes} = await import('../../src/lib/libraries/extensions/preInstall/edison-v3.mjs');
    assert.equal(programChecksum([0x01, 0x02, 0x03]), 0x0201 ^ 0x03);
    assert.deepEqual([...programHeader(Uint8Array.from([1, 2, 3]))], [0x58, 0x14, 3, 0, 0, 0x02, 0x02, 0]);
    const blocks = edisonScript(({add}) => [add('edisonV3_beep')]);
    const opened = [];
    const target = new EventTarget();
    target.addEventListener(SETUP_GUIDE_EVENT, event => opened.push(event.detail));
    Object.defineProperty(globalThis, 'window', {configurable: true, value: target});
    const {robot, device} = edisonFixture();
    try {
        robot.programRobot({}, {target: {blocks: {_blocks: blocks}}});
    } finally {
        delete globalThis.window;
    }
    const {program} = opened[0];
    assert.equal(typeof program.upload, 'function');
    const size = await program.upload();
    assert.equal(device.programs.length, 1);
    assert.equal(size, device.programs[0].length);
    assert.deepEqual([...device.programs[0]], [...edisonProgramBytes(program.code)]);
    // The robot is released so it can be unplugged, and the live link is off.
    assert.equal(device.opened, false);
    assert.equal(robot.isConnected(), false);
    // An older firmware gets every name written in full.
    const {device: old, robot: oldRobot} = edisonFixture({firmware: 'v1.4.0'});
    await oldRobot.link.uploadProgram(program.code);
    assert.ok(Buffer.from(old.programs[0]).toString('latin1').includes('PlayBeep\0'));
    // A program the robot refuses gives a message.
    const {robot: refusing} = edisonFixture({acceptsPrograms: false});
    await assert.rejects(refusing.link.uploadProgram(program.code), /no ha aceptado/);
});
