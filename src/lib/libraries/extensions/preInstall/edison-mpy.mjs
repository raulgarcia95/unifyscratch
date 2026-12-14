/* eslint-disable max-len */
// Own compiler from the EdPy programs that Unifyscratch makes from the Edison
// blocks (edison-edpy.mjs) to MicroPython bytecode (.mpy, version 6).
//
// Edison V3 runs MicroPython 1.27: the official app sends the EdPy text to a
// Microbric server that answers the same bytes as MicroPython's mpy-cross.
// This module makes those bytes in the browser, so Unifyscratch does not need
// that server. It follows the rules of MicroPython's own compiler for the small
// part of the language the blocks use (import, assignments, calls, integers,
// arithmetic, comparisons, and/or/not, if/elif/else, while, for-range), so the
// output can be checked byte by byte against mpy-cross (test fixtures).
//
// One deliberate difference: every name is written in full inside the file.
// mpy-cross refers to some built-in names (such as '<module>') by a number from
// MicroPython's table, and Edison's firmware may number them differently. A name
// written in full is looked up by the firmware itself when the file is loaded.

/* global BigInt */
import {tr} from './runtime-texts.mjs';
import {EDISON_CONSTANTS, EDISON_NAME_IDS} from './edison-names.mjs';

// Exact whole numbers (BigInt without literals, for older JavaScript parsers).
const ZERO = BigInt(0);
const ONE = BigInt(1);

const OP = {
    LOAD_CONST_FALSE: 0x50,
    LOAD_CONST_NONE: 0x51,
    LOAD_CONST_TRUE: 0x52,
    LOAD_CONST_SMALL_INT: 0x22,
    LOAD_NAME: 0x11,
    LOAD_ATTR: 0x13,
    LOAD_METHOD: 0x14,
    STORE_NAME: 0x16,
    STORE_ATTR: 0x18,
    IMPORT_NAME: 0x1b,
    DUP_TOP: 0x57,
    DUP_TOP_TWO: 0x58,
    POP_TOP: 0x59,
    ROT_TWO: 0x5a,
    JUMP: 0x42,
    POP_JUMP_IF_TRUE: 0x43,
    POP_JUMP_IF_FALSE: 0x44,
    JUMP_IF_TRUE_OR_POP: 0x45,
    JUMP_IF_FALSE_OR_POP: 0x46,
    RETURN_VALUE: 0x63,
    CALL_FUNCTION: 0x34,
    CALL_METHOD: 0x36,
    SMALL_INT_MULTI: 0x70,
    UNARY_OP_MULTI: 0xd0,
    BINARY_OP_MULTI: 0xd7
};
const UNARY = {
    '+': 0,
    '-': 1,
    '~': 2,
    'not': 3
};
const BINARY = {
    '<': 0,
    '>': 1,
    '==': 2,
    '<=': 3,
    '>=': 4,
    '!=': 5,
    'inplace+': 14,
    '|': 22,
    '^': 23,
    '&': 24,
    '<<': 25,
    '>>': 26,
    '+': 27,
    '-': 28,
    '*': 29,
    '//': 31,
    '/': 32,
    '%': 33
};
const SMALL_INT_BITS = 31;
// Whole numbers written in the program must fit Edison's small integers (31
// bits): bigger ones would need number objects. While folding constants,
// mpy-cross (built for a 64-bit computer) keeps exact values up to 63 bits.
const SMALL_INT_LIMIT = BigInt(2 ** 30);
const FOLD_LIMIT = BigInt(2 ** 31) * BigInt(2 ** 31);
const abs = value => (value < ZERO ? -value : value);

export class EdPyError extends Error {}
const fail = (line, en, es, ca) => new EdPyError(`${tr('Line', 'Línea', 'Línia')} ${line}: ${tr(en, es, ca)}`);

// ---------- tokens and parser (the subset of Python the blocks produce) ----------

const KEYWORDS = new Set(['import', 'for', 'in', 'while', 'if', 'elif', 'else', 'and', 'or', 'not', 'True', 'False', 'None', 'pass']);
const TOKEN = /\s*(?:(\d+)|([A-Za-z_][A-Za-z0-9_]*)|(==|!=|<=|>=|\/\/|<<|>>|[-+*/%<>=().,:~&|^]))/y;

