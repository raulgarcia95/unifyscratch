# Unifyscratch

Unifyscratch es un editor de programación por bloques para el aula que reúne en un solo sitio extensiones de robots, placas e inteligencia artificial. Interfaz en español, catalán e inglés.

- Editor publicado: https://raulgarcia95.github.io/unifyscratch/
- Contacto: el creador de Unifyscratch (ver la ventana de bienvenida del editor).

## Cómo funcionan las extensiones propias de robots y placas

Estas extensiones se han escrito para Unifyscratch. Todas siguen la misma idea: **control en directo desde el navegador**. Cada bloque envía una orden al robot o a la placa en el momento en que se ejecuta, sin compilar ni copiar programas, y el navegador se conecta directamente al dispositivo:

- **Web Bluetooth**: conexión inalámbrica desde Chrome o Edge, sin instalar nada en el ordenador.
- **Web Serial / WebUSB**: conexión por cable USB, también desde el navegador.

Al pulsar la bandera roja, ocultar la página o desconectar, las extensiones detienen el dispositivo o, si este no tiene orden de parada, cancelan las órdenes pendientes. En el menú de bloques, un punto rojo o verde junto al nombre de la categoría indica si el dispositivo está conectado.

### Índice

| Extensión | Conexión | Qué necesita el dispositivo |
|---|---|---|
| [mBot2](#mbot2-makeblock) | Bluetooth o USB | Su firmware de fábrica |
| [Codey Rocky](#codey-rocky-makeblock) | Bluetooth o USB | Su firmware de fábrica |
| [Cutebot](#cutebot-elecfreaks) | Bluetooth o USB | Programa de Unifyscratch para la micro:bit (.hex) |
| [Micro:Shield](#microshield-makelearn) | Bluetooth o USB | Programa de Unifyscratch para la micro:bit (.hex) |
| [Kit de sensors + Micro:bit + Micro:Shield](#kit-de-sensors--microbit--microshield) | Bluetooth o USB | El mismo programa que Micro:Shield |
| [Wappsto:bit](#wappstobit-seluxit) | Bluetooth o USB | Programa de Unifyscratch para la micro:bit (.hex) |
| [ED1](#ed1-citilab) | USB | Su firmware de fábrica (MicroBlocks) |
| [Keyestudio ESP32](#keyestudio-esp32-plus) | USB | Firmware MicroBlocks (se instala una vez desde el navegador) |
| [Kit de sensors + Arduino UNO](#kit-de-sensors--arduino-uno) | USB | Programa de Unifyscratch (se carga con un botón desde el editor) |
| [LEGO SPIKE Prime](#lego-spike-prime) | Bluetooth | Firmware Pybricks (se instala una vez) |
| [Blue-Bot](#blue-bot-tts) | Bluetooth | Nada |
| [Tale-Bot Pro](#tale-bot-pro-matatalab) | Bluetooth | Nada |
| [Dash](#dash-wonder-workshop) | Bluetooth | Nada |
| [Edison V3](#edison-v3-microbric) | USB en vivo (luces, sonido, sensores) o programa sin cable | Nada más: Unifyscratch carga el programa puente y los programas por USB; botón «programar Edison» para que se mueva solo |

### mBot2 (Makeblock)

- **Conexión:** Bluetooth (Web Bluetooth) o cable USB (Web Serial, 115200 baudios).
- **Cómo funciona:** el CyberPi del mBot2 habla el protocolo de tramas de Makeblock (`F3 … F4`, con longitud y sumas de control). Unifyscratch pone el robot en «modo en directo» con una trama de cambio de modo y después envía, en cada bloque, una trama que pide al robot ejecutar una llamada corta de su API de Python (por ejemplo, mover los motores, encender los LED o leer un sensor). Cuando el bloque es un reportero, el robot contesta con el valor.
- **Qué necesita:** nada; funciona con el firmware de fábrica.
- **Cómo se creó:** transporte propio (`makeblock-f3-transport.mjs`) escrito a partir del formato de las tramas, observable en la comunicación con el robot. Probado con un mBot2 real por Bluetooth y por USB.

### Codey Rocky (Makeblock)

- **Conexión:** Bluetooth (Web Bluetooth) o cable USB (Web Serial).
- **Cómo funciona:** usa el mismo protocolo de tramas de Makeblock que el mBot2. La diferencia es el modo en directo: Codey necesita su propio código de modo, se reinicia al recibirlo y, cuando avisa de que está listo, ejecuta una llamada de Python de su API (`codey` y `rocky`) por cada bloque. Unifyscratch deja una pequeña pausa entre envíos y comprueba periódicamente que el enlace sigue vivo; si el robot deja de responder, vuelve a activar el modo en directo o marca la desconexión.
- **Qué necesita:** nada; funciona con el firmware de fábrica.
- **Cómo se creó:** código propio sobre el mismo transporte que el mBot2. El código de modo y los nombres de las funciones se averiguaron estudiando cómo se comunica mBlock 5 con el robot, tomando solo esos datos de interoperabilidad. Probado con un Codey Rocky real por Bluetooth.

### Cutebot (ELECFREAKS)

- **Conexión:** Bluetooth (servicio UART de la micro:bit) o cable USB (Web Serial).
- **Cómo funciona:** la micro:bit del Cutebot lleva un programa de Unifyscratch que recibe órdenes de texto de una línea (motores, faros, LED, servos, pantalla, sonido…) y envía cada 100 ms una línea con los sensores (ultrasonidos, siguelíneas, botones, inclinación, luz, temperatura, brújula…). Si deja de recibir mensajes durante 1,5 s o se corta el Bluetooth, para los motores. También incluye los bloques básicos de la micro:bit.
- **Qué necesita:** cargar una vez el `.hex` de Unifyscratch en la micro:bit (se descarga desde la guía de la extensión). Sirve para micro:bit V1 y V2.
- **Cómo se creó:** firmware propio en MakeCode ([firmware/cutebot](firmware/cutebot)) y extensión propia. Los datos de hardware (direcciones I2C y pines del robot) proceden de la biblioteca pública de ELECFREAKS, con licencia MIT.

### Micro:Shield (Make&Learn)

- **Conexión:** Bluetooth o cable USB, con el mismo protocolo de texto que el Cutebot.
- **Cómo funciona:** el programa de Unifyscratch en la micro:bit controla el chip PCA9685 de la placa (motores de corriente continua, motores paso a paso y servos) y los pines libres de la micro:bit (digital, analógico, PWM, ultrasonidos, tira de LED). Para los motores si se pierde la conexión.
- **Qué necesita:** cargar una vez el `.hex` de Unifyscratch en la micro:bit.
- **Cómo se creó:** firmware propio en MakeCode ([firmware/microshield](firmware/microshield)). El mapa de canales del PCA9685, la fórmula de los servos y las fases de los motores paso a paso proceden de la biblioteca pública de Make&Learn (MIT), como se indica en el README del firmware.

### Kit de sensors + Micro:bit + Micro:Shield

- **Conexión:** la misma que Micro:Shield; las dos extensiones comparten una sola conexión.
- **Cómo funciona:** reúne los sensores y actuadores de los kits de micro:bit en una sola extensión: cada bloque solo pide el puerto y qué hacer, como en MakeCode. El programa de la micro:bit lee y controla los módulos (pantalla OLED, giroscopio, sensores de CO2, presión, temperatura y humedad, mando de infrarrojos, ultrasonidos, LED…).
- **Qué necesita:** el mismo `.hex` que Micro:Shield.
- **Cómo se creó:** código propio. Los registros y fórmulas de cada sensor se han escrito a partir de sus hojas de datos públicas (SSD1306, MPU6050, CCS811, BMP280, BMP180, DHT11, protocolo NEC de infrarrojos).

### Wappsto:bit (Seluxit)

- **Conexión:** Bluetooth o cable USB, con el mismo protocolo de texto que el Cutebot.
- **Cómo funciona:** los bloques de la micro:bit funcionan en directo y los bloques de Wappsto envían y reciben datos de la nube a través de la placa, con la que el programa de la micro:bit habla por I2C. También admite sensores del kit en los pines P0 a P2.
- **Qué necesita:** cargar una vez el `.hex` de Unifyscratch en la micro:bit, y una cuenta Wappsto para la parte de nube.
- **Cómo se creó:** firmware propio en MakeCode ([firmware/wappsto-bit](firmware/wappsto-bit)). El formato de las tramas I2C sigue la extensión oficial de MakeCode de Wappsto (MIT), reimplementado sin copiar su código.

### ED1 (Citilab)

- **Conexión:** cable USB (Web Serial, 115200 baudios).
- **Cómo funciona:** la ED1 se vende con MicroBlocks, y Unifyscratch habla el mismo protocolo serie que el editor de MicroBlocks. Al conectar, comprueba que la placa es una ED1 y guarda en ella unos programas auxiliares muy pequeños, generados con un ensamblador propio de código de MicroBlocks. Cada bloque da valor a unas variables y arranca uno de esos programas, igual que cuando se pulsa un bloque en MicroBlocks. Los programas solo se escriben si han cambiado. Incluye los bloques del kit de sensores.
- **Qué necesita:** nada; funciona con el firmware de fábrica.
- **Cómo se creó:** transporte y ensamblador propios (`microblocks-transport.mjs`). De MicroBlocks (MPL-2.0) solo se usan los números del protocolo, el formato de instrucciones y los datos de hardware de la ED1 (pines, registros, secuencia de pasos de los motores); no se copia su código. Los programas auxiliares se probaron en la máquina virtual real de MicroBlocks.

### Keyestudio ESP32 PLUS

- **Conexión:** cable USB, igual que la ED1.
- **Cómo funciona:** igual que la ED1: protocolo de MicroBlocks y programas auxiliares guardados al conectar. Ofrece bloques de pines y los bloques del kit de sensores.
- **Qué necesita:** instalar una vez el firmware de MicroBlocks desde el navegador (microblocks.fun, «actualizar firmware», placa «ESP32»).
- **Cómo se creó:** código propio, compartido con la ED1.

### Kit de sensors + Arduino UNO

- **Conexión:** cable USB (Web Serial, 115200 baudios).
- **Cómo funciona:** la placa ejecuta un programa de Unifyscratch que recibe órdenes de texto (pines digitales y analógicos, PWM, servo, tono, ultrasonidos, DHT11, infrarrojos, tira de LED, I2C) y apaga las salidas si deja de recibir mensajes durante 3 s. El programa se carga en la placa con un botón del propio editor, sin el IDE de Arduino: Unifyscratch habla con el cargador de arranque de la placa (protocolo STK500).
- **Qué necesita:** pulsar una vez el botón «cargar el programa de Unifyscratch en la placa».
- **Cómo se creó:** programa propio en C para el ATmega328P ([firmware/arduino-uno](firmware/arduino-uno)), escrito a partir de la hoja de datos del microcontrolador y de las de los sensores. No usa el núcleo de Arduino ni Firmata. El cargador (`stk500.mjs`) es propio y está escrito a partir de la nota de aplicación AVR061 de Atmel.

La tarjeta «Arduino (original)» es otra extensión, de terceros (ver más abajo).

### LEGO SPIKE Prime

- **Conexión:** Bluetooth (Web Bluetooth).
- **Cómo funciona:** el hub lleva el firmware libre Pybricks. Unifyscratch abre su consola de MicroPython (REPL) por Bluetooth y escribe una línea corta por bloque; el hub contesta a cada línea, de modo que se espera la respuesta antes de enviar la siguiente. Los movimientos largos de los motores se arrancan sin bloquear, para poder leer sensores mientras tanto.
- **Qué necesita:** instalar una vez Pybricks en el hub desde code.pybricks.com (se puede volver al firmware de LEGO).
- **Cómo se creó:** transporte propio (`pybricks-transport.mjs`) escrito a partir de la descripción pública del perfil Bluetooth de Pybricks.

### Blue-Bot (TTS)

- **Conexión:** Bluetooth (Web Bluetooth).
- **Cómo funciona:** cada bloque envía una trama que equivale a pulsar una tecla del robot (avanzar, retroceder, girar 45°, 90° o 135°…). El robot no avisa al terminar, así que los bloques esperan la duración habitual del movimiento (ajustable).
- **Qué necesita:** nada.
- **Cómo se creó:** TTS no publica el protocolo. Se tomaron solo los datos de interoperabilidad (servicio Bluetooth, formato de trama y códigos de tecla) que muestran del mismo modo dos proyectos públicos independientes (la interfaz Blue-Bot de Vittascience y `bluebot-python`), sin copiar su código.

### Tale-Bot Pro (Matatalab)

- **Conexión:** Bluetooth (Web Bluetooth).
- **Cómo funciona:** tramas con suma de control CRC-16 sobre el servicio UART del robot: moverse, girar, bailar, acciones, pitidos, melodías y color de los ojos. El robot avisa cuando termina cada orden, y los bloques esperan ese aviso.
- **Qué necesita:** nada.
- **Cómo se creó:** Matatalab no publica el protocolo. Los datos de interoperabilidad se obtuvieron del editor web público de Matatalab, que controla en directo su robot hermano MatataBot; no se copia su código. Probado con un Tale-Bot Pro real.

### Dash (Wonder Workshop)

- **Conexión:** Bluetooth (Web Bluetooth).
- **Cómo funciona:** los movimientos usan la orden «move» de Dash, que lleva la duración dentro del paquete, de modo que el robot se para solo aunque se pierda el Bluetooth. Cada bloque dura como máximo 5 s.
- **Qué necesita:** nada.
- **Cómo se creó:** Wonder Workshop no publica el protocolo. Los identificadores y formatos de las órdenes coinciden en dos proyectos comunitarios independientes (morseapi, Apache-2.0, y dash, MIT); solo se reutilizan esos datos del protocolo.

### Edison V3 (Microbric)

- **Conexión:** cable USB (WebUSB) para el modo en vivo; sin cable cuando se le carga un programa.
- **Cómo funciona:** en vivo, el robot ejecuta un pequeño programa puente que recibe números por USB, ejecuta la orden correspondiente y la confirma: luces, pitido y sensores. Si al conectar el robot no tiene el puente, Unifyscratch lo compila y lo graba por USB automáticamente. Con el cable USB conectado el Edison V3 no mueve las ruedas (lo indica Microbric en la app EdPy V3), así que los bloques de movimiento no se envían en vivo y avisan de ello. Para que se desplace, el botón «programar Edison» convierte el programa de la bandera verde del objeto en un programa EdPy (bucles, esperas, condiciones, variables y bloques del Edison), lo compila en el navegador y lo graba en el robot por USB; después se desconecta el cable y se ejecuta con el botón triángulo.
- **Qué necesita:** solo el cable USB y Chrome o Edge. No hace falta la app EdPy (sigue disponible el enlace y la opción de copiar el código para quien prefiera usarla).
- **Cómo se creó:** programa puente, conversor a EdPy, compilador a bytecode MicroPython (.mpy v6, comprobado byte a byte contra mpy-cross 1.27 y contra el compilador de Microbric) y extensión propios ([edison-mpy.mjs](src/lib/libraries/extensions/preInstall/edison-mpy.mjs)). El formato de los paquetes USB y de la grabación es el que usa la app web oficial de Microbric; la tabla de constantes y nombres del firmware v1.5.0 está en [edison-names.mjs](src/lib/libraries/extensions/preInstall/edison-names.mjs).

### Extensiones de robots y placas que no son propias

Estas se incluyen tal como las publicaron sus autores (ver [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)):

- **Arduino (original)**: extensión `xcx-arduino` de Koji Yokokawa. Usa el protocolo Firmata y necesita cargar StandardFirmata en la placa.
- **SPIKE Essential, LEGO BLE Device, Powered UP, CONTROL+, DUPLO, Mario, Luigi, Peach y mando Powered UP**: extensiones de bricklife. Unifyscratch solo ha añadido una capa propia para que se conecten por Web Bluetooth desde el navegador, sin Scratch Link, y la traducción de sus bloques.
- **Micro:bit More**: extensión de Koji Yokokawa con su propio firmware.
- **EV3, BOOST y WeDo 2.0**: extensiones de Scratch. EV3 sigue necesitando Scratch Link.

### Sobre la autoría

Las extensiones de los apartados anteriores (salvo las del último) son código original escrito desde cero para Unifyscratch. Para que puedan hablar con cada robot o placa se han usado únicamente **datos de interoperabilidad**: formatos de trama, identificadores de Bluetooth, códigos de orden, pines y registros. Esos datos proceden de documentación pública, hojas de datos de los fabricantes, bibliotecas abiertas (citadas en cada apartado con su licencia) y la observación de cómo se comunica cada dispositivo. No se ha copiado código propietario ni código de otros proyectos, y las fuentes consultadas se citan arriba y en el código.

## Origen y licencia

Unifyscratch es una **versión modificada** de [scratch-gui](https://github.com/scratchfoundation/scratch-gui) de la Scratch Foundation, a través de [Xcratch](https://github.com/xcratch/xcratch) de Koji Yokokawa. Se modificó a partir de 2026 para añadir la biblioteca de extensiones curada, extensiones propias de robots y placas, guías de conexión y traducciones; el historial de cambios está en este repositorio.

Se distribuye con licencia [AGPL-3.0](LICENSE), sin ninguna garantía. Los créditos y licencias de cada componente de terceros están en [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Unifyscratch no es un producto oficial de Scratch ni está respaldado por la Scratch Foundation ni por el MIT (ver [TRADEMARK](TRADEMARK)). LEGO, micro:bit, Makeblock y los demás nombres de robots y placas son marcas de sus propietarios, que no patrocinan ni respaldan este proyecto; se citan solo para indicar compatibilidad.

## Desarrollo

Requiere Git y Node.js.

```bash
npm ci
npm start          # editor en http://localhost:8601/
npm run test:hardware
```

- Cómo funcionan las extensiones: [docs/unifiscratch.md](docs/unifiscratch.md)
- Estado de cada extensión: [docs/extensions-audit.md](docs/extensions-audit.md)
- Cómo se publica el sitio: [docs/publication.md](docs/publication.md)
