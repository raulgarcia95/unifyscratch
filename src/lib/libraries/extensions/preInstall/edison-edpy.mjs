/* eslint-disable max-len */
// Turns the Edison V3 blocks of one sprite into an EdPy program, so Edison can
// run it on its own, without the USB cable (with the cable its wheels do not
// turn). The program is then loaded with Microbric's official EdPy V3 app.
//
// Only the script under «when green flag clicked» is converted, because Edison
// starts its program with the triangle button. Supported: the Edison blocks,
// waits, loops, conditions, whole-number operators and variables. Anything else
// is reported, with the block's name, instead of being skipped silently.
import {tr} from './runtime-texts.mjs';

const EXTENSION = 'edisonV3';
const INDENT = '    ';
const SPEED = 'Ed.SPEED_5';

const HEADER = [
    '#-------------Setup----------------',
    '',
    'import Ed',
    '',
    'Ed.EdisonVersion = Ed.V3',
    'Ed.DistanceUnits = Ed.CM',
    'Ed.Tempo = Ed.TEMPO_MEDIUM',
    '',
    '#--------Your code below-----------',
    '# Made with Unifyscratch from the Edison blocks of the sprite.',
    '# Press the triangle button to start and the square button to stop.'
];

// Blocks that only make sense while connected live; the program ignores them.
const LIVE_ONLY = new Set(['connect', 'disconnect', 'showHelp', 'programRobot', 'connectionError']);

class ProgramError extends Error {}

const blockName = opcode => opcode.replace(/^edisonV3_/, '');

/**
 * Build the EdPy program for one sprite.
 * @param {object} blocks - the sprite's blocks by id (target.blocks._blocks).
 * @returns {{code: string, problems: Array.<string>}} the program, or the reasons it cannot be made.
 */
