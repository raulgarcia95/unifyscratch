// Connection dot in the block category menu (left of the palette).
//
// Every extension that talks to a device (robots, boards, LEGO, micro:bit,
// Arduino...) is registered in the VM as a "peripheral extension", so
// runtime.getPeripheralIsConnected(id) tells whether its device is linked.
// Next to the name of each such category we show a small dot: green when the
// device is connected, red when it is not. The dots are refreshed on the VM
// PERIPHERAL_CONNECTED / PERIPHERAL_DISCONNECTED events and also polled every
// second, because a dropped Bluetooth/USB link does not always emit an event.

const DOT_CLASS = 'unifyConnectionDot';
const ID_PREFIX = 'scratchCategoryId-';

const TITLES = {
    es: {on: 'Conectado', off: 'Desconectado'},
    ca: {on: 'Connectat', off: 'Desconnectat'},
    en: {on: 'Connected', off: 'Not connected'}
};

const titlesFor = locale => TITLES[String(locale || 'en').split('-')[0]] || TITLES.en;

/**
 * Connection state of an extension's device.
 * @param {object} runtime VM runtime.
 * @param {string} extensionId Extension (category) id.
 * @returns {?boolean} true/false, or null when the extension has no device.
 */
export const connectionStateOf = (runtime, extensionId) => {
    const peripherals = runtime && runtime.peripheralExtensions;
    if (!peripherals || !Object.prototype.hasOwnProperty.call(peripherals, extensionId)) return null;
    const extension = peripherals[extensionId];
    if (!extension || typeof extension.isConnected !== 'function') return null;
    try {
        return Boolean(extension.isConnected());
    } catch (error) {
        return false;
    }
};

const categoryIdOf = item => {
    const className = String(item.className || '');
    const found = className.split(/\s+/).find(name => name.indexOf(ID_PREFIX) === 0);
    return found ? found.slice(ID_PREFIX.length) : null;
};

/**
 * Add, update or remove the dot of every category menu item under root.
 * @param {Element} root Element containing the block category menu.
 * @param {object} runtime VM runtime.
 * @param {string} locale Editor language, for the tooltip.
 */
export const updateConnectionDots = (root, runtime, locale) => {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    const titles = titlesFor(locale);
    const items = root.querySelectorAll('.scratchCategoryMenuItem');
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const label = item.querySelector('.scratchCategoryMenuItemLabel');
        if (!label) continue;
        let dot = label.querySelector(`.${DOT_CLASS}`);
        const state = connectionStateOf(runtime, categoryIdOf(item));
        if (state === null) {
            if (dot) dot.parentNode.removeChild(dot);
            continue;
        }
        if (!dot) {
            dot = label.ownerDocument.createElement('span');
            label.insertBefore(dot, label.firstChild);
        }
        const className = `${DOT_CLASS} ${state ? 'is-connected' : 'is-disconnected'}`;
        if (dot.className !== className) dot.className = className;
        const title = state ? titles.on : titles.off;
        if (dot.title !== title) {
            dot.title = title;
            dot.setAttribute('aria-label', title);
            dot.setAttribute('role', 'img');
        }
    }
};

/**
 * Register an extension instance as a peripheral extension so the category
 * dot (and runtime.getPeripheralIsConnected) can follow its connection.
 * @param {object} runtime VM runtime.
 * @param {object} extension Extension instance with isConnected().
 */
export const registerConnectable = (runtime, extension) => {
    if (!runtime || typeof runtime.registerPeripheralExtension !== 'function') return;
    if (!extension || typeof extension.isConnected !== 'function' || typeof extension.getInfo !== 'function') return;
    let id;
    try {
        id = extension.getInfo().id;
    } catch (error) {
        return;
    }
    if (!id) return;
    runtime.registerPeripheralExtension(id, extension);
};

/**
 * Wrap an extension class so each instance registers itself as connectable.
 * @param {Function} blockClass Extension class.
 * @returns {Function} The wrapped class (or the same one if it has no isConnected()).
 */
export const connectableClass = blockClass => {
    if (typeof blockClass !== 'function' || !blockClass.prototype ||
        typeof blockClass.prototype.isConnected !== 'function') {
        return blockClass;
    }
    const Wrapped = class extends blockClass {
        constructor (runtime, ...rest) {
            super(runtime, ...rest);
            registerConnectable(runtime, this);
        }
    };
    Object.defineProperty(Wrapped, 'name', {value: blockClass.name});
    return Wrapped;
};

export const CONNECTION_DOT_CLASS = DOT_CLASS;
