import './spanish-locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {BLOCK_ICONS} from '../../src/lib/libraries/extensions/preInstall/block-icons.mjs';

// Every extension written for Unifyscratch shows its device picture in the block
// category menu (left of the palette) and before each block, like the original
// third-party extensions (Arduino, LEGO SPIKE Essential...) do.
const modules = [
    'makeblock-mbot2.mjs',
    'makeblock-codey-rocky.mjs',
    'microbit-cutebot.mjs',
    'microbit-wappsto.mjs',
    'microbit-microshield.mjs',
    'microbit-sensor-kit.mjs',
    'dash-robot.mjs',
    'ed1-board.mjs',
    'keyestudio-esp32.mjs',
    'arduino-uno.mjs',
    'face-sensing.mjs',
    'edison-v3.mjs',
    'lego-spike-prime.mjs',
    'bluebot.mjs',
    'talebot-pro.mjs',
    'unifiscratch-extra-hardware.mjs'
];

const isImage = uri => typeof uri === 'string' && /^data:image\/(webp|png|svg\+xml)[;,]/.test(uri);

const infoOf = blockClass => blockClass.prototype.getInfo.call(Object.create(blockClass.prototype));

test('block icons are small inline images', () => {
    for (const [name, uri] of Object.entries(BLOCK_ICONS)) {
        assert.ok(isImage(uri), name);
        assert.ok(uri.length < 12000, `${name} icon is too big for every block: ${uri.length}`);
    }
});

test('own extensions give the palette a category and block icon', async () => {
    const checked = [];
    for (const file of modules) {
        const module = await import(`../../src/lib/libraries/extensions/preInstall/${file}`);
        const entries = module.entries || [{entry: module.entry, blockClass: module.blockClass}];
        for (const {entry, blockClass} of entries) {
            const info = infoOf(blockClass);
            // The AI placeholders in unifiscratch-extra-hardware are replaced by
            // the original authors' extensions, which bring their own icons.
            if (file === 'unifiscratch-extra-hardware.mjs' && entry.collaborator !== 'Keyestudio / Unifyscratch') {
                continue;
            }
            assert.ok(isImage(info.blockIconURI), `${entry.extensionId} blockIconURI`);
            assert.ok(isImage(info.menuIconURI), `${entry.extensionId} menuIconURI`);
            checked.push(entry.extensionId);
        }
    }
    assert.equal(checked.length, 15, checked.join(', '));
});