const tokenize = (text, line) => {
    const tokens = [];
    TOKEN.lastIndex = 0;
    let rest = text;
    while (rest.trim() !== '') {
        TOKEN.lastIndex = 0;
        const match = TOKEN.exec(rest);
        if (!match) throw fail(line, `cannot read «${rest.trim()}».`, `no se puede leer «${rest.trim()}».`, `no es pot llegir «${rest.trim()}».`);
        if (match[1]) tokens.push({kind: 'int', value: BigInt(match[1])});
        else if (match[2]) tokens.push({kind: KEYWORDS.has(match[2]) ? match[2] : 'name', value: match[2]});
        else tokens.push({kind: match[3], value: match[3]});
        rest = rest.slice(TOKEN.lastIndex);
    }
    return tokens;
};

const isInt = node => node.type === 'int';
const isConstTrue = node => (node.type === 'const' && node.value === 'True') || (isInt(node) && node.value !== ZERO);
const isConstFalse = node => (node.type === 'const' && (node.value === 'False' || node.value === 'None')) || (isInt(node) && node.value === ZERO);
// Python's floor division on exact integers.
const floorDiv = (a, b) => {
    const quotient = a / b;
    return (a % b !== ZERO && ((a < ZERO) !== (b < ZERO))) ? quotient - ONE : quotient;
};
const fold = (op, a, b) => {
    switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '//': return b === ZERO ? null : floorDiv(a, b);
    case '%': return b === ZERO ? null : a - (b * floorDiv(a, b));
    case '&': return a & b; // eslint-disable-line no-bitwise
    case '|': return a | b; // eslint-disable-line no-bitwise
    case '^': return a ^ b; // eslint-disable-line no-bitwise
    default: return null;
    }
};

const parseExpression = (tokens, line, constants) => {
    let position = 0;
    const peek = () => tokens[position];
    const take = kind => {
        const token = tokens[position];
        if (!token || (kind && token.kind !== kind)) {
            throw fail(line, `«${kind}» expected.`, `se esperaba «${kind}».`, `s’esperava «${kind}».`);
        }
        position++;
        return token;
    };
    const at = (...kinds) => position < tokens.length && kinds.includes(tokens[position].kind);

    const atom = () => {
        const token = take();
        if (token.kind === 'int') {
            if (token.value >= FOLD_LIMIT) throw fail(line, 'number too big.', 'número demasiado grande.', 'nombre massa gran.');
            return {type: 'int', value: token.value};
        }
        if (token.kind === 'True' || token.kind === 'False' || token.kind === 'None') return {type: 'const', value: token.kind};
        if (token.kind === '(') {
            const inner = expression(); // eslint-disable-line no-use-before-define
            take(')');
            return inner;
        }
        if (token.kind === 'name') return {type: 'name', name: token.value};
        throw fail(line, `unexpected «${token.value}».`, `«${token.value}» inesperado.`, `«${token.value}» inesperat.`);
    };
    const postfix = () => {
        let node = atom();
        while (at('.', '(')) {
            if (take().kind === '.') {
                const name = take('name').value;
                // Edison's compiler writes «Ed.<constant>» as its number.
                if (constants && node.type === 'name' && node.name === 'Ed' &&
                    Object.prototype.hasOwnProperty.call(constants, name) && !at('=')) {
                    node = {type: 'int', value: BigInt(constants[name])};
                } else {
                    node = {type: 'attr', object: node, name};
                }
            } else {
                const args = [];
                while (!at(')')) {
                    args.push(expression()); // eslint-disable-line no-use-before-define
                    if (!at(')')) take(',');
                }
                take(')');
                node = {type: 'call', callee: node, args};
            }
        }
        return node;
    };
    const unary = () => {
        if (at('-', '+', '~')) {
            const op = take().kind;
            const operand = unary();
            if (isInt(operand)) {
                const value = op === '-' ? -operand.value : (op === '+' ? operand.value : -operand.value - ONE);
                return {type: 'int', value};
            }
            return {type: 'unary', op, operand};
        }
        return postfix();
    };
    // Left-associative binary levels, folded like MicroPython's parser does.
    const binaryLevel = (operators, next) => () => {
        let left = next();
        const operands = [left];
        const ops = [];
        while (at(...operators)) {
            ops.push(take().kind);
            operands.push(next());
        }
        if (ops.length === 0) return left;
        // MicroPython folds a whole chain only when every operand is a constant.
        if (operands.every(isInt)) {
            let value = operands[0].value;
            let ok = true;
            ops.forEach((op, index) => {
                if (!ok) return;
                const result = fold(op, value, operands[index + 1].value);
                if (result === null || abs(result) >= FOLD_LIMIT) ok = false;
                else value = result;
            });
            if (ok) return {type: 'int', value};
        }
        left = operands[0];
        ops.forEach((op, index) => {
            left = {type: 'binary', op, left, right: operands[index + 1]};
        });
        return left;
    };
    const term = binaryLevel(['*', '/', '//', '%'], unary);
    const arith = binaryLevel(['+', '-'], term);
    const shift = binaryLevel(['<<', '>>'], arith);
    const bitAnd = binaryLevel(['&'], shift);
    const bitXor = binaryLevel(['^'], bitAnd);
    const bitOr = binaryLevel(['|'], bitXor);
    const comparison = () => {
        const left = bitOr();
        if (at('<', '>', '==', '!=', '<=', '>=')) {
            const op = take().kind;
            const right = bitOr();
            if (at('<', '>', '==', '!=', '<=', '>=')) throw fail(line, 'use one comparison at a time.', 'usa una sola comparación cada vez.', 'fes servir una sola comparació cada vegada.');
            return {type: 'binary', op, left, right};
        }
        return left;
    };
    const notTest = () => {
        if (at('not')) {
            take();
            const operand = notTest();
            // MicroPython's parser turns «not <constant>» into True or False.
            if (isConstFalse(operand)) return {type: 'const', value: 'True'};
            if (isConstTrue(operand)) return {type: 'const', value: 'False'};
            return {type: 'not', operand};
        }
        return comparison();
    };
    // Constant operands are dropped or end the chain, as MicroPython's parser does.
    const logical = (kind, next) => () => {
        const operands = [next()];
        while (at(kind)) {
            take();
            operands.push(next());
        }
        const kept = [];
        for (let index = 0; index < operands.length; index++) {
            const operand = operands[index];
            if (index === operands.length - 1) {
                kept.push(operand);
                break;
            }
            const stops = kind === 'or' ? isConstTrue(operand) : isConstFalse(operand);
            const skips = kind === 'or' ? isConstFalse(operand) : isConstTrue(operand);
            if (stops) {
                kept.push(operand);
                break;
            }
            if (!skips) kept.push(operand);
        }
        return kept.length === 1 ? kept[0] : {type: kind, operands: kept};
    };
    const andTest = logical('and', notTest);
    const expression = logical('or', andTest);

    return {expression, take, at, peek, done: () => position >= tokens.length};
};

