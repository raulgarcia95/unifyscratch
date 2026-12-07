/*
 * Unifyscratch firmware for Arduino UNO (ATmega328P, 16 MHz). MIT, own code
 * written from the ATmega328P datasheet and the sensors' datasheets; it does
 * not use the Arduino core or Firmata.
 *
 * Text lines over USB serial at 115200 baud, one order per line ('\n'):
 *   ?                       -> "UN1"
 *   K                       keepalive (the host sends one every 500 ms)
 *   S                       stop: outputs low, servos, tone and IR off
 *   Q id OP args            one reply "Q id values" ("Q id E" = error)
 * Pins: 2..13 digital, 14..19 = A0..A5. 0 and 1 are the USB serial.
 *   DR p          digital read                     -> 0|1
 *   DP p          digital read with pull-up         -> 0|1
 *   AR p          analog read 14..19                -> 0..1023
 *   DW p v        digital write                     -> 0
 *   PW p v        PWM 0..1023 on 3 5 6 9 10 11      -> 0
 *   SV p a        servo angle 0..180 (any pin, 8 max; 9/10 lose PWM) -> 0
 *   SX p          servo off                         -> 0
 *   TN p f ms     tone f Hz for ms (0 = silence; 3/11 lose PWM meanwhile) -> 0
 *   US t e        HC-SR04, trig t, echo e           -> cm (0 = nothing)
 *   DH p          DHT11                             -> temp_x100 hum
 *   IR p          listen to an NEC IR receiver on p  -> code count
 *   IS p c        send NEC code c (0..255) with an IR LED -> 0
 *   LS p n i r g b  WS2812 strip, n LEDs (0 = keep), i = 0 all or 1..n -> 0
 *   I2W a b...    I2C write bytes to address a      -> 0
 *   I2R a r n     I2C read n bytes (<= 32) from register r -> bytes
 * With no byte from the host for 3 s everything stops (lost link).
 */
#include <avr/io.h>
#include <avr/interrupt.h>
#include <util/delay.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define LINE_MAX 200
#define RX_SIZE 128
#define MAX_SERVOS 8
#define STRIP_MAX 60
#define LINK_TIMEOUT_MS 3000UL

/* ---------- pins ---------- */
static volatile uint8_t *port_reg(uint8_t p) { return p < 8 ? &PORTD : p < 14 ? &PORTB : &PORTC; }
static volatile uint8_t *ddr_reg(uint8_t p) { return p < 8 ? &DDRD : p < 14 ? &DDRB : &DDRC; }
static volatile uint8_t *pin_reg(uint8_t p) { return p < 8 ? &PIND : p < 14 ? &PINB : &PINC; }
static uint8_t bit_of(uint8_t p) { return (uint8_t)(1 << (p < 8 ? p : p < 14 ? p - 8 : p - 14)); }
static uint8_t pin_ok(long p) { return p >= 2 && p <= 19; }

static uint32_t outputs; /* pins we drove as outputs, to switch off on stop */

static void pin_output(uint8_t p) {
    *ddr_reg(p) |= bit_of(p);
    outputs |= 1UL << p;
}

static void pin_input(uint8_t p, uint8_t pullup) {
    uint8_t m = bit_of(p);
    uint8_t s = SREG;
    cli();
    *ddr_reg(p) &= ~m;
    if (pullup) *port_reg(p) |= m; else *port_reg(p) &= ~m;
    SREG = s;
    outputs &= ~(1UL << p);
}

static void pin_set(uint8_t p, uint8_t on) {
    uint8_t m = bit_of(p);
    uint8_t s = SREG;
    cli();
    if (on) *port_reg(p) |= m; else *port_reg(p) &= ~m;
    SREG = s;
}

static uint8_t pin_get(uint8_t p) { return (*pin_reg(p) & bit_of(p)) ? 1 : 0; }

/* ---------- time: Timer0 overflows every 1024 us (also PWM on 5 and 6) ---------- */
static volatile uint32_t t0_overflows;
ISR(TIMER0_OVF_vect) { t0_overflows++; }

