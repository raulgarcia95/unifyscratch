# Programa de Unifyscratch para Arduino UNO

Programa propio (MIT) en C para el ATmega328P de la Arduino UNO, escrito a
partir de la hoja de datos del microcontrolador y de las de cada sensor. No
usa el núcleo de Arduino ni Firmata.

Se carga desde el editor con el botón «cargar el programa de Unifyscratch en
la placa» (`preInstall/stk500.mjs` habla con el cargador de arranque de la
placa, a 115200 o 57600 baudios). El .hex publicado está en
`static/extensions/arduino-uno/unifyscratch-uno.hex`.

## Compilar

`apt install gcc-avr avr-libc` y `make` en esta carpeta.

## Protocolo

Texto por USB a 115200 baudios, una orden por línea. Ver la cabecera de
`unifyscratch-uno.c`: `?` → `UN1`, `S` para todo, `K` cada 500 ms y
`Q id OP ...` para pines y kit de sensores (digital, analógico, PWM, servo,
tono, HC-SR04, DHT11, infrarrojos NEC, tira WS2812 de hasta 60 LED e I2C para
OLED, giroscopio, CO2 y barómetro). Si en 3 s no llega nada, apaga las salidas.

## Comprobado en simulador

Con simavr (`test-sim.c`): respuestas de las órdenes, servo de 1,47 ms cada
20 ms a 90°, tiempos de la tira WS2812 (0,375/0,75 µs en alto, 1,25 µs por
bit), tono de 1000 Hz, portadora IR de 38 kHz, lectura de un HC-SR04 (20 cm),
decodificación NEC y apagado al perder el enlace.
