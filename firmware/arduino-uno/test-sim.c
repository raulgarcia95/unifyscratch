/* simavr harness used to check the firmware (not part of the build).
 * gcc -O1 -o sim test-sim.c -lsimavr -lelf
 * ./sim firmware.elf "Q 1 US 7 8|Q 2 IR 2|~5|!~120|Q 3 IR 2|" D6,B1
 * "|" = newline, "~N" = wait N ms, "!" = NEC frame (0x40) on D2; echo of an
 * HC-SR04 on D8 answers trig D7 (20 cm). Edges of the listed pins go to stderr. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/avr_uart.h>
#include <simavr/avr_ioport.h>
#include <simavr/avr_adc.h>
#include <simavr/sim_cycle_timers.h>
static avr_t *avr;
static avr_irq_t *echo_irq, *ir_irq;
static int echo_level;
static avr_cycle_count_t echo_cb(avr_t *a, avr_cycle_count_t when, void *p) {
    echo_level = !echo_level; avr_raise_irq(echo_irq, echo_level);
    if (echo_level) return when + 16*1160; return 0; }
static void trig_cb(struct avr_irq_t *irq, uint32_t v, void *p) {
    static int last; if (last && !v) avr_cycle_timer_register_usec(avr, 200, echo_cb, NULL); last = v; }
/* NEC frame for command 0x40 on D2, starting when asked */
static int ir_edges[80]; static int ir_n, ir_i, ir_level = 1;
static avr_cycle_count_t ir_cb(avr_t *a, avr_cycle_count_t when, void *p) {
    ir_level = !ir_level; avr_raise_irq(ir_irq, ir_level);
    if (ir_i < ir_n) return when + 16ULL * ir_edges[ir_i++];
    ir_level = 1; avr_raise_irq(ir_irq, 1); return 0; }
static void ir_frame(int cmd) {
    unsigned long data = ((unsigned long)(~cmd & 0xff) << 24) | ((unsigned long)cmd << 16) | 0xff00;
    ir_n = 0; ir_edges[ir_n++] = 9000; ir_edges[ir_n++] = 4500;
    for (int i = 0; i < 32; i++) { ir_edges[ir_n++] = 560; ir_edges[ir_n++] = (data >> i) & 1 ? 1690 : 560; }
    ir_edges[ir_n++] = 560; ir_i = 0; ir_level = 1;
    avr_cycle_timer_register_usec(avr, 100, ir_cb, NULL); }


static void uart_out(struct avr_irq_t *irq, uint32_t v, void *p) { putchar((char)v); fflush(stdout); }
static void pin_cb(struct avr_irq_t *irq, uint32_t v, void *p) {
    fprintf(stderr, "EDGE %s %lu %u\n", (char*)p, (unsigned long)avr->cycle, v);
}
int main(int argc, char **argv) {
    elf_firmware_t f = {{0}};
    elf_read_firmware(argv[1], &f);
    avr = avr_make_mcu_by_name("atmega328p");
    avr_init(avr);
    avr->frequency = 16000000;
    avr->avcc = 5000; avr->aref = 5000;
    avr_load_firmware(avr, &f);
    avr_irq_t *out = avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_OUTPUT);
    avr_irq_register_notify(out, uart_out, NULL);
    avr_irq_t *in = avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_INPUT);
    /* watch: argv[2] like "B1" etc, comma list */
    if (argc > 3 && strcmp(argv[3], "-")) {
        char *w = strdup(argv[3]); char *t = strtok(w, ",");
        while (t) { avr_irq_t *i = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ(t[0]), atoi(t+1));
            avr_irq_register_notify(i, pin_cb, strdup(t)); t = strtok(NULL, ","); }
    }
    echo_irq = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), 0);
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), 7), trig_cb, NULL);
    ir_irq = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), 2);
    avr_raise_irq(ir_irq, 1);
    avr_raise_irq(avr_io_getirq(avr, AVR_IOCTL_ADC_GETIRQ, ADC_IRQ_ADC0), 2500);
    avr_raise_irq(avr_io_getirq(avr, AVR_IOCTL_ADC_GETIRQ, ADC_IRQ_ADC1), 1000);
    /* script: argv[2], lines separated by '|' ; "~N" = wait N ms */
    char *script = strdup(argv[2]);
    uint64_t next = 16000 * 50; /* 50 ms boot */
    char *pos = script; int ms_wait = 0;
    uint64_t end_cycle = 0;
    for (;;) {
        int st = avr_run(avr);
        if (st == cpu_Done || st == cpu_Crashed) { fprintf(stderr, "cpu state %d\n", st); break; }
        if (avr->cycle >= next) {
            if (!*pos) { if (!end_cycle) end_cycle = avr->cycle + 16000ULL*200; if (avr->cycle > end_cycle) break; next = avr->cycle + 1600; continue; }
            if (*pos == '!') { pos++; ir_frame(0x40); continue; }
            if (*pos == '~') { pos++; ms_wait = strtol(pos, &pos, 10); next = avr->cycle + 16000ULL * ms_wait; continue; }
            char c = *pos++;
            if (c == '|') c = '\n';
            avr_raise_irq(in, (uint8_t)c);
            next = avr->cycle + 16000000/11520 + 20;
        }
    }
    return 0;
}