static uint32_t micros(void) {
    uint8_t s = SREG;
    cli();
    uint32_t o = t0_overflows;
    uint8_t t = TCNT0;
    if ((TIFR0 & _BV(TOV0)) && t < 255) o++;
    SREG = s;
    return ((o << 8) + t) * 4;
}

static uint32_t millis(void) { return micros() / 1000; }

/* ---------- serial ---------- */
static volatile uint8_t rx_buf[RX_SIZE];
static volatile uint8_t rx_head, rx_tail;
static volatile uint32_t last_rx_overflows;

ISR(USART_RX_vect) {
    uint8_t c = UDR0;
    uint8_t next = (uint8_t)((rx_head + 1) % RX_SIZE);
    if (next != rx_tail) {
        rx_buf[rx_head] = c;
        rx_head = next;
    }
    last_rx_overflows = t0_overflows;
}

static void uart_init(void) {
    UCSR0A = _BV(U2X0);
    UBRR0 = 16; /* 115200 baud at 16 MHz with U2X */
    UCSR0B = _BV(RXEN0) | _BV(TXEN0) | _BV(RXCIE0);
    UCSR0C = _BV(UCSZ01) | _BV(UCSZ00);
}

static void uart_put(char c) {
    while (!(UCSR0A & _BV(UDRE0))) { }
    UDR0 = (uint8_t)c;
}

static void uart_puts(const char *s) { while (*s) uart_put(*s++); }

static void uart_num(long n) {
    char b[12];
    ltoa(n, b, 10);
    uart_puts(b);
}

/* ---------- PWM (Timer0: 6=OC0A 5=OC0B, Timer1: 9=OC1A 10=OC1B, Timer2: 11=OC2A 3=OC2B) ---------- */
static uint8_t servo_count;
static volatile uint8_t tone_on;

static void pwm_off(uint8_t p) {
    switch (p) {
    case 6: TCCR0A &= ~_BV(COM0A1); break;
    case 5: TCCR0A &= ~_BV(COM0B1); break;
    case 9: TCCR1A &= ~_BV(COM1A1); break;
    case 10: TCCR1A &= ~_BV(COM1B1); break;
    case 11: TCCR2A &= ~_BV(COM2A1); break;
    case 3: TCCR2A &= ~_BV(COM2B1); break;
    default: break;
    }
}

/* 0 = done, 1 = not a PWM pin, 2 = its timer is busy (servo or tone) */
static uint8_t pwm_write(uint8_t p, uint16_t value) {
    uint8_t duty = (uint8_t)(value > 1023 ? 255 : value >> 2);
    if (p != 3 && p != 5 && p != 6 && p != 9 && p != 10 && p != 11) return 1;
    if ((p == 9 || p == 10) && servo_count) return 2;
    if ((p == 3 || p == 11) && tone_on) return 2;
    pin_output(p);
    if (duty == 0 || duty == 255) {
        pwm_off(p);
        pin_set(p, duty == 255);
        return 0;
    }
    switch (p) {
    case 6: OCR0A = duty; TCCR0A |= _BV(COM0A1); break;
    case 5: OCR0B = duty; TCCR0A |= _BV(COM0B1); break;
    case 9: OCR1A = duty; TCCR1A |= _BV(COM1A1); break;
    case 10: OCR1B = duty; TCCR1A |= _BV(COM1B1); break;
    case 11: OCR2A = duty; TCCR2A |= _BV(COM2A1); break;
    case 3: OCR2B = duty; TCCR2A |= _BV(COM2B1); break;
    default: break;
    }
    return 0;
}

static void timer1_pwm_mode(void) {
    TIMSK1 = 0;
    TCCR1A = _BV(WGM10); /* 8-bit phase correct, /64: ~490 Hz */
    TCCR1B = _BV(CS11) | _BV(CS10);
}

static void timer2_pwm_mode(void) {
    TIMSK2 = 0;
    TCCR2A = _BV(WGM20); /* phase correct, /64 */
    TCCR2B = _BV(CS22);
}