export const scratchToEdPy = blocks => {
    const problems = [];
    const problem = text => {
        if (!problems.includes(text)) problems.push(text);
        return new ProgramError(text);
    };
    const unsupported = opcode => problem(tr(
        `The block «${blockName(opcode)}» cannot be sent to Edison. Remove it from the green flag script.`,
        `El bloque «${blockName(opcode)}» no se puede pasar al Edison. Quítalo del programa de la bandera verde.`,
        `El bloc «${blockName(opcode)}» no es pot passar a l’Edison. Treu-lo del programa de la bandera verda.`));
    const get = id => (id && Object.prototype.hasOwnProperty.call(blocks, id) ? blocks[id] : null);
    const usedVariables = new Map();
    const setup = new Set();

    const variableName = (id, name) => {
        if (!usedVariables.has(id)) usedVariables.set(id, {code: `var${usedVariables.size + 1}`, name});
        return usedVariables.get(id).code;
    };
    const fieldValue = (block, name) => (block.fields && block.fields[name] ? block.fields[name].value : null);

    const integer = value => {
        const number = Number(value);
        if (String(value).trim() === '' || !Number.isFinite(number)) {
            throw problem(tr(`«${value}» is not a number. Edison only works with whole numbers.`, `«${value}» no es un número. El Edison solo trabaja con números enteros.`, `«${value}» no és un nombre. L’Edison només treballa amb nombres enters.`));
        }
        return Math.round(number);
    };

    // A menu argument must keep its menu value: Edison needs it when the program is made.
    const menuValue = (block, input) => {
        const slot = block.inputs && block.inputs[input];
        const shadow = slot && get(slot.block);
        if (!shadow || slot.block !== slot.shadow) {
            throw problem(tr(`Choose the option of «${blockName(block.opcode)}» from its menu: Edison cannot use a reporter there.`, `Elige la opción de «${blockName(block.opcode)}» en su menú: el Edison no puede usar ahí un bloque de valor.`, `Tria l’opció de «${blockName(block.opcode)}» al seu menú: l’Edison no pot fer servir aquí un bloc de valor.`));
        }
        const field = Object.keys(shadow.fields || {})[0];
        return field ? shadow.fields[field].value : null;
    };

    const expression = (block, input) => {
        const slot = block.inputs && block.inputs[input];
        if (!slot || !slot.block) return '0';
        return valueOf(get(slot.block)); // eslint-disable-line no-use-before-define
    };
    const condition = (block, input) => {
        const slot = block.inputs && block.inputs[input];
        if (!slot || !slot.block) return 'False';
        return valueOf(get(slot.block)); // eslint-disable-line no-use-before-define
    };
    // Constant numbers are checked now; anything else is calculated by Edison.
    const numberInput = (block, input) => {
        const text = expression(block, input);
        return /^-?\d+$/.test(text) ? Number(text) : text;
    };

    const binary = {
        operator_add: '+',
        operator_subtract: '-',
        operator_multiply: '*',
        operator_divide: '//',
        operator_mod: '%',
        operator_lt: '<',
        operator_gt: '>',
        operator_equals: '=='
    };

    const valueOf = block => {
        if (!block) return '0';
        const op = block.opcode;
        if (['math_number', 'math_whole_number', 'math_positive_number', 'math_integer', 'math_angle', 'text'].includes(op)) {
            const number = fieldValue(block, 'NUM');
            return String(integer(number === null ? fieldValue(block, 'TEXT') : number));
        }
        if (Object.prototype.hasOwnProperty.call(binary, op)) {
            const [left, right] = block.inputs.OPERAND1 ? ['OPERAND1', 'OPERAND2'] : ['NUM1', 'NUM2'];
            return `(${expression(block, left)} ${binary[op]} ${expression(block, right)})`;
        }
        if (op === 'operator_and' || op === 'operator_or') {
            return `(${condition(block, 'OPERAND1')} ${op === 'operator_and' ? 'and' : 'or'} ${condition(block, 'OPERAND2')})`;
        }
        if (op === 'operator_not') return `(not ${condition(block, 'OPERAND')})`;
        if (op === 'data_variable') {
            const field = block.fields.VARIABLE;
            return variableName(field.id, field.value);
        }
        if (op === `${EXTENSION}_obstacle`) {
            setup.add('Ed.ObstacleDetectionBeam(Ed.ON)');
            const where = menuValue(block, 'WHERE');
            const constant = {left: 'Ed.OBSTACLE_LEFT', right: 'Ed.OBSTACLE_RIGHT', ahead: 'Ed.OBSTACLE_AHEAD'}[where];
            return constant ? `(Ed.ReadObstacleDetection() == ${constant})` : '(Ed.ReadObstacleDetection() != Ed.OBSTACLE_NONE)';
        }
        if (op === `${EXTENSION}_onBlack`) {
            setup.add('Ed.LineTrackerLed(Ed.ON)');
            return '(Ed.ReadLineState() == Ed.LINE_ON_BLACK)';
        }
        if (op === `${EXTENSION}_lightLevel`) {
            return menuValue(block, 'SIDE') === 'right' ? 'Ed.ReadRightLightLevel()' : 'Ed.ReadLeftLightLevel()';
        }
        if (op === `${EXTENSION}_buttonPressed`) {
            return menuValue(block, 'BUTTON') === 'triangle' ? '(Ed.ReadKeypad() == Ed.KEYPAD_TRIANGLE)' : '(Ed.ReadKeypad() == Ed.KEYPAD_ROUND)';
        }
        if (op === `${EXTENSION}_clap`) return '(Ed.ReadClapSensor() == Ed.CLAP_DETECTED)';
        throw unsupported(op);
    };

    const lines = [];
    const emit = (depth, text) => lines.push(`${INDENT.repeat(depth)}${text}`);
    const pause = depth => emit(depth, 'Ed.TimeWait(10, Ed.TIME_MILLISECONDS)');

    const drive = (depth, positive, negative, amount) => {
        if (typeof amount === 'number') {
            if (amount !== 0) emit(depth, `Ed.Drive(${amount > 0 ? positive : negative}, ${SPEED}, ${Math.abs(amount)})`);
            return;
        }
        emit(depth, `amount = ${amount}`);
        emit(depth, 'if amount > 0:');
        emit(depth + 1, `Ed.Drive(${positive}, ${SPEED}, amount)`);
        emit(depth, 'elif amount < 0:');
        emit(depth + 1, `Ed.Drive(${negative}, ${SPEED}, 0 - amount)`);
        usedVariables.set('amount', {code: 'amount', name: ''});
    };

    const statement = (block, depth) => {
        const op = block.opcode;
        if (op.startsWith(`${EXTENSION}_`) && LIVE_ONLY.has(op.slice(EXTENSION.length + 1))) return;
        switch (op) {
        case `${EXTENSION}_move`: {
            const forward = menuValue(block, 'DIRECTION') !== 'backward';
            drive(depth, forward ? 'Ed.FORWARD' : 'Ed.BACKWARD', forward ? 'Ed.BACKWARD' : 'Ed.FORWARD', numberInput(block, 'DISTANCE'));
            return;
        }
        case `${EXTENSION}_turn`: {
            const right = menuValue(block, 'SIDE') !== 'left';
            drive(depth, right ? 'Ed.SPIN_RIGHT' : 'Ed.SPIN_LEFT', right ? 'Ed.SPIN_LEFT' : 'Ed.SPIN_RIGHT', numberInput(block, 'DEGREES'));
            return;
        }
        case `${EXTENSION}_stop`:
            emit(depth, `Ed.Drive(Ed.STOP, ${SPEED}, 0)`);
            return;
        case `${EXTENSION}_setLeds`:
            emit(depth, `Ed.LeftLed(${menuValue(block, 'LEFT') === 'off' ? 'Ed.OFF' : 'Ed.ON'})`);
            emit(depth, `Ed.RightLed(${menuValue(block, 'RIGHT') === 'off' ? 'Ed.OFF' : 'Ed.ON'})`);
            return;
        case `${EXTENSION}_beep`:
            emit(depth, 'Ed.PlayBeep()');
            return;
        case 'control_wait': {
            const seconds = expression(block, 'DURATION');
            const slot = block.inputs.DURATION && get(block.inputs.DURATION.block);
            const constant = slot && fieldValue(slot, 'NUM');
            if (constant !== null && slot.opcode.startsWith('math_')) {
                const ms = Math.round(Number(constant) * 1000);
                if (!Number.isFinite(ms) || ms < 0) throw problem(tr('Edison cannot wait a negative or empty time.', 'El Edison no puede esperar un tiempo negativo o vacío.', 'L’Edison no pot esperar un temps negatiu o buit.'));
                if (ms > 0) emit(depth, `Ed.TimeWait(${ms}, Ed.TIME_MILLISECONDS)`);
            } else {
                emit(depth, `Ed.TimeWait(${seconds}, Ed.TIME_SECONDS)`);
            }
            return;
        }
        case 'control_repeat':
            emit(depth, `for i${depth} in range(${expression(block, 'TIMES')}):`);
            body(block, 'SUBSTACK', depth + 1); // eslint-disable-line no-use-before-define
            return;
        case 'control_forever':
            emit(depth, 'while True:');
            body(block, 'SUBSTACK', depth + 1); // eslint-disable-line no-use-before-define
            return;
        case 'control_repeat_until':
            emit(depth, `while not ${condition(block, 'CONDITION')}:`);
            body(block, 'SUBSTACK', depth + 1); // eslint-disable-line no-use-before-define
            return;
        case 'control_wait_until':
            emit(depth, `while not ${condition(block, 'CONDITION')}:`);
            pause(depth + 1);
            return;
        case 'control_if':
        case 'control_if_else':
            emit(depth, `if ${condition(block, 'CONDITION')}:`);
            body(block, 'SUBSTACK', depth + 1); // eslint-disable-line no-use-before-define
            if (op === 'control_if_else') {
                emit(depth, 'else:');
                body(block, 'SUBSTACK2', depth + 1); // eslint-disable-line no-use-before-define
            }
            return;
        case 'data_setvariableto':
        case 'data_changevariableby': {
            const field = block.fields.VARIABLE;
            const name = variableName(field.id, field.value);
            const value = expression(block, 'VALUE');
            emit(depth, op === 'data_setvariableto' ? `${name} = ${value}` : `${name} = ${name} + ${value}`);
            return;
        }
        default:
            throw unsupported(op);
        }
    };

    // A block that cannot be converted is reported and the rest is still checked,
    // so every problem shows at once.
    const sequence = (id, depth) => {
        let count = 0;
        for (let block = get(id); block; block = get(block.next)) {
            const before = lines.length;
            try {
                statement(block, depth);
            } catch (error) {
                if (!(error instanceof ProgramError)) throw error;
                lines.length = before;
            }
            if (lines.length > before) count++;
        }
        return count;
    };
    const body = (block, input, depth) => {
        const slot = block.inputs && block.inputs[input];
        if (!slot || !slot.block || sequence(slot.block, depth) === 0) pause(depth);
    };

    const starts = Object.keys(blocks).map(get)
        .filter(block => block && block.topLevel && block.opcode === 'event_whenflagclicked');
    if (starts.length === 0) {
        problems.push(tr('Put the Edison blocks under «when green flag clicked»: that script is what Edison runs.', 'Pon los bloques del Edison debajo de «al hacer clic en la bandera verde»: ese programa es el que ejecutará el Edison.', 'Posa els blocs de l’Edison sota «quan es faci clic a la bandera verda»: aquest programa és el que executarà l’Edison.'));
        return {code: '', problems};
    }
    if (starts.length > 1) {
        problems.push(tr('Edison runs only one script: leave a single «when green flag clicked» in this sprite.', 'El Edison ejecuta un único programa: deja un solo «al hacer clic en la bandera verde» en este objeto.', 'L’Edison executa un sol programa: deixa un únic «quan es faci clic a la bandera verda» en aquest objecte.'));
        return {code: '', problems};
    }
    if (sequence(starts[0].next, 0) === 0 && problems.length === 0) {
        problems.push(tr('The green flag script is empty.', 'El programa de la bandera verde está vacío.', 'El programa de la bandera verda és buit.'));
    }
    if (problems.length) return {code: '', problems};

    const declarations = [...usedVariables.values()].map(variable =>
        (variable.name ? `${variable.code} = 0  # ${variable.name.replace(/[\r\n]/g, ' ')}` : `${variable.code} = 0`));
    const program = [...HEADER, ...setup, ...declarations, '', ...lines, ''];
    return {code: program.join('\n'), problems: []};
};

/**
 * Find the sprite to send: the one being edited if it has Edison blocks, otherwise the first that has them.
 * @param {object} runtime - the VM runtime.
 * @returns {?object} the target, or null.
 */
export const edisonTargetOf = runtime => {
    const hasEdison = target => target && target.blocks && Object.values(target.blocks._blocks || {})
        .some(block => block && typeof block.opcode === 'string' && block.opcode.startsWith(`${EXTENSION}_`) &&
            !LIVE_ONLY.has(block.opcode.slice(EXTENSION.length + 1)));
    const editing = runtime && typeof runtime.getEditingTarget === 'function' ? runtime.getEditingTarget() : null;
    if (hasEdison(editing)) return editing;
    return ((runtime && runtime.targets) || []).find(hasEdison) || null;
};