const parseLine = (text, line, constants) => {
    const tokens = tokenize(text, line);
    const parser = parseExpression(tokens, line, constants);
    const {take, at, expression, done} = parser;
    const end = () => {
        if (!done()) throw fail(line, 'unexpected text at the end.', 'texto inesperado al final.', 'text inesperat al final.');
    };
    const block = () => {
        take(':');
        end();
    };
    let statement;
    if (at('import')) {
        take();
        statement = {type: 'import', name: take('name').value};
    } else if (at('pass')) {
        take();
        statement = {type: 'pass'};
    } else if (at('while', 'if', 'elif')) {
        const kind = take().kind;
        const condition = expression();
        block();
        return {type: kind, condition, line};
    } else if (at('else')) {
        take();
        block();
        return {type: 'else', line};
    } else if (at('for')) {
        take();
        const variable = take('name').value;
        take('in');
        const callee = take('name').value;
        if (callee !== 'range') throw fail(line, 'only «for ... in range(...)» loops are allowed.', 'solo se admiten bucles «for ... in range(...)».', 'només s’admeten bucles «for ... in range(...)».');
        take('(');
        const end2 = expression();
        if (at(',')) throw fail(line, 'range() takes one number here.', 'aquí range() lleva un solo número.', 'aquí range() porta un sol nombre.');
        take(')');
        block();
        return {type: 'for', variable, end: end2, line};
    } else {
        const target = expression();
        if (at('=')) {
            take();
            if (target.type !== 'name' && !(target.type === 'attr' && target.object.type === 'name')) {
                throw fail(line, 'cannot assign to that.', 'no se puede asignar a eso.', 'no s’hi pot assignar.');
            }
            statement = {type: 'assign', target, value: expression()};
        } else {
            statement = {type: 'expression', value: target};
        }
    }
    end();
    return {...statement, line};
};