/* ---------- servos: Timer1 at 0.5 us per tick, pulses one after another in a 20 ms frame ---------- */
struct servo { volatile uint8_t *port; uint8_t mask; uint8_t pin; uint16_t ticks; };
static struct servo servos[MAX_SERVOS];
static volatile int8_t servo_now = -1;

ISR(TIMER1_COMPA_vect) {
    if (servo_now < 0) TCNT1 = 0; /* a new 20 ms frame */
    else if (servos[servo_now].port) *servos[servo_now].port &= ~servos[servo_now].mask;
    servo_now++;
    if (servo_now < MAX_SERVOS) {
        if (servos[servo_now].port) {
            *servos[servo_now].port |= servos[servo_now].mask;
            OCR1A = TCNT1 + servos[servo_now].ticks;
        } else {
            OCR1A = TCNT1 + 8;
        }
    } else {
        OCR1A = TCNT1 + 8 < 40000 ? 40000 : TCNT1 + 8;
        servo_now = -1;
    }
}

static int8_t servo_find(uint8_t p) {
    for (uint8_t i = 0; i < MAX_SERVOS; i++) if (servos[i].port && servos[i].pin == p) return (int8_t)i;
    return -1;
}

static void servo_off(uint8_t p) {
    int8_t i = servo_find(p);
    if (i < 0) return;
    uint8_t s = SREG;
    cli();
    *servos[i].port &= ~servos[i].mask;
    servos[i].port = 0;
    SREG = s;
    if (--servo_count == 0) timer1_pwm_mode();
}

/* 0 = done, 1 = no free servo */
static uint8_t servo_write(uint8_t p, long angle) {
    if (angle < 0) angle = 0;
    if (angle > 180) angle = 180;
    uint16_t ticks = (uint16_t)(1088 + (angle * (4800 - 1088)) / 180); /* 544..2400 us */
    int8_t i = servo_find(p);
    if (i < 0) {
        for (uint8_t k = 0; k < MAX_SERVOS && i < 0; k++) if (!servos[k].port) i = (int8_t)k;
        if (i < 0) return 1;
        pwm_off(p);
        pin_output(p);
        pin_set(p, 0);
        uint8_t s = SREG;
        cli();
        servos[i].pin = p;
        servos[i].mask = bit_of(p);
        servos[i].ticks = ticks;
        servos[i].port = port_reg(p);
        SREG = s;
        if (servo_count++ == 0) {
            TCCR1A = 0;
            TCCR1B = _BV(CS11); /* normal mode, /8 */
            TCNT1 = 0;
            servo_now = -1;
            OCR1A = 100;
            TIFR1 = _BV(OCF1A);
            TIMSK1 = _BV(OCIE1A);
        }
    } else {
        uint8_t s = SREG;
        cli();
        servos[i].ticks = ticks;
        SREG = s;
    }
    return 0;
}

/* ---------- tone: Timer2 CTC toggles the pin ---------- */
static volatile uint8_t *tone_port;
static volatile uint8_t tone_mask;
static volatile uint32_t tone_toggles;
static uint8_t tone_pin = 0xff;

static void tone_stop(void) {
    if (!tone_on) return;
    uint8_t s = SREG;
    cli();
    tone_on = 0;
    *tone_port &= ~tone_mask;
    SREG = s;
    timer2_pwm_mode();
    tone_pin = 0xff;
}

ISR(TIMER2_COMPA_vect) {
    *tone_port ^= tone_mask;
    if (tone_toggles && --tone_toggles == 0) {
        TIMSK2 = 0;
        *tone_port &= ~tone_mask;
        tone_on = 0;
    }
}

