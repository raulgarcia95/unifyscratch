# Builds the Unifyscratch firmware for Arduino UNO with avr-gcc + avr-libc
# (Debian/Ubuntu: apt install gcc-avr avr-libc). Output: the .hex that the
# web editor loads into the board.
MCU = atmega328p
F_CPU = 16000000UL
OUT = ../../static/extensions/arduino-uno/unifyscratch-uno.hex
CFLAGS = -mmcu=$(MCU) -DF_CPU=$(F_CPU) -Os -Wall -Wextra -std=gnu99 -ffunction-sections -fdata-sections

$(OUT): unifyscratch-uno.c
	mkdir -p $(dir $(OUT))
	avr-gcc $(CFLAGS) -Wl,--gc-sections -o unifyscratch-uno.elf $<
	avr-objcopy -O ihex -R .eeprom unifyscratch-uno.elf $@
	avr-size unifyscratch-uno.elf
	rm -f unifyscratch-uno.elf
