// Unifyscratch: sensors and actuators of the XTEC sensor kit on the three
// Wappsto:bit crocodile pins P0, P1 and P2 (MIT, own code). The Wappsto:bit
// takes the micro:bit I2C bus for itself, so the kit's I2C devices (OLED,
// gyro, CO2, barometer) are not offered here.
// Every order carries an id chosen by the host and gets one reply line:
//   Q id DR p                 digital read            -> Q id 0|1
//   Q id AR p                 analog read 0..1023     -> Q id value
//   Q id DW p v               digital write           -> Q id 0
//   Q id PW p v               PWM 0..1023             -> Q id 0
//   Q id SV p angle           servo 0..180            -> Q id 0
//   Q id TN p freq ms         tone on the pin         -> Q id 0 (plays in background)
//   Q id US t e               HC-SR04 trig t, echo e  -> Q id cm
//   Q id DH p                 DHT11                   -> Q id temp_x100 hum | Q id E
//   Q id IR p                 listen to NEC IR on p   -> Q id code count
//   Q id IS p code            send NEC code 0..255    -> Q id 0
//   Q id LS p n idx r g b     LED strip: n LEDs (0 = keep), idx 0 = all -> Q id 0
// "E" means a bad pin or a device that did not answer.

const KIT_OFF = 99

function kitPinOk(p: number): boolean {
    return p == 0 || p == 1 || p == 2
}

function kitReply(id: string, text: string) {
    send("Q " + id + " " + text)
}

// ---------- ultrasonic ----------
function kitDistance(t: number, e: number): number {
    const trig = pinOf(t)
    const echo = pinOf(e)
    pins.setPull(trig, PinPullMode.PullNone)
    pins.digitalWritePin(trig, 0)
    control.waitMicros(2)
    pins.digitalWritePin(trig, 1)
    control.waitMicros(10)
    pins.digitalWritePin(trig, 0)
    const us = pins.pulseIn(echo, PulseValue.High, 25000)
    return us > 0 ? Math.idiv(us, 58) : 0
}

// ---------- DHT11 ----------
let dhtPin = KIT_OFF
let dhtTime = 0
let dhtText = "E"

function dhtWait(pin: DigitalPin, level: number, limit: number): boolean {
    let n = 0
    while (pins.digitalReadPin(pin) != level) {
        if (++n > limit) return false
    }
    return true
}

function dhtRead(p: number): string {
    // The sensor needs at least 1 s between reads: give the last good value.
    if (p == dhtPin && control.millis() - dhtTime < 1500) return dhtText
    const pin = pinOf(p)
    pins.digitalWritePin(pin, 0)
    basic.pause(20)
    pins.setPull(pin, PinPullMode.PullUp)
    pins.digitalReadPin(pin)
    const data = pins.createBuffer(5)
    let ok = dhtWait(pin, 0, 200) && dhtWait(pin, 1, 200) && dhtWait(pin, 0, 200)
    for (let i = 0; ok && i < 40; i++) {
        ok = dhtWait(pin, 1, 200)
        const start = control.micros()
        ok = ok && dhtWait(pin, 0, 300)
        if (control.micros() - start > 45) data[i >> 3] |= 0x80 >> (i & 7)
    }
    if (!ok || ((data[0] + data[1] + data[2] + data[3]) & 0xff) != data[4]) {
        return p == dhtPin ? dhtText : "E"
    }
    let temp = data[2] * 100 + data[3] * 10
    if (data[3] & 0x80) temp = -(data[2] * 100 + (data[3] & 0x7f) * 10)
    dhtPin = p
    dhtTime = control.millis()
    dhtText = temp + " " + data[0]
    return dhtText
}

// ---------- infrared (NEC) ----------
let irPin = KIT_OFF
let irBits = 0
let irCount = -1
let irCode = -1
let irTotal = 0

function irListen(p: number) {
    if (p == irPin) return
    irPin = p
    pins.setPull(pinOf(p), PinPullMode.PullUp)
    // The receiver idles high; the length of each high part carries the data.
    pins.onPulsed(pinOf(p), PulseValue.High, () => {
        const us = pins.pulseDuration()
        if (us > 3500 && us < 5500) { irBits = 0; irCount = 0 }
        else if (us > 1800 && us < 2700) { if (irCode >= 0) irTotal++ } // repeat
        else if (irCount >= 0 && us > 300 && us < 2000) {
            if (us > 1100) irBits |= 1 << irCount
            irCount++
            if (irCount == 32) {
                const cmd = (irBits >> 16) & 0xff
                if (cmd == (~(irBits >> 24) & 0xff)) {
                    irCode = cmd
                    irTotal++
                }
                irCount = -1
            }
        }
    })
}