static void tone_start(uint8_t p, long freq, long ms) {
    static const uint16_t pres[] = {1, 8, 32, 64, 128, 256, 1024};
    tone_stop();
    if (freq < 31 || ms <= 0) return;
    if (freq > 20000) freq = 20000;
    uint8_t k = 0;
    uint32_t top = 0;
    for (k = 0; k < 7; k++) {
        top = F_CPU / (2UL * pres[k] * (uint32_t)freq);
        if (top >= 1 && top <= 256) break;
    }
    if (k == 7) return;
    pwm_off(3);
    pwm_off(11);
    pwm_off(p);
    pin_output(p);
    pin_set(p, 0);
    uint8_t s = SREG;
    cli();
    tone_port = port_reg(p);
    tone_mask = bit_of(p);
    tone_toggles = 2UL * (uint32_t)freq * (uint32_t)ms / 1000UL;
    if (!tone_toggles) tone_toggles = 1;
    tone_pin = p;
    tone_on = 1;
    TCCR2A = _BV(WGM21);
    TCCR2B = (uint8_t)(k + 1); /* CS2 bits: 1=/1 2=/8 3=/32 4=/64 5=/128 6=/256 7=/1024 */
    TCNT2 = 0;
    OCR2A = (uint8_t)(top - 1);
    TIFR2 = _BV(OCF2A);
    TIMSK2 = _BV(OCIE2A);
    SREG = s;
}

/* ---------- ADC ---------- */
static uint16_t analog_read(uint8_t p) {
    ADMUX = _BV(REFS0) | (uint8_t)(p - 14); /* AVcc reference */
    ADCSRA = _BV(ADEN) | _BV(ADSC) | _BV(ADPS2) | _BV(ADPS1) | _BV(ADPS0);
    while (ADCSRA & _BV(ADSC)) { }
    return ADC;
}

/* ---------- HC-SR04 ---------- */
static long ultrasonic(uint8_t trig, uint8_t echo) {
    pin_input(echo, 0);
    pin_output(trig);
    pin_set(trig, 0);
    _delay_us(2);
    pin_set(trig, 1);
    _delay_us(10);
    pin_set(trig, 0);
    uint32_t start = micros();
    while (!pin_get(echo)) if (micros() - start > 25000UL) return 0;
    uint32_t rise = micros();
    while (pin_get(echo)) if (micros() - rise > 25000UL) return 0;
    return (long)((micros() - rise) / 58);
}

/* ---------- DHT11 ---------- */
static uint8_t dht_wait(uint8_t p, uint8_t level, uint16_t limit_us) {
    uint32_t start = micros();
    while (pin_get(p) != level) if (micros() - start > limit_us) return 0;
    return 1;
}

static uint8_t dht_pin = 0xff;
static uint32_t dht_time;
static long dht_temp, dht_hum;

