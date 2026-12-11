import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    connectableClass,
    connectionStateOf,
    updateConnectionDots
} from '../../src/lib/connection-dots.mjs';

// Minimal runtime with the scratch-vm peripheral registry.
const makeRuntime = () => ({
    peripheralExtensions: {},
    registerPeripheralExtension (id, extension) {
        this.peripheralExtensions[id] = extension;
    }
});

// Tiny DOM stand-in, enough for updateConnectionDots.
class FakeElement {
    constructor (className = '') {
        this.className = className;
        this.children = [];
        this.parentNode = null;
        this.attributes = {};
        this.title = '';
        this.ownerDocument = {createElement: () => new FakeElement()};
    }
    get firstChild () {
        return this.children[0] || null;
    }
    insertBefore (child, ref) {
        const index = ref ? this.children.indexOf(ref) : this.children.length;
        this.children.splice(index < 0 ? this.children.length : index, 0, child);
        child.parentNode = this;
    }
    appendChild (child) {
        this.insertBefore(child, null);
        return child;
    }
    removeChild (child) {
        this.children = this.children.filter(item => item !== child);
        child.parentNode = null;
    }
    setAttribute (name, value) {
        this.attributes[name] = value;
    }
    all () {
        return this.children.flatMap(child => [child, ...child.all()]);
    }
    querySelectorAll (selector) {
        const classes = selector.split('.').filter(Boolean);
        return this.all().filter(el => classes.every(name => el.className.split(/\s+/).includes(name)));
    }
    querySelector (selector) {
        return this.querySelectorAll(selector)[0] || null;
    }
}

const makeMenu = ids => {
    const root = new FakeElement('blocks');
    for (const id of ids) {
        const item = root.appendChild(new FakeElement(`scratchCategoryMenuItem scratchCategoryId-${id}`));
        item.appendChild(new FakeElement('scratchCategoryItemIcon'));
        item.appendChild(new FakeElement('scratchCategoryMenuItemLabel'));
    }
    return root;
};

const dotOf = (root, id) => {
    const item = root.querySelectorAll('scratchCategoryMenuItem')
        .find(el => el.className.includes(`scratchCategoryId-${id}`));
    return item.querySelector('.scratchCategoryMenuItemLabel').querySelector('.unifyConnectionDot');
};

class FakeRobot {
    constructor (runtime) {
        this.runtime = runtime;
        this.connected = false;
    }
    getInfo () {
        return {id: 'fakeRobot', name: 'Fake', blocks: []};
    }
    isConnected () {
        return this.connected;
    }
}

class NoDevice {
    getInfo () {
        return {id: 'noDevice', name: 'No device', blocks: []};
    }
}

test('extensions with isConnected() register as peripheral extensions', () => {
    const runtime = makeRuntime();
    const Robot = connectableClass(FakeRobot);
    const robot = new Robot(runtime);
    assert.ok(robot instanceof FakeRobot);
    assert.equal(robot.runtime, runtime);
    assert.equal(runtime.peripheralExtensions.fakeRobot, robot);
    assert.equal(connectionStateOf(runtime, 'fakeRobot'), false);
    robot.connected = true;
    assert.equal(connectionStateOf(runtime, 'fakeRobot'), true);
});

test('extensions without a device are left untouched', () => {
    assert.equal(connectableClass(NoDevice), NoDevice);
    assert.equal(connectionStateOf(makeRuntime(), 'noDevice'), null);
});

test('a reloaded extension replaces the previous instance', () => {
    const runtime = makeRuntime();
    const Robot = connectableClass(FakeRobot);
    new Robot(runtime); // eslint-disable-line no-new
    const second = new Robot(runtime);
    assert.equal(runtime.peripheralExtensions.fakeRobot, second);
});

test('isConnected() errors count as disconnected', () => {
    const runtime = makeRuntime();
    runtime.registerPeripheralExtension('broken', {
        isConnected () {
            throw new Error('boom');
        }
    });
    assert.equal(connectionStateOf(runtime, 'broken'), false);
});

test('category menu shows a red dot, then green when connected, and none for other categories', () => {
    const runtime = makeRuntime();
    const robot = new (connectableClass(FakeRobot))(runtime);
    const root = makeMenu(['motion', 'fakeRobot']);

    updateConnectionDots(root, runtime, 'es');
    assert.equal(dotOf(root, 'motion'), null);
    let dot = dotOf(root, 'fakeRobot');
    assert.match(dot.className, /is-disconnected/);
    assert.equal(dot.title, 'Desconectado');

    robot.connected = true;
    updateConnectionDots(root, runtime, 'ca');
    dot = dotOf(root, 'fakeRobot');
    assert.match(dot.className, /is-connected/);
    assert.equal(dot.title, 'Connectat');
    // Only one dot, placed before the name.
    const label = dot.parentNode;
    assert.equal(label.firstChild, dot);
    assert.equal(label.querySelectorAll('unifyConnectionDot').length, 1);

    delete runtime.peripheralExtensions.fakeRobot;
    updateConnectionDots(root, runtime, 'en');
    assert.equal(dotOf(root, 'fakeRobot'), null);
});

test('own robot and board extensions get a connection dot', async () => {
    const modules = [
        'makeblock-mbot2.mjs', 'makeblock-codey-rocky.mjs', 'microbit-cutebot.mjs',
        'microbit-wappsto.mjs', 'microbit-microshield.mjs', 'microbit-sensor-kit.mjs',
        'dash-robot.mjs', 'ed1-board.mjs', 'keyestudio-esp32.mjs', 'arduino-uno.mjs', 'edison-v3.mjs', 'lego-spike-prime.mjs',
        'bluebot.mjs', 'talebot-pro.mjs', 'unifiscratch-extra-hardware.mjs'
    ];
    const withDot = [];
    for (const name of modules) {
        const module = await import(`../../src/lib/libraries/extensions/preInstall/${name}`);
        const entries = module.entries || [{entry: module.entry, blockClass: module.blockClass}];
        for (const {entry, blockClass} of entries) {
            if (blockClass && connectableClass(blockClass) !== blockClass) withDot.push(entry.extensionId);
        }
    }
    assert.deepEqual(withDot.sort(), [
        'arduinoUno', 'blueBot', 'dashRobot', 'ed1Board', 'edisonV3', 'keyestudioEsp32', 'legoSpikePrime',
        'makeblockCodeyRocky', 'makeblockMbot2', 'microShield', 'microbitSensorKit', 'smartCutebot', 'taleBotPro', 'wappstoBit'
    ]);
});