function irMark(pin: AnalogPin, us: number) {
    pins.analogWritePin(pin, 341)
    control.waitMicros(us)
}

function irSpace(pin: AnalogPin, us: number) {
    pins.analogWritePin(pin, 0)
    control.waitMicros(us)
}

function irSend(p: number, code: number) {
    const pin = analogPinOf(p)
    pins.analogWritePin(pin, 0)
    pins.analogSetPeriod(pin, 26) // 38 kHz carrier
    const data = ((~code & 0xff) << 24) | ((code & 0xff) << 16) | (0xff << 8)
    irMark(pin, 9000)
    irSpace(pin, 4500)
    for (let i = 0; i < 32; i++) {
        irMark(pin, 560)
        irSpace(pin, (data >> i) & 1 ? 1690 : 560)
    }
    irMark(pin, 560)
    irSpace(pin, 0)
    pins.digitalWritePin(pinOf(p), 0)
}

// ---------- LED strip (WS2812, GRB) ----------
const STRIP_MAX = 30
const strip = pins.createBuffer(STRIP_MAX * 3)
let stripPin = KIT_OFF
let stripCount = 0

function setStrip(p: number, n: number, index: number, r: number, g: number, b: number) {
    if (p != stripPin) {
        strip.fill(0)
        stripPin = p
        stripCount = 0
    }
    if (n > 0) stripCount = Math.min(n, STRIP_MAX)
    if (index > stripCount) stripCount = Math.min(index, STRIP_MAX)
    if (stripCount == 0) return
    for (let i = 0; i < stripCount; i++) {
        if (index == 0 || index == i + 1) {
            strip[i * 3] = g
            strip[i * 3 + 1] = r
            strip[i * 3 + 2] = b
        }
    }
    light.sendWS2812Buffer(strip.slice(0, stripCount * 3), pinOf(p))
}

// A pin used by one device stops being used by the others.
function kitFree(p: number) {
    if (p == irPin) {
        pins.onPulsed(pinOf(p), PulseValue.High, () => { })
        irPin = KIT_OFF
    }
    if (p == stripPin) stripPin = KIT_OFF
    if (p == dhtPin) dhtPin = KIT_OFF
}

function kitStop() {
    for (let p = 0; p <= 2; p++) kitFree(p)
}

function kitHandle(rest: string) {
    const parts = rest.split(" ")
    const id = parts[0]
    const op = parts[1]
    const a = parseInt(parts[2])
    const b = parseInt(parts[3])
    if (!id || !op) return
    if (!kitPinOk(a)) return kitReply(id, "E")
    if (op == "DR") {
        kitFree(a)
        kitReply(id, "" + pins.digitalReadPin(pinOf(a)))
    }
    else if (op == "AR") {
        kitFree(a)
        kitReply(id, "" + pins.analogReadPin(analogPinOf(a)))
    }
    else if (op == "DW") {
        kitFree(a)
        pins.digitalWritePin(pinOf(a), b ? 1 : 0)
        kitReply(id, "0")
    }
    else if (op == "PW") {
        kitFree(a)
        pins.analogWritePin(analogPinOf(a), Math.constrain(b || 0, 0, 1023))
        kitReply(id, "0")
    }
    else if (op == "SV") {
        kitFree(a)
        pins.servoWritePin(analogPinOf(a), Math.constrain(b || 0, 0, 180))
        kitReply(id, "0")
    }
    else if (op == "TN") {
        kitFree(a)
        const ms = Math.constrain(parseInt(parts[4]) || 0, 0, 10000)
        const freq = Math.constrain(b || 440, 20, 10000)
        pins.analogSetPitchPin(analogPinOf(a))
        control.inBackground(() => pins.analogPitch(freq, ms))
        kitReply(id, "0")
    }
    else if (op == "US") {
        if (!kitPinOk(b)) return kitReply(id, "E")
        kitFree(a)
        kitFree(b)
        kitReply(id, "" + kitDistance(a, b))
    }
    else if (op == "DH") {
        if (a != dhtPin) kitFree(a)
        kitReply(id, dhtRead(a))
    }
    else if (op == "IR") {
        if (a != irPin) kitFree(a)
        irListen(a)
        kitReply(id, irCode + " " + irTotal)
    }
    else if (op == "IS") {
        if (a == irPin) return kitReply(id, "E")
        kitFree(a)
        irSend(a, b & 0xff)
        kitReply(id, "0")
    }
    else if (op == "LS") {
        if (a != stripPin) kitFree(a)
        setStrip(a, b || 0, parseInt(parts[4]) || 0, parseInt(parts[5]) || 0,
            parseInt(parts[6]) || 0, parseInt(parts[7]) || 0)
        kitReply(id, "0")
    }
    else kitReply(id, "E")
}