// Lines with their indentation become nested blocks.
const parseProgram = (source, constants) => {
    const lines = source.split('\n');
    const root = {body: [], indent: 0};
    const stack = [root];
    let pendingBlock = null;
    lines.forEach((raw, index) => {
        const line = index + 1;
        const text = raw.replace(/#.*$/, '');
        if (text.trim() === '') return;
        if (/\t/.test(text.match(/^\s*/)[0])) throw fail(line, 'use spaces, not tabs.', 'usa espacios, no tabuladores.', 'fes servir espais, no tabuladors.');
        const indent = text.match(/^ */)[0].length;
        if (pendingBlock) {
            if (indent <= stack[stack.length - 1].indent) throw fail(line, 'indented block expected.', 'se esperaba un bloque con sangría.', 's’esperava un bloc amb sagnat.');
            stack.push({body: pendingBlock.body, indent});
            pendingBlock = null;
        }
        while (indent < stack[stack.length - 1].indent) stack.pop();
        if (indent !== stack[stack.length - 1].indent) throw fail(line, 'wrong indentation.', 'sangría incorrecta.', 'sagnat incorrecte.');
        const statement = parseLine(text.trim(), line, constants);
        const body = stack[stack.length - 1].body;
        if (statement.type === 'elif' || statement.type === 'else') {
            const owner = body[body.length - 1];
            if (!owner || owner.type !== 'if' || owner.orelse) throw fail(line, `«${statement.type}» without «if».`, `«${statement.type}» sin «if».`, `«${statement.type}» sense «if».`);
            if (statement.type === 'elif') {
                const branch = {condition: statement.condition, body: [], line};
                owner.elifs.push(branch);
                pendingBlock = branch;
            } else {
                owner.orelse = [];
                pendingBlock = {body: owner.orelse};
            }
            return;
        }
        if (['if', 'while', 'for'].includes(statement.type)) {
            statement.body = [];
            if (statement.type === 'if') statement.elifs = [];
            pendingBlock = statement;
        }
        body.push(statement);
    });
    if (pendingBlock) throw fail(lines.length, 'indented block expected.', 'se esperaba un bloque con sangría.', 's’esperava un bloc amb sagnat.');
    return root.body;
};

// ---------- code generation (MicroPython's compile.c rules) ----------


class Generator {
    constructor () {
        this.code = [];
        this.labels = 0;
    }
    label () {
        return this.labels++;
    }
    emit (op, extra = {}) {
        this.code.push({op, ...extra});
    }
    line (number) {
        this.code.push({line: number});
    }
    place (label) {
        this.code.push({place: label});
    }

    expression (node) {
        switch (node.type) {
        case 'int':
            if (node.value >= SMALL_INT_LIMIT || node.value < -SMALL_INT_LIMIT) throw new EdPyError(tr('Number too big for Edison.', 'Número demasiado grande para el Edison.', 'Nombre massa gran per a l’Edison.'));
            this.emit('int', {value: Number(node.value)});
            return;
        case 'const': this.emit(`LOAD_CONST_${node.value.toUpperCase()}`, {stack: 1}); return;
        case 'name': this.emit('LOAD_NAME', {name: node.name, stack: 1}); return;
        case 'attr':
            this.expression(node.object);
            this.emit('LOAD_ATTR', {qstr: node.name, stack: 0});
            return;
        case 'call': {
            if (node.callee.type === 'attr') {
                this.expression(node.callee.object);
                this.emit('LOAD_METHOD', {qstr: node.callee.name, stack: 1});
                node.args.forEach(arg => this.expression(arg));
                this.emit('CALL_METHOD', {argument: node.args.length, stack: -(node.args.length + 1)});
            } else {
                this.expression(node.callee);
                node.args.forEach(arg => this.expression(arg));
                this.emit('CALL_FUNCTION', {argument: node.args.length, stack: -node.args.length});
            }
            return;
        }
        case 'unary':
            this.expression(node.operand);
            this.emit('unary', {value: UNARY[node.op], stack: 0});
            return;
        case 'not':
            this.expression(node.operand);
            this.emit('unary', {value: UNARY.not, stack: 0});
            return;
        case 'binary':
            this.expression(node.left);
            this.expression(node.right);
            this.emit('binary', {value: BINARY[node.op], stack: -1});
            return;
        case 'and':
        case 'or': {
            const end = this.label();
            node.operands.forEach((operand, index) => {
                this.expression(operand);
                if (index + 1 < node.operands.length) {
                    this.emit(node.type === 'or' ? 'JUMP_IF_TRUE_OR_POP' : 'JUMP_IF_FALSE_OR_POP', {target: end, stack: -1});
                }
            });
            this.place(end);
            return;
        }
        default:
            throw new Error(node.type);
        }
    }

    condition (node, jumpIf, label) {
        if (isConstFalse(node)) {
            if (!jumpIf) this.emit('JUMP', {target: label, stack: 0});
            return;
        }
        if (isConstTrue(node)) {
            if (jumpIf) this.emit('JUMP', {target: label, stack: 0});
            return;
        }
        if (node.type === 'or' || node.type === 'and') {
            const shortCircuit = (node.type === 'or') === jumpIf;
            if (shortCircuit) {
                node.operands.forEach(operand => this.condition(operand, jumpIf, label));
            } else {
                const skip = this.label();
                node.operands.slice(0, -1).forEach(operand => this.condition(operand, !jumpIf, skip));
                this.condition(node.operands[node.operands.length - 1], jumpIf, label);
                this.place(skip);
            }
            return;
        }
        if (node.type === 'not') {
            this.condition(node.operand, !jumpIf, label);
            return;
        }
        this.expression(node);
        this.emit(jumpIf ? 'POP_JUMP_IF_TRUE' : 'POP_JUMP_IF_FALSE', {target: label, stack: -1});
    }

    block (statements) {
        statements.forEach(statement => this.statement(statement));
    }

    statement (node) {
        this.line(node.line);
        switch (node.type) {
        case 'pass': return;
        case 'import':
            this.emit('int', {value: 0});
            this.emit('LOAD_CONST_NONE', {stack: 1});
            this.emit('IMPORT_NAME', {qstr: node.name, stack: -1});
            this.emit('STORE_NAME', {name: node.name, stack: -1});
            return;
        case 'assign':
            this.expression(node.value);
            if (node.target.type === 'name') {
                this.emit('STORE_NAME', {name: node.target.name, stack: -1});
            } else {
                this.expression(node.target.object);
                this.emit('STORE_ATTR', {qstr: node.target.name, stack: -2});
            }
            return;
        case 'expression':
            this.expression(node.value);
            this.emit('POP_TOP', {stack: -1});
            return;
        case 'if': {
            const end = this.label();
            const branches = [{condition: node.condition, body: node.body}, ...node.elifs];
            for (let index = 0; index < branches.length; index++) {
                const branch = branches[index];
                // An «elif» condition records its line unless it is a single word or number.
                if (index > 0 && !['int', 'const', 'name'].includes(branch.condition.type)) this.line(branch.line);
                if (isConstFalse(branch.condition)) continue; // eslint-disable-line no-continue
                const next = this.label();
                this.condition(branch.condition, false, next);
                this.block(branch.body);
                if (isConstTrue(branch.condition)) {
                    this.place(end);
                    return;
                }
                // The «if» part does not jump when nothing follows it; an «elif» part
                // always jumps to the end, even when the end is the next instruction.
                if (index > 0 || branches.length > 1 || node.orelse) this.emit('JUMP', {target: end, stack: 0});
                this.place(next);
            }
            if (node.orelse) this.block(node.orelse);
            this.place(end);
            return;
        }
        case 'while': {
            if (!isConstFalse(node.condition)) {
                const top = this.label();
                const check = this.label();
                if (!isConstTrue(node.condition)) this.emit('JUMP', {target: check, stack: 0});
                this.place(top);
                this.block(node.body);
                this.place(check);
                this.condition(node.condition, true, top);
            }
            this.place(this.label()); // where «break» would go
            return;
        }
        case 'for': {
            const top = this.label();
            const entry = this.label();
            const endOnStack = !isInt(node.end);
            if (endOnStack) this.expression(node.end);
            this.emit('int', {value: 0});
            this.emit('JUMP', {target: entry, stack: 0});
            this.place(top);
            this.emit('DUP_TOP', {stack: 1});
            this.emit('STORE_NAME', {name: node.variable, stack: -1});
            this.block(node.body);
            this.emit('int', {value: 1});
            this.emit('binary', {value: BINARY['inplace+'], stack: -1});
            this.place(entry);
            if (endOnStack) {
                this.emit('DUP_TOP_TWO', {stack: 2});
                this.emit('ROT_TWO', {stack: 0});
            } else {
                this.emit('DUP_TOP', {stack: 1});
                this.expression(node.end);
            }
            this.emit('binary', {value: BINARY['<'], stack: -1});
            this.emit('POP_JUMP_IF_TRUE', {target: top, stack: -1});
            this.place(this.label()); // where «break» would go
            this.emit('POP_TOP', {stack: -1});
            if (endOnStack) this.emit('POP_TOP', {stack: -1});
            return;
        }
        default:
            throw new Error(node.type);
        }
    }
}

// ---------- bytes ----------

const vuint = value => {
    const bytes = [value & 0x7f]; // eslint-disable-line no-bitwise
    let rest = Math.floor(value / 128);
    while (rest > 0) {
        bytes.unshift(0x80 | (rest & 0x7f)); // eslint-disable-line no-bitwise
        rest = Math.floor(rest / 128);
    }
    return bytes;
};
// Signed variable-length integer, as MicroPython's LOAD_CONST_SMALL_INT.
const svint = value => {
    const bytes = [value & 0x7f]; // eslint-disable-line no-bitwise
    let rest = value >> 7; // eslint-disable-line no-bitwise
    while (!((rest === 0 && !(bytes[0] & 0x40)) || (rest === -1 && (bytes[0] & 0x40)))) { // eslint-disable-line no-bitwise
        bytes.unshift(0x80 | (rest & 0x7f)); // eslint-disable-line no-bitwise
        rest >>= 7; // eslint-disable-line no-bitwise
    }
    return bytes;
};

const SIGNED_JUMPS = new Set(['JUMP', 'POP_JUMP_IF_TRUE', 'POP_JUMP_IF_FALSE']);

/**
 * Compile an EdPy program to a MicroPython .mpy file.
 * @param {string} source - the program text.
 * @param {object} [options] - how to write it.
 * @param {boolean} [options.edison] - as Edison's own compiler does: Ed constants as
 *     numbers, empty source name and the firmware's numbers for its built-in names.
 * @param {boolean} [options.nameIds] - with edison, use the firmware's name numbers
 *     (true, as the official compiler) or write every name in full (false).
 * @param {string} [options.filename] - source name stored in the file.
 * @returns {Uint8Array} the .mpy bytes.
 */
export const compileEdPy = (source, {edison = false, nameIds = true, filename} = {}) => {
    if (typeof filename !== 'string') filename = edison ? '' : 'unifyscratch.py';
    const ids = edison && nameIds ? EDISON_NAME_IDS : {};
    const program = parseProgram(String(source).replace(/\r\n?/g, '\n'), edison ? EDISON_CONSTANTS : null);
    const generator = new Generator();
    generator.block(program);
    generator.emit('LOAD_CONST_NONE', {stack: 1});
    generator.emit('RETURN_VALUE', {stack: -1});
    const code = generator.code;

    // Like MicroPython, nothing is written after an unconditional jump until the
    // next jump target: that code can never run. Lines are still counted.
    let dead = false;
    code.forEach(item => {
        if ('place' in item) dead = false;
        else if (item.op) {
            item.dead = dead;
            if (item.op === 'JUMP') dead = true;
        }
    });

    // Name table: file, scope name, then names used by attributes and imports
    // (registered by mpy-cross in its first pass), then variable names.
    const qstrs = [filename, '<module>'];
    const index = text => {
        if (!qstrs.includes(text)) qstrs.push(text);
        return qstrs.indexOf(text);
    };
    code.forEach(item => item.qstr && index(item.qstr));
    code.forEach(item => item.name && index(item.name));

    // Stack depth.
    let depth = 0;
    let maxDepth = 0;
    code.forEach(item => {
        if (!item.op) return;
        depth += item.op === 'int' ? 1 : item.stack;
        maxDepth = Math.max(maxDepth, depth);
    });

    // Lay the bytecode out until every jump has its final size.
    const encode = (item, offset, labels, placed) => {
        if (item.op === 'int') {
            if (item.value >= -16 && item.value <= 47) return [OP.SMALL_INT_MULTI + 16 + item.value];
            return [OP.LOAD_CONST_SMALL_INT, ...svint(item.value)];
        }
        if (item.op === 'unary') return [OP.UNARY_OP_MULTI + item.value];
        if (item.op === 'binary') return [OP.BINARY_OP_MULTI + item.value];
        const opcode = OP[item.op];
        if (item.qstr || item.name) return [opcode, ...vuint(qstrs.indexOf(item.qstr || item.name))];
        if (item.op === 'CALL_METHOD' || item.op === 'CALL_FUNCTION') return [opcode, ...vuint(item.argument)];
        if ('target' in item) {
            const signed = SIGNED_JUMPS.has(item.op);
            if (!labels) return [opcode, 0, 0];
            // As in mpy-cross: targets already passed in this round use their new
            // place, targets ahead use the place from the previous round.
            const target = item.target in placed ? placed[item.target] : labels[item.target];
            let jump = target - offset - 2;
            const short = signed ? jump >= -64 && jump <= 63 : jump >= 0 && jump <= 127;
            if (short) return [opcode, jump + (signed ? 0x40 : 0)];
            jump -= 1;
            if (signed) jump += 0x4000;
            if (jump < 0 || jump > 0x7fff) throw new EdPyError(tr('The program is too long.', 'El programa es demasiado largo.', 'El programa és massa llarg.'));
            return [opcode, 0x80 | (jump & 0x7f), jump >> 7]; // eslint-disable-line no-bitwise
        }
        return [opcode];
    };
    // Repeat until the size stops changing, as mpy-cross does.
    const layout = labels => {
        const placed = {};
        const bytes = [];
        const marks = [];
        code.forEach(item => {
            if ('place' in item) placed[item.place] = bytes.length;
            else if ('line' in item) marks.push({line: item.line, offset: bytes.length});
            else if (!item.dead) bytes.push(...encode(item, bytes.length, labels, placed));
        });
        return {placed, bytes, marks};
    };
    let round = layout(null);
    for (let pass = 0; pass < 100; pass++) {
        const next = layout(round.placed);
        const stable = pass > 0 && next.bytes.length === round.bytes.length;
        round = next;
        if (stable) break;
    }
    const bytecode = round.bytes;
    const lineMarks = round.marks;

    // Line numbers: one entry each time the line grows.
    const lineTable = [];
    let lastLine = 1;
    let lastOffset = 0;
    lineMarks.forEach(({line, offset}) => {
        if (line <= lastLine) return;
        let bytes = offset - lastOffset;
        let lines = line - lastLine;
        while (bytes > 0 || lines > 0) {
            if (lines <= 6 || bytes > 0xf) {
                const b = Math.min(bytes, 0x1f);
                const l = b < bytes ? 0 : Math.min(lines, 3);
                lineTable.push(b | (l << 5)); // eslint-disable-line no-bitwise
                bytes -= b;
                lines -= l;
            } else {
                const b = Math.min(bytes, 0xf);
                const l = Math.min(lines, 0x7ff);
                lineTable.push(0x80 | b | ((l >> 4) & 0x70), l & 0xff); // eslint-disable-line no-bitwise
                bytes -= b;
                lines -= l;
            }
        }
        lastLine = line;
        lastOffset = offset;
    });

    // Prelude: signature (stack size only, a module has no arguments) and sizes.
    const prelude = [];
    let s = Math.max(maxDepth, 1) - 1;
    let z = (s & 0xf) << 3; // eslint-disable-line no-bitwise
    s >>= 4; // eslint-disable-line no-bitwise
    while (s) {
        prelude.push(0x80 | z); // eslint-disable-line no-bitwise
        z = (s & 3) << 4; // eslint-disable-line no-bitwise
        s >>= 2; // eslint-disable-line no-bitwise
    }
    prelude.push(z);
    const info = [...vuint(1), ...lineTable];
    let size = info.length;
    do {
        let byte = (size & 0x3f) << 1; // eslint-disable-line no-bitwise
        size >>= 6; // eslint-disable-line no-bitwise
        if (size) byte |= 0x80; // eslint-disable-line no-bitwise
        prelude.push(byte);
    } while (size);
    const funData = [...prelude, ...info, ...bytecode];

    const out = [0x4d, 6, 0, SMALL_INT_BITS, ...vuint(qstrs.length), ...vuint(0)];
    const encoder = new TextEncoder();
    qstrs.forEach(text => {
        if (Object.prototype.hasOwnProperty.call(ids, text)) {
            out.push(...vuint((ids[text] * 2) + 1));
            return;
        }
        const bytes = encoder.encode(text);
        out.push(...vuint(bytes.length * 2), ...bytes, 0);
    });
    out.push(...vuint(funData.length * 8), ...funData);
    return Uint8Array.from(out);
};