/* 1 = ok */
static uint8_t dht_read(uint8_t p, long *temp, long *hum) {
    if (p == dht_pin && millis() - dht_time < 1500) {
        *temp = dht_temp;
        *hum = dht_hum;
        return 1;
    }
    uint8_t data[5] = {0, 0, 0, 0, 0};
    pin_output(p);
    pin_set(p, 0);
    _delay_ms(20);
    pin_input(p, 1);
    uint8_t ok = dht_wait(p, 0, 200) && dht_wait(p, 1, 200) && dht_wait(p, 0, 200);
    for (uint8_t i = 0; ok && i < 40; i++) {
        ok = dht_wait(p, 1, 200);
        uint32_t start = micros();
        ok = ok && dht_wait(p, 0, 300);
        if (micros() - start > 45) data[i >> 3] |= (uint8_t)(0x80 >> (i & 7));
    }
    if (!ok || (uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) {
        if (p != dht_pin) return 0;
        *temp = dht_temp;
        *hum = dht_hum;
        return 1;
    }
    long t = data[2] * 100L + (data[3] & 0x7f) * 10L;
    if (data[3] & 0x80) t = -t;
    dht_pin = p;
    dht_time = millis();
    dht_temp = t;
    dht_hum = data[0];
    *temp = t;
    *hum = data[0];
    return 1;
}

/* ---------- NEC infrared receiver: pin change interrupt, timing of the high parts ---------- */
static volatile uint8_t ir_pin = 0xff;
static volatile uint8_t ir_last;
static volatile uint32_t ir_rise;
static volatile uint32_t ir_bits;
static volatile int8_t ir_count = -1;
static volatile int16_t ir_code = -1;
static volatile uint16_t ir_total;

static void ir_edge(void) {
    uint8_t level = pin_get(ir_pin);
    if (level == ir_last) return;
    ir_last = level;
    uint32_t now = micros();
    if (level) {
        ir_rise = now;
        return;
    }
    uint32_t us = now - ir_rise;
    if (us > 3500 && us < 5500) {
        ir_bits = 0;
        ir_count = 0;
    } else if (us > 1800 && us < 2700) {
        if (ir_code >= 0) ir_total++;
    } else if (ir_count >= 0 && us > 300 && us < 2000) {
        if (us > 1100) ir_bits |= 1UL << ir_count;
        if (++ir_count == 32) {
            uint8_t cmd = (uint8_t)(ir_bits >> 16);
            if (cmd == (uint8_t)~(ir_bits >> 24)) {
                ir_code = cmd;
                ir_total++;
            }
            ir_count = -1;
        }
    }
}

ISR(PCINT0_vect) { if (ir_pin != 0xff) ir_edge(); }
ISR(PCINT1_vect) { if (ir_pin != 0xff) ir_edge(); }
ISR(PCINT2_vect) { if (ir_pin != 0xff) ir_edge(); }

static void ir_stop(void) {
    PCICR = 0;
    PCMSK0 = PCMSK1 = PCMSK2 = 0;
    ir_pin = 0xff;
}

static void ir_listen(uint8_t p) {
    if (p == ir_pin) return;
    ir_stop();
    pin_input(p, 1);
    ir_last = pin_get(p);
    ir_count = -1;
    ir_pin = p;
    if (p < 8) { PCMSK2 = bit_of(p); PCICR = _BV(PCIE2); }
    else if (p < 14) { PCMSK0 = bit_of(p); PCICR = _BV(PCIE0); }
    else { PCMSK1 = bit_of(p); PCICR = _BV(PCIE1); }
}

/* ---------- NEC infrared sender: 38 kHz carrier, 1/3 duty ---------- */
static void ir_mark(volatile uint8_t *port, uint8_t m, uint16_t us) {
    for (uint16_t n = us / 26; n; n--) {
        *port |= m;
        _delay_us(8);
        *port &= ~m;
        _delay_us(17);
    }
}

static void ir_space(uint16_t us) {
    uint32_t start = micros();
    while (micros() - start < us) { }
}

static void ir_send(uint8_t p, uint8_t code) {
    pwm_off(p);
    pin_output(p);
    pin_set(p, 0);
    volatile uint8_t *port = port_reg(p);
    uint8_t m = bit_of(p);
    uint32_t data = ((uint32_t)(uint8_t)~code << 24) | ((uint32_t)code << 16) | 0xff00UL;
    ir_mark(port, m, 9000);
    ir_space(4500);
    for (uint8_t i = 0; i < 32; i++) {
        ir_mark(port, m, 560);
        ir_space((data >> i) & 1 ? 1690 : 560);
    }
    ir_mark(port, m, 560);
    pin_set(p, 0);
}

/* ---------- WS2812 LED strip (GRB), cycle-counted for 16 MHz ---------- */
static uint8_t strip[STRIP_MAX * 3];
static uint8_t strip_pin = 0xff;
static uint8_t strip_count;

static void strip_show(uint8_t p) {
    volatile uint8_t *port = port_reg(p);
    uint8_t m = bit_of(p);
    uint8_t s = SREG;
    cli();
    uint8_t hi = *port | m;
    uint8_t lo = *port & (uint8_t)~m;
    for (uint8_t i = 0; i < strip_count * 3; i++) {
        uint8_t b = strip[i];
        uint8_t n;
        /* Each bit: high, then low after ~6 cycles (0) or ~12 cycles (1), ~20 cycles per bit. */
        asm volatile(
            "ldi %[n], 8\n"
            "1:\n"
            "st %a[port], %[hi]\n"
            "nop\n"
            "nop\n"
            "nop\n"
            "sbrs %[b], 7\n"
            "st %a[port], %[lo]\n"
            "lsl %[b]\n"
            "nop\n"
            "nop\n"
            "nop\n"
            "nop\n"
            "st %a[port], %[lo]\n"
            "nop\n"
            "nop\n"
            "nop\n"
            "dec %[n]\n"
            "brne 1b\n"
            : [b] "+r" (b), [n] "=&d" (n)
            : [port] "e" (port), [hi] "r" (hi), [lo] "r" (lo)
            : "memory");
    }
    SREG = s;
    _delay_us(60); /* latch */
}

static void strip_set(uint8_t p, long n, long index, uint8_t r, uint8_t g, uint8_t b) {
    if (p != strip_pin) {
        memset(strip, 0, sizeof strip);
        strip_pin = p;
        strip_count = 0;
        pwm_off(p);
        pin_output(p);
        pin_set(p, 0);
    }
    if (n > 0) strip_count = (uint8_t)(n > STRIP_MAX ? STRIP_MAX : n);
    if (index > strip_count) strip_count = (uint8_t)(index > STRIP_MAX ? STRIP_MAX : index);
    if (!strip_count) return;
    for (uint8_t i = 0; i < strip_count; i++) {
        if (index == 0 || index == i + 1) {
            strip[i * 3] = g;
            strip[i * 3 + 1] = r;
            strip[i * 3 + 2] = b;
        }
    }
    strip_show(p);
}

/* ---------- I2C (TWI) at 100 kHz on A4 (SDA) / A5 (SCL) ---------- */
static uint8_t twi_ready;

static uint8_t twi_wait(void) {
    uint16_t n = 0;
    while (!(TWCR & _BV(TWINT))) if (++n > 20000) return 0;
    return 1;
}

static uint8_t twi_start(uint8_t address_rw) {
    if (!twi_ready) {
        TWSR = 0;
        TWBR = 72;
        TWCR = _BV(TWEN);
        twi_ready = 1;
    }
    TWCR = _BV(TWINT) | _BV(TWSTA) | _BV(TWEN);
    if (!twi_wait()) return 0;
    uint8_t st = TWSR & 0xf8;
    if (st != 0x08 && st != 0x10) return 0;
    TWDR = address_rw;
    TWCR = _BV(TWINT) | _BV(TWEN);
    if (!twi_wait()) return 0;
    st = TWSR & 0xf8;
    return st == 0x18 || st == 0x40;
}

static uint8_t twi_write(uint8_t data) {
    TWDR = data;
    TWCR = _BV(TWINT) | _BV(TWEN);
    if (!twi_wait()) return 0;
    return (TWSR & 0xf8) == 0x28;
}

static uint8_t twi_read(uint8_t ack, uint8_t *out) {
    TWCR = _BV(TWINT) | _BV(TWEN) | (ack ? _BV(TWEA) : 0);
    if (!twi_wait()) return 0;
    *out = TWDR;
    return 1;
}

static void twi_stop(void) {
    TWCR = _BV(TWINT) | _BV(TWSTO) | _BV(TWEN);
    uint16_t n = 0;
    while ((TWCR & _BV(TWSTO)) && ++n < 20000) { }
}

/* ---------- stop everything ---------- */
static void stop_all(void) {
    tone_stop();
    ir_stop();
    for (uint8_t p = 2; p <= 19; p++) {
        if (servo_find(p) >= 0) servo_off(p);
        if (outputs & (1UL << p)) {
            pwm_off(p);
            pin_set(p, 0);
        }
    }
    if (strip_pin != 0xff && strip_count) {
        memset(strip, 0, sizeof strip);
        strip_show(strip_pin);
    }
    strip_pin = 0xff;
    strip_count = 0;
}

/* A pin given to a new use stops its old one. */
static void free_pin(uint8_t p) {
    if (servo_find(p) >= 0) servo_off(p);
    if (p == tone_pin) tone_stop();
    if (p == ir_pin) ir_stop();
    if (p == strip_pin) strip_pin = 0xff;
    if (p == dht_pin) dht_pin = 0xff;
    pwm_off(p);
}

/* ---------- orders ---------- */
static char *next_token(char **s) {
    while (**s == ' ') (*s)++;
    if (!**s) return 0;
    char *start = *s;
    while (**s && **s != ' ') (*s)++;
    if (**s) *(*s)++ = 0;
    return start;
}

static void reply_start(const char *id) {
    uart_puts("Q ");
    uart_puts(id);
    uart_put(' ');
}

static void reply_error(const char *id) {
    reply_start(id);
    uart_puts("E\n");
}

static void reply_num(const char *id, long n) {
    reply_start(id);
    uart_num(n);
    uart_put('\n');
}

static void handle_kit(char *rest) {
    char *id = next_token(&rest);
    char *op = next_token(&rest);
    if (!id || !op) return;
    long a[8];
    uint8_t argc = 0;
    char *tok;
    while (argc < 8 && (tok = next_token(&rest))) a[argc++] = atol(tok);
    if (!strcmp(op, "I2W") || !strcmp(op, "I2R")) {
        if (argc < 1 || a[0] < 1 || a[0] > 127) return reply_error(id);
        uint8_t addr = (uint8_t)a[0];
        if (op[2] == 'W') {
            uint8_t ok = twi_start((uint8_t)(addr << 1));
            for (uint8_t i = 1; ok && i < argc; i++) ok = twi_write((uint8_t)a[i]);
            /* more bytes than fit in a[]: the rest of the line */
            while (ok && (tok = next_token(&rest))) ok = twi_write((uint8_t)atol(tok));
            twi_stop();
            return ok ? reply_num(id, 0) : reply_error(id);
        }
        if (argc < 3 || a[2] < 1 || a[2] > 32) return reply_error(id);
        uint8_t data[32];
        uint8_t n = (uint8_t)a[2];
        uint8_t ok = twi_start((uint8_t)(addr << 1)) && twi_write((uint8_t)a[1]);
        ok = ok && twi_start((uint8_t)((addr << 1) | 1));
        for (uint8_t i = 0; ok && i < n; i++) ok = twi_read(i + 1 < n, &data[i]);
        twi_stop();
        if (!ok) return reply_error(id);
        reply_start(id);
        for (uint8_t i = 0; i < n; i++) {
            if (i) uart_put(' ');
            uart_num(data[i]);
        }
        uart_put('\n');
        return;
    }
    if (argc < 1 || !pin_ok(a[0])) return reply_error(id);
    uint8_t p = (uint8_t)a[0];
    if (!strcmp(op, "DR") || !strcmp(op, "DP")) {
        free_pin(p);
        pin_input(p, op[1] == 'P');
        reply_num(id, pin_get(p));
    } else if (!strcmp(op, "AR")) {
        if (p < 14) return reply_error(id);
        free_pin(p);
        pin_input(p, 0);
        reply_num(id, analog_read(p));
    } else if (!strcmp(op, "DW")) {
        free_pin(p);
        pin_output(p);
        pin_set(p, argc > 1 && a[1]);
        reply_num(id, 0);
    } else if (!strcmp(op, "PW")) {
        if (p == tone_pin) tone_stop();
        if (servo_find(p) >= 0) servo_off(p);
        if (p == ir_pin) ir_stop();
        long v = argc > 1 ? a[1] : 0;
        if (v < 0) v = 0;
        uint8_t r = pwm_write(p, (uint16_t)(v > 1023 ? 1023 : v));
        if (r) return reply_error(id);
        reply_num(id, 0);
    } else if (!strcmp(op, "SV")) {
        if (p == tone_pin) tone_stop();
        if (p == ir_pin) ir_stop();
        if (p == strip_pin) strip_pin = 0xff;
        if (servo_find(p) < 0) {
            /* Timer1 goes to the servos: no PWM on 9 and 10 meanwhile. */
            pwm_off(9);
            pwm_off(10);
        }
        if (servo_write(p, argc > 1 ? a[1] : 90)) return reply_error(id);
        reply_num(id, 0);
    } else if (!strcmp(op, "SX")) {
        servo_off(p);
        reply_num(id, 0);
    } else if (!strcmp(op, "TN")) {
        free_pin(p);
        tone_start(p, argc > 1 ? a[1] : 0, argc > 2 ? a[2] : 0);
        reply_num(id, 0);
    } else if (!strcmp(op, "US")) {
        if (argc < 2 || !pin_ok(a[1])) return reply_error(id);
        free_pin(p);
        free_pin((uint8_t)a[1]);
        reply_num(id, ultrasonic(p, (uint8_t)a[1]));
    } else if (!strcmp(op, "DH")) {
        long t, h;
        if (p != dht_pin) free_pin(p);
        if (!dht_read(p, &t, &h)) return reply_error(id);
        reply_start(id);
        uart_num(t);
        uart_put(' ');
        uart_num(h);
        uart_put('\n');
    } else if (!strcmp(op, "IR")) {
        if (p != ir_pin) free_pin(p);
        ir_listen(p);
        uint8_t s = SREG;
        cli();
        int16_t code = ir_code;
        uint16_t total = ir_total;
        SREG = s;
        reply_start(id);
        uart_num(code);
        uart_put(' ');
        uart_num(total);
        uart_put('\n');
    } else if (!strcmp(op, "IS")) {
        if (p == ir_pin) return reply_error(id);
        free_pin(p);
        ir_send(p, (uint8_t)(argc > 1 ? a[1] : 0));
        reply_num(id, 0);
    } else if (!strcmp(op, "LS")) {
        if (p != strip_pin) free_pin(p);
        strip_set(p, argc > 1 ? a[1] : 0, argc > 2 ? a[2] : 0,
            (uint8_t)(argc > 3 ? a[3] : 0), (uint8_t)(argc > 4 ? a[4] : 0), (uint8_t)(argc > 5 ? a[5] : 0));
        reply_num(id, 0);
    } else {
        reply_error(id);
    }
}

static void handle_line(char *line) {
    while (*line == ' ' || *line == '\r') line++;
    uint8_t n = (uint8_t)strlen(line);
    while (n && (line[n - 1] == '\r' || line[n - 1] == ' ')) line[--n] = 0;
    if (!n) return;
    if (line[0] == '?') uart_puts("UN1\n");
    else if (line[0] == 'S') stop_all();
    else if (line[0] == 'Q' && line[1] == ' ') handle_kit(line + 2);
}

int main(void) {
    /* Timer0: fast PWM, /64 (time base + PWM 5/6). Timer1/2: phase correct PWM, /64. */
    TCCR0A = _BV(WGM01) | _BV(WGM00);
    TCCR0B = _BV(CS01) | _BV(CS00);
    TIMSK0 = _BV(TOIE0);
    timer1_pwm_mode();
    timer2_pwm_mode();
    uart_init();
    sei();

    static char line[LINE_MAX + 1];
    uint8_t len = 0;
    uint8_t overflow = 0;
    uint8_t linked = 0;
    for (;;) {
        while (rx_tail != rx_head) {
            char c = (char)rx_buf[rx_tail];
            rx_tail = (uint8_t)((rx_tail + 1) % RX_SIZE);
            linked = 1;
            if (c == '\n') {
                line[len] = 0;
                if (!overflow) handle_line(line);
                len = 0;
                overflow = 0;
            } else if (len < LINE_MAX) {
                line[len++] = c;
            } else {
                overflow = 1;
            }
        }
        if (linked) {
            uint8_t s = SREG;
            cli();
            uint32_t idle = t0_overflows - last_rx_overflows;
            SREG = s;
            if (idle > LINK_TIMEOUT_MS * 1000UL / 1024UL) {
                stop_all();
                linked = 0;
            }
        }
    }
}
