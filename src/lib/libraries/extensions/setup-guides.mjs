/* eslint-disable max-len */
// Preparation guides for extensions that cannot be used just by adding them:
// they need a bridge program, a firmware or a helper application.
//
// The table lives outside the extension modules so it also covers the curated
// originals (LEGO, Microbit More), whose code is pinned by hash.
// Arduino (yokobond's xcx-arduino) has no guide on purpose: it behaves exactly
// like the original, which asks nothing when it is added.
// Texts are [English, Spanish, Catalan]. Steps may contain [text](url) links.

export const SETUP_GUIDE_EVENT = 'unifiscratch-setup-guide';

export const openSetupGuide = (id, extra = {}) => {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent(SETUP_GUIDE_EVENT, {detail: {...extra, id}}));
    }
};

export const pickText = (text, locale) => {
    if (!Array.isArray(text)) return text;
    const language = String(locale || 'en').split('-')[0];
    return text[{es: 1, ca: 2}[language] || 0];
};

const EDPY_URL = 'https://www.edpyapp.com/v3/';
const BRIDGE_FILE = 'unifyscratch-puente-edison-v3.py';
const BRIDGE_PATH = `static/extensions/edison/${BRIDGE_FILE}`;
const SCRATCH_LINK_URL = 'https://scratch.mit.edu/download/scratch-link';
const MICROBIT_MORE_HEX = 'https://github.com/microbit-more/pxt-mbit-more-v2/releases/download/0.2.5/microbit-mbit-more-v2-0_2_5.hex';
const CUTEBOT_HEX_FILE = 'unifyscratch-cutebot.hex';
const CUTEBOT_HEX_PATH = `static/extensions/cutebot/${CUTEBOT_HEX_FILE}`;
const WAPPSTO_HEX_FILE = 'unifyscratch-wappsto-bit.hex';
const WAPPSTO_HEX_PATH = `static/extensions/wappsto-bit/${WAPPSTO_HEX_FILE}`;
// Official Wappsto:bit getting-started video, linked from the README of
// wappsto/pxt-wappsto. The old https://bit.wappsto.com/setup page no longer works.
const WAPPSTO_SETUP_URL = 'https://www.youtube.com/watch?v=GCt_CLVkZNs';
const MICROSHIELD_HEX_FILE = 'unifyscratch-microshield.hex';
const MICROSHIELD_HEX_PATH = `static/extensions/microshield/${MICROSHIELD_HEX_FILE}`;
const MICROBLOCKS_URL = 'https://microblocks.fun/run/microblocks.html';
const MBLOCK_URL = 'https://mblock.cc/';
const PYBRICKS_CODE_URL = 'https://code.pybricks.com/';
const KEYESTUDIO_URL = 'https://docs.keyestudio.com/projects/KS5016/en/latest/docs/';

const FIRST_TIME = ['1. Prepare it (only the first time)', '1. Prepararlo (solo la primera vez)', '1. Preparar-lo (només la primera vegada)'];
const EVERY_TIME = ['2. Use it in Unifyscratch (every time)', '2. Usarlo en Unifyscratch (cada vez)', '2. Fer-lo servir a Unifyscratch (cada vegada)'];
const CLOSE_TAB = ['Close that tab or program: only one application at a time can use the USB port.', 'Cierra esa pestaña o programa: solo una aplicación a la vez puede usar el puerto USB.', 'Tanca aquesta pestanya o programa: només una aplicació alhora pot fer servir el port USB.'];
const CHROME_USB = ['Connect it by USB and use Chrome or Edge.', 'Conéctalo por USB y usa Chrome o Edge.', 'Connecta’l per USB i fes servir Chrome o Edge.'];
const LAST_ERROR = ['If it does not connect, look at the «last connection error» block.', 'Si no conecta, mira el bloque «último error de conexión».', 'Si no connecta, mira el bloc «últim error de connexió».'];
const connectBlock = (en, es, ca) => [`Press the button «${en}» and choose the device in the browser window.`, `Pulsa el botón «${es}» y elige el dispositivo en la ventana del navegador.`, `Prem el botó «${ca}» i tria el dispositiu a la finestra del navegador.`];

const guideLink = ['How to prepare it', 'Cómo prepararlo', 'Com preparar-lo'];
const BLUETOOTH_GUIDE_LINK = ['How to connect it (Bluetooth from Chrome or Edge, nothing to install)', 'Cómo conectarlo (Bluetooth desde Chrome o Edge, sin instalar nada)', 'Com connectar-lo (Bluetooth des de Chrome o Edge, sense instal·lar res)'];

// ---------- Scratch Link: LEGO, EV3, BOOST, WeDo 2.0, Force and Acceleration ----------
const SCRATCH_LINK_LABEL = ['Download Scratch Link', 'Descargar Scratch Link', 'Descarregar Scratch Link'];
const scratchLinkGuide = (name, turnOn) => ({
    name,
    intro: [`${name} connects through Scratch Link, a small free application that must be running on the computer.`, `${name} se conecta mediante Scratch Link, una pequeña aplicación gratuita que debe estar en marcha en el ordenador.`, `${name} es connecta amb Scratch Link, una petita aplicació gratuïta que ha d’estar en marxa a l’ordinador.`],
    actions: [{type: 'link', href: SCRATCH_LINK_URL, label: SCRATCH_LINK_LABEL}],
    sections: [
        {title: FIRST_TIME,
            steps: [
                [`Download and install [Scratch Link](${SCRATCH_LINK_URL}) (Windows or macOS).`, `Descarga e instala [Scratch Link](${SCRATCH_LINK_URL}) (Windows o macOS).`, `Descarrega i instal·la [Scratch Link](${SCRATCH_LINK_URL}) (Windows o macOS).`]
            ]},
        {title: EVERY_TIME,
            steps: [
                ['Open Scratch Link (its icon appears next to the clock) and turn on the computer’s Bluetooth.', 'Abre Scratch Link (su icono aparece junto al reloj) y activa el Bluetooth del ordenador.', 'Obre Scratch Link (la seva icona apareix al costat del rellotge) i activa el Bluetooth de l’ordinador.'],
                turnOn,
                ['Press the orange warning button next to the extension’s name in the block palette, then «Connect».', 'Pulsa el botón naranja de aviso junto al nombre de la extensión en la paleta de bloques y después «Conectar».', 'Prem el botó taronja d’avís al costat del nom de l’extensió a la paleta de blocs i després «Connecta».']
            ]}
    ],
    note: ['Scratch Link does not exist for every system: on Chromebooks and Linux these robots cannot connect.', 'Scratch Link no existe para todos los sistemas: en Chromebook y Linux estos robots no pueden conectarse.', 'Scratch Link no existeix per a tots els sistemes: a Chromebook i Linux aquests robots no es poden connectar.']
});
// ---------- Web Bluetooth: LEGO BLE hubs, WeDo 2.0, Force and Acceleration ----------
// Chrome and Edge connect to these directly. Scratch Link is only a fallback
// (used when it is running, needed in browsers without Web Bluetooth), so the
// guide does not open by itself when the extension is added.
const webBluetoothGuide = (name, turnOn) => ({
    name,
    openOnAdd: false,
    linkText: BLUETOOTH_GUIDE_LINK,
    intro: [`${name} connects by Bluetooth directly from Chrome or Edge: there is nothing to install.`, `${name} se conecta por Bluetooth directamente desde Chrome o Edge: no hay que instalar nada.`, `${name} es connecta per Bluetooth directament des de Chrome o Edge: no cal instal·lar res.`],
    actions: [],
    sections: [
        {title: ['1. Prepare it', '1. Prepararlo', '1. Preparar-lo'],
            steps: [
                ['Use Chrome or Edge and turn on the computer’s Bluetooth.', 'Usa Chrome o Edge y activa el Bluetooth del ordenador.', 'Fes servir Chrome o Edge i activa el Bluetooth de l’ordinador.']
            ]},
        {title: EVERY_TIME,
            steps: [
                turnOn,
                ['Press the orange warning button next to the extension’s name in the block palette.', 'Pulsa el botón naranja de aviso junto al nombre de la extensión en la paleta de bloques.', 'Prem el botó taronja d’avís al costat del nom de l’extensió a la paleta de blocs.'],
                ['Choose the device in the browser window and press «Pair». Then press «Connect» in Unifyscratch.', 'Elige el dispositivo en la ventana del navegador y pulsa «Emparejar». Después pulsa «Conectar» en Unifyscratch.', 'Tria el dispositiu a la finestra del navegador i prem «Emparellar». Després prem «Connecta» a Unifyscratch.']
            ]}
    ],
    note: ['Scratch Link is not needed. It is only used if it is already open on the computer, or in browsers without Web Bluetooth, such as Firefox or Safari.', 'No hace falta Scratch Link. Solo se usa si ya está abierto en el ordenador, o en navegadores sin Bluetooth web, como Firefox o Safari.', 'No cal Scratch Link. Només es fa servir si ja és obert a l’ordinador, o en navegadors sense Bluetooth web, com Firefox o Safari.']
});
const PRESS_HUB = ['Switch on the hub and press its button so that its light blinks.', 'Enciende el hub y pulsa su botón para que la luz parpadee.', 'Encén el hub i prem el botó perquè la llum parpellegi.'];
const SWITCH_ON = ['Switch on the device and keep it close to the computer.', 'Enciende el dispositivo y mantenlo cerca del ordenador.', 'Encén el dispositiu i mantén-lo a prop de l’ordinador.'];

// ---------- Makeblock: live-mode protocol (USB or Bluetooth) ----------
const PRIVACY_LINK = ['Data and privacy', 'Datos y privacidad', 'Dades i privadesa'];
const MINORS_NOTE = ['With underage students, use it only with your school’s authorisation, and do not type personal data.', 'Con alumnado menor de edad, úsala solo con autorización del centro y no escribas datos personales.', 'Amb alumnat menor d’edat, fes-la servir només amb autorització del centre i no hi escriguis dades personals.'];
const OPENAI_KEYS_URL = 'https://platform.openai.com/api-keys';
const GEMINI_KEYS_URL = 'https://aistudio.google.com/apikey';
const onlineAiGuide = (name, service, keysUrl, keyStep, localService = [service, service]) => ({
    name,
    linkText: PRIVACY_LINK,
    warning: [`The texts, images and sounds you give these blocks are sent to ${service}, which processes them under its own terms.`, `Los textos, imágenes y sonidos que des a estos bloques se envían a ${localService[0]}, que los trata según sus propias condiciones.`, `Els textos, imatges i sons que donis a aquests blocs s’envien a ${localService[1]}, que els tracta segons les seves pròpies condicions.`],
    intro: ['It needs an API key in the name of the teacher or the school.', 'Necesita una clave de API a nombre del docente o del centro.', 'Necessita una clau d’API a nom del docent o del centre.'],
    actions: [{type: 'link', href: keysUrl, label: ['Get an API key', 'Conseguir una clave de API', 'Aconseguir una clau d’API']}],
    sections: [
        {title: ['Before using it', 'Antes de usarla', 'Abans de fer-la servir'],
            steps: [
                keyStep,
                ['Do not save the key in projects that you share: anyone with the project could use it.', 'No guardes la clave en proyectos que compartas: cualquiera que tenga el proyecto podría usarla.', 'No desis la clau en projectes que comparteixis: qualsevol que tingui el projecte la podria fer servir.']
            ]}
    ],
    note: MINORS_NOTE
});

const makeblockGuide = (name, usb, bluetooth) => ({
    name,
    warning: [`This extension uses the Makeblock live mode by USB or Bluetooth, the same one mBlock uses. Close mBlock and mLink first so the robot is free.`, `Esta extensión usa el modo en vivo de Makeblock por USB o Bluetooth, el mismo que usa mBlock. Cierra antes mBlock y mLink para que el robot quede libre.`, `Aquesta extensió fa servir el mode en directe de Makeblock per USB o Bluetooth, el mateix que fa servir mBlock. Tanca abans mBlock i mLink perquè el robot quedi lliure.`],
    intro: [`${name} needs up-to-date firmware from Makeblock. It connects by USB cable or by Bluetooth.`, `${name} necesita el firmware de Makeblock actualizado. Se conecta por cable USB o por Bluetooth.`, `${name} necessita el firmware de Makeblock actualitzat. Es connecta per cable USB o per Bluetooth.`],
    actions: [{type: 'link', href: MBLOCK_URL, label: ['Open mBlock', 'Abrir mBlock', 'Obrir mBlock']}],
    sections: [
        {title: FIRST_TIME,
            steps: [
                [`Connect the robot by USB and update its firmware with [mBlock](${MBLOCK_URL}).`, `Conecta el robot por USB y actualiza su firmware con [mBlock](${MBLOCK_URL}).`, `Connecta el robot per USB i actualitza’n el firmware amb [mBlock](${MBLOCK_URL}).`],
                CLOSE_TAB
            ]},
        {title: EVERY_TIME,
            steps: [
                ['By USB: connect the cable, switch the robot on and use Chrome or Edge.', 'Por USB: conecta el cable, enciende el robot y usa Chrome o Edge.', 'Per USB: connecta el cable, encén el robot i fes servir Chrome o Edge.'],
                connectBlock(...usb),
                ['By Bluetooth: switch the robot on, keep it close and turn on the computer’s Bluetooth. Use Chrome or Edge.', 'Por Bluetooth: enciende el robot, tenlo cerca y activa el Bluetooth del ordenador. Usa Chrome o Edge.', 'Per Bluetooth: encén el robot, tingues-lo a prop i activa el Bluetooth de l’ordinador. Fes servir Chrome o Edge.'],
                connectBlock(...bluetooth)
            ]}
    ],
    note: [`The computer needs its own Bluetooth (the Makeblock USB Bluetooth dongle is not used). ${LAST_ERROR[0]}`, `El ordenador necesita Bluetooth propio (no se usa la llave Bluetooth USB de Makeblock). ${LAST_ERROR[1]}`, `L’ordinador necessita Bluetooth propi (no es fa servir la clau Bluetooth USB de Makeblock). ${LAST_ERROR[2]}`]
});

const guides = {
    edisonV3: {
        name: 'Edison V3',
        intro: ['Edison V3 can be used in two ways, both with the USB cable and Chrome or Edge, without installing anything. Live, connected to the computer (the main way): Scratch turns its lights on, makes it beep and reads its sensors at once. With the cable plugged in, Edison does not turn its wheels (Microbric designed it so), so to make it drive use the «program Edison» button: it loads your blocks on the robot and Edison runs them on its own, without the cable.', 'El Edison V3 se puede usar de dos maneras, las dos con el cable USB y Chrome o Edge, sin instalar nada. En vivo, conectado al ordenador (la forma principal): Scratch enciende sus luces, lo hace pitar y lee sus sensores al momento. Con el cable conectado el Edison no mueve las ruedas (así lo diseñó Microbric), así que para que se desplace usa el botón «programar Edison»: carga tus bloques en el robot y el Edison los ejecuta solo, sin cable.', 'L’Edison V3 es pot fer servir de dues maneres, totes dues amb el cable USB i Chrome o Edge, sense instal·lar res. En viu, connectat a l’ordinador (la forma principal): Scratch encén els seus llums, el fa xiular i llegeix els seus sensors a l’instant. Amb el cable connectat l’Edison no mou les rodes (així ho va dissenyar Microbric), de manera que perquè es desplaci fes servir el botó «programa l’Edison»: carrega els teus blocs al robot i l’Edison els executa sol, sense cable.'],
        actions: [
            {type: 'copy', path: BRIDGE_PATH, label: ['Copy bridge program', 'Copiar programa puente', 'Copiar el programa pont']},
            {type: 'download', path: BRIDGE_PATH, file: BRIDGE_FILE, label: ['Download bridge program', 'Descargar programa puente', 'Descarregar el programa pont']},
            {type: 'link', href: EDPY_URL, label: ['Open EdPy V3', 'Abrir EdPy V3', 'Obrir EdPy V3']}
        ],
        sections: [
            {title: ['1. Live by USB: lights, sound and sensors', '1. En vivo por USB: luces, sonido y sensores', '1. En viu per USB: llums, so i sensors'],
                steps: [
                    ['Connect Edison to the computer with the USB cable and switch it on.', 'Conecta el Edison al ordenador con el cable USB y enciéndelo.', 'Connecta l’Edison a l’ordinador amb el cable USB i encén-lo.'],
                    ['Press «connect Edison V3 by USB» and choose Edison in the browser window. The first time, Unifyscratch loads its small bridge program on the robot by itself (it replaces the program Edison had).', 'Pulsa «conectar Edison V3 por USB» y elige el Edison en la ventana del navegador. La primera vez, Unifyscratch carga solo su pequeño programa puente en el robot (sustituye el programa que tuviera el Edison).', 'Prem «connecta Edison V3 per USB» i tria l’Edison a la finestra del navegador. La primera vegada, Unifyscratch carrega sol el seu petit programa pont al robot (substitueix el programa que tingués l’Edison).'],
                    ['Lights, beep and sensors answer at once; the movement blocks only remind you to use «program Edison». The red flag stops Edison. If you press the square button on the robot, connect again.', 'Luces, pitido y sensores responden al momento; los bloques de movimiento solo te recuerdan que uses «programar Edison». La bandera roja detiene el Edison. Si pulsas el botón cuadrado del robot, vuelve a conectar.', 'Llums, xiulet i sensors responen a l’instant; els blocs de moviment només et recorden que facis servir «programa l’Edison». La bandera vermella atura l’Edison. Si prems el botó quadrat del robot, torna a connectar.']
                ]},
            {title: ['2. On its own, without the cable: program Edison', '2. Solo, sin cable: programar el Edison', '2. Sol, sense cable: programar l’Edison'],
                steps: [
                    ['Build the program with the Edison blocks under «when green flag clicked» (loops, waits, conditions and variables are allowed).', 'Monta el programa con los bloques del Edison debajo de «al hacer clic en la bandera verde» (se pueden usar bucles, esperas, condiciones y variables).', 'Munta el programa amb els blocs de l’Edison sota «quan es faci clic a la bandera verda» (es poden fer servir bucles, esperes, condicions i variables).'],
                    ['Press «program Edison to run without the cable», then «Load on Edison by USB» and choose Edison.', 'Pulsa «programar Edison para que funcione sin cable», después «Cargar en el Edison por USB» y elige el Edison.', 'Prem «programa l’Edison perquè funcioni sense cable», després «Carregar a l’Edison per USB» i tria l’Edison.'],
                    ['Unplug the USB cable, put Edison on the floor and press the triangle button to start (square to stop).', 'Desconecta el cable USB, deja el Edison en el suelo y pulsa el botón triángulo para empezar (cuadrado para parar).', 'Desconnecta el cable USB, deixa l’Edison a terra i prem el botó triangle per començar (quadrat per aturar).']
                ]}
        ],
        note: ['If Edison does not answer, switch it off and on, close other pages that use it (such as EdPy) and check the «last connection error» block. The bridge program can also be loaded by hand with the official EdPy V3 app.', 'Si el Edison no responde, apágalo y enciéndelo, cierra otras páginas que lo usen (como EdPy) y mira el bloque «último error de conexión». El programa puente también se puede cargar a mano con la app oficial EdPy V3.', 'Si l’Edison no respon, apaga’l i encén-lo, tanca altres pàgines que el facin servir (com EdPy) i mira el bloc «últim error de connexió». El programa pont també es pot carregar a mà amb l’app oficial EdPy V3.']
    },
    ed1Board: {
        name: 'ED1',
        intro: ['The ED1 works with the MicroBlocks firmware it comes with. You do not need to install anything else.', 'La ED1 funciona con el firmware MicroBlocks que trae de fábrica. No hace falta instalar nada más.', 'L’ED1 funciona amb el firmware MicroBlocks que porta de fàbrica. No cal instal·lar res més.'],
        actions: [{type: 'link', href: MICROBLOCKS_URL, label: ['Open MicroBlocks', 'Abrir MicroBlocks', 'Obrir MicroBlocks']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Only if the ED1 has another firmware (for example MicroPython) or a very old one: open MicroBlocks, connect the board and use «update firmware on board» in the gear menu.', 'Solo si la ED1 tiene otro firmware (por ejemplo MicroPython) o uno muy antiguo: abre MicroBlocks, conecta la placa y usa «actualizar firmware de la placa» en el menú del engranaje.', 'Només si l’ED1 té un altre firmware (per exemple MicroPython) o un de molt antic: obre MicroBlocks, connecta la placa i fes servir «actualitza el firmware de la placa» al menú de l’engranatge.'],
                    CLOSE_TAB
                ]},
            {title: EVERY_TIME,
                steps: [
                    CHROME_USB,
                    connectBlock('connect ED1 by USB', 'conectar ED1 por USB', 'connecta ED1 per USB'),
                    ['The first time, Unifyscratch saves a few small helper programs on the ED1; it takes a few seconds. The red flag stops the motors and the sound.', 'La primera vez, Unifyscratch guarda en la ED1 unos pequeños programas de ayuda; tarda unos segundos. La bandera roja detiene los motores y el sonido.', 'La primera vegada, Unifyscratch desa a l’ED1 uns petits programes d’ajuda; triga uns segons. La bandera vermella atura els motors i el so.'],
                    ['Sensor kit: digital modules on ports D1-D4, analog sensors on A1-A4 and I2C modules (CO2, barometer) on the I2C connector. The IR remote works with the board’s own receiver.', 'Kit de sensores: módulos digitales en los puertos D1-D4, sensores analógicos en A1-A4 y módulos I2C (CO2, barómetro) en el conector I2C. El mando IR funciona con el receptor de la propia placa.', 'Kit de sensors: mòduls digitals als ports D1-D4, sensors analògics a A1-A4 i mòduls I2C (CO2, baròmetre) al connector I2C. El comandament IR funciona amb el receptor de la mateixa placa.']
                ]}
        ],
        note: LAST_ERROR
    },
    arduinoUno: {
        name: 'Arduino UNO',
        warning: ['Loading the Unifyscratch program replaces the program the board had (for example StandardFirmata). You can load another one later with the Arduino IDE.', 'Al cargar el programa de Unifyscratch se sustituye el programa que tuviera la placa (por ejemplo StandardFirmata). Más adelante puedes cargar otro con el IDE de Arduino.', 'En carregar el programa d’Unifyscratch se substitueix el programa que tingués la placa (per exemple StandardFirmata). Més endavant en pots carregar un altre amb l’IDE d’Arduino.'],
        intro: ['The board needs the Unifyscratch program. It is loaded from the editor itself with one button, without installing anything.', 'La placa necesita el programa de Unifyscratch. Se carga desde el propio editor con un botón, sin instalar nada.', 'La placa necessita el programa d’Unifyscratch. Es carrega des del mateix editor amb un botó, sense instal·lar res.'],
        actions: [{type: 'link', href: 'https://docs.arduino.cc/hardware/uno-rev3/', label: ['Arduino UNO documentation', 'Documentación de Arduino UNO', 'Documentació d’Arduino UNO']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Connect the Arduino UNO by USB and close other programs that use it (Arduino IDE, serial monitor).', 'Conecta la Arduino UNO por USB y cierra otros programas que la usen (IDE de Arduino, monitor serie).', 'Connecta l’Arduino UNO per USB i tanca altres programes que la facin servir (IDE d’Arduino, monitor sèrie).'],
                    ['Press «load the Unifyscratch program into the board» and choose the port of the board (it may be called «Arduino Uno», «USB-SERIAL CH340» or similar). It takes about 10 seconds and then connects by itself.', 'Pulsa «cargar el programa de Unifyscratch en la placa» y elige el puerto de la placa (puede llamarse «Arduino Uno», «USB-SERIAL CH340» o parecido). Tarda unos 10 segundos y después se conecta sola.', 'Prem «carrega el programa d’Unifyscratch a la placa» i tria el port de la placa (es pot dir «Arduino Uno», «USB-SERIAL CH340» o semblant). Triga uns 10 segons i després es connecta sola.'],
                    ['If the port does not appear on a clone board, install its USB driver (CH340).', 'Si en una placa compatible no aparece el puerto, instala su controlador USB (CH340).', 'Si en una placa compatible no apareix el port, instal·la’n el controlador USB (CH340).']
                ]},
            {title: EVERY_TIME,
                steps: [
                    CHROME_USB,
                    connectBlock('connect Arduino UNO by USB', 'conectar Arduino UNO por USB', 'connecta Arduino UNO per USB'),
                    ['Sensor kit: modules on D2-D13 and A0-A3 (analog sensors on A0-A5); I2C modules (OLED, gyroscope, CO2, barometer) on SDA A4 and SCL A5. PWM on D3, D5, D6, D9, D10 and D11. While a servo is on, D9 and D10 have no PWM; while a tone plays, D3 and D11 have no PWM.', 'Kit de sensores: módulos en D2-D13 y A0-A3 (sensores analógicos en A0-A5); módulos I2C (OLED, giroscopio, CO2, barómetro) en SDA A4 y SCL A5. PWM en D3, D5, D6, D9, D10 y D11. Mientras haya un servo encendido, D9 y D10 no tienen PWM; mientras suena un tono, D3 y D11 no tienen PWM.', 'Kit de sensors: mòduls a D2-D13 i A0-A3 (sensors analògics a A0-A5); mòduls I2C (OLED, giroscopi, CO2, baròmetre) a SDA A4 i SCL A5. PWM a D3, D5, D6, D9, D10 i D11. Mentre hi hagi un servo engegat, D9 i D10 no tenen PWM; mentre sona un to, D3 i D11 no tenen PWM.'],
                    ['The red flag and closing the editor switch off the outputs.', 'La bandera roja y cerrar el editor apagan las salidas.', 'La bandera vermella i tancar l’editor apaguen les sortides.']
                ]}
        ],
        note: LAST_ERROR
    },
    keyestudioEsp32: {
        name: 'Keyestudio ESP32',
        intro: ['The Keyestudio ESP32 PLUS works with the MicroBlocks firmware, the same one as the ED1. You load it once, from the browser, without installing anything.', 'La Keyestudio ESP32 PLUS funciona con el firmware MicroBlocks, el mismo de la ED1. Se carga una sola vez, desde el navegador, sin instalar nada.', 'La Keyestudio ESP32 PLUS funciona amb el firmware MicroBlocks, el mateix de l’ED1. Es carrega una sola vegada, des del navegador, sense instal·lar res.'],
        actions: [
            {type: 'link', href: MICROBLOCKS_URL, label: ['Open MicroBlocks', 'Abrir MicroBlocks', 'Obrir MicroBlocks']},
            {type: 'link', href: KEYESTUDIO_URL, label: ['Keyestudio guide', 'Guía de Keyestudio', 'Guia de Keyestudio']}
        ],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Connect the board by USB and open MicroBlocks in Chrome or Edge.', 'Conecta la placa por USB y abre MicroBlocks en Chrome o Edge.', 'Connecta la placa per USB i obre MicroBlocks a Chrome o Edge.'],
                    ['In the gear menu choose «update firmware on board», then the board «ESP32» and its USB port. Wait until it says it has finished (about a minute).', 'En el menú del engranaje elige «actualizar firmware de la placa», luego la placa «ESP32» y su puerto USB. Espera a que diga que ha terminado (un minuto, más o menos).', 'Al menú de l’engranatge tria «actualitza el firmware de la placa», després la placa «ESP32» i el seu port USB. Espera que digui que ha acabat (un minut, més o menys).'],
                    ['If the port does not appear, install the USB driver of the board (CP210x or CH340, see the Keyestudio guide). If writing does not start, keep the BOOT button pressed for a moment when it begins.', 'Si no aparece el puerto, instala el controlador USB de la placa (CP210x o CH340, mira la guía de Keyestudio). Si no empieza a grabar, mantén pulsado un momento el botón BOOT cuando empiece.', 'Si no apareix el port, instal·la el controlador USB de la placa (CP210x o CH340, mira la guia de Keyestudio). Si no comença a gravar, mantén premut un moment el botó BOOT quan comenci.'],
                    CLOSE_TAB
                ]},
            {title: EVERY_TIME,
                steps: [
                    CHROME_USB,
                    connectBlock('connect ESP32 by USB', 'conectar ESP32 por USB', 'connecta l’ESP32 per USB'),
                    ['The first time, Unifyscratch saves a few small helper programs on the board; it takes a few seconds.', 'La primera vez, Unifyscratch guarda en la placa unos pequeños programas de ayuda; tarda unos segundos.', 'La primera vegada, Unifyscratch desa a la placa uns petits programes d’ajuda; triga uns segons.'],
                    ['Sensor kit: modules on the IO pins (analog sensors on IO32-IO39); I2C modules (OLED, gyroscope, CO2, barometer) on SDA IO21 and SCL IO22. The board works at 3.3 V: the ultrasonic sensor echo needs a 3.3 V module or a voltage divider.', 'Kit de sensores: módulos en los pines IO (sensores analógicos en IO32-IO39); módulos I2C (OLED, giroscopio, CO2, barómetro) en SDA IO21 y SCL IO22. La placa trabaja a 3,3 V: el eco del sensor de ultrasonidos necesita un módulo de 3,3 V o un divisor de tensión.', 'Kit de sensors: mòduls als pins IO (sensors analògics a IO32-IO39); mòduls I2C (OLED, giroscopi, CO2, baròmetre) a SDA IO21 i SCL IO22. La placa treballa a 3,3 V: l’eco del sensor d’ultrasons necessita un mòdul de 3,3 V o un divisor de tensió.']
                ]}
        ],
        note: LAST_ERROR
    },
    microShield: {
        name: 'Micro:Shield',
        warning: ['Micro:Shield needs the Unifyscratch program on its Micro:bit. Loading it replaces the program the Micro:bit had; you can load another one later.', 'La Micro:Shield necesita el programa de Unifyscratch en su Micro:bit. Al cargarlo se sustituye el programa que tuviera la Micro:bit; más adelante puedes cargar otro.', 'La Micro:Shield necessita el programa d’Unifyscratch a la seva Micro:bit. En carregar-lo se substitueix el programa que tingués la Micro:bit; més endavant en pots carregar un altre.'],
        intro: ['The program (.hex) lets Unifyscratch control the board and its motors, servos and sensors by Bluetooth or by USB. You only load it once.', 'El programa (.hex) permite que Unifyscratch controle la placa y sus motores, servos y sensores por Bluetooth o por USB. Solo hay que cargarlo una vez.', 'El programa (.hex) permet que Unifyscratch controli la placa i els seus motors, servos i sensors per Bluetooth o per USB. Només cal carregar-lo una vegada.'],
        actions: [{type: 'download', path: MICROSHIELD_HEX_PATH, file: MICROSHIELD_HEX_FILE, label: ['Download Micro:bit program (.hex)', 'Descargar programa para Micro:bit (.hex)', 'Descarregar el programa per a Micro:bit (.hex)']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Press «Download Micro:bit program (.hex)».', 'Pulsa «Descargar programa para Micro:bit (.hex)».', 'Prem «Descarregar el programa per a Micro:bit (.hex)».'],
                    ['Connect the Micro:bit to the computer by USB. It appears as a drive called MICROBIT.', 'Conecta la Micro:bit al ordenador por USB. Aparece como una unidad llamada MICROBIT.', 'Connecta la Micro:bit a l’ordinador per USB. Apareix com una unitat anomenada MICROBIT.'],
                    ['Copy the .hex file to the MICROBIT drive and wait until the light stops blinking. The display shows an «S» when it is ready.', 'Copia el archivo .hex en la unidad MICROBIT y espera a que la luz deje de parpadear. La pantalla muestra una «S» cuando está lista.', 'Copia el fitxer .hex a la unitat MICROBIT i espera que la llum deixi de parpellejar. La pantalla mostra una «S» quan està a punt.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Fit the Micro:bit on the Micro:Shield and power the board (motors and servos need its own power supply). Use Chrome or Edge with the computer’s Bluetooth turned on.', 'Coloca la Micro:bit en la Micro:Shield y alimenta la placa (motores y servos necesitan su propia alimentación). Usa Chrome o Edge con el Bluetooth del ordenador activado.', 'Col·loca la Micro:bit a la Micro:Shield i alimenta la placa (motors i servos necessiten la seva pròpia alimentació). Fes servir Chrome o Edge amb el Bluetooth de l’ordinador activat.'],
                    ['Press the button «connect Micro:Shield by Bluetooth» and choose «BBC Micro:bit» in the browser window. A tick appears on the display.', 'Pulsa el botón «conectar Micro:Shield por Bluetooth» y elige «BBC Micro:bit» en la ventana del navegador. En la pantalla aparece un tic.', 'Prem el botó «connecta Micro:Shield per Bluetooth» i tria «BBC Micro:bit» a la finestra del navegador. A la pantalla apareix un tic.'],
                    ['Without Bluetooth, connect the Micro:bit with the USB cable and use «connect Micro:Shield by USB» instead.', 'Sin Bluetooth, conecta la Micro:bit con el cable USB y usa «conectar Micro:Shield por USB».', 'Sense Bluetooth, connecta la Micro:bit amb el cable USB i fes servir «connecta Micro:Shield per USB».'],
                    ['Steppers use the same outputs as the DC motors: STEP1 = M1+M2 and STEP2 = M3+M4. The red flag stops every motor; if the connection is lost, they stop by themselves.', 'Los motores paso a paso usan las mismas salidas que los motores DC: STEP1 = M1+M2 y STEP2 = M3+M4. La bandera roja detiene todos los motores; si se pierde la conexión, se paran solos.', 'Els motors pas a pas fan servir les mateixes sortides que els motors DC: STEP1 = M1+M2 i STEP2 = M3+M4. La bandera vermella atura tots els motors; si es perd la connexió, s’aturen sols.']
                ]}
        ],
        note: LAST_ERROR
    },
    wappstoBit: {
        name: 'Wappsto:bit',
        warning: ['The Micro:bit needs the Unifyscratch program for Wappsto:bit. Loading it replaces the program the Micro:bit had; you can load another one later.', 'La Micro:bit necesita el programa de Unifyscratch para Wappsto:bit. Al cargarlo se sustituye el programa que tuviera la Micro:bit; más adelante puedes cargar otro.', 'La Micro:bit necessita el programa d’Unifyscratch per a Wappsto:bit. En carregar-lo se substitueix el programa que tingués la Micro:bit; més endavant en pots carregar un altre.'],
        intro: ['With this program Unifyscratch controls the Micro:bit by Bluetooth or USB, and the Micro:bit sends and receives Wappsto cloud data through the Wappsto:bit board.', 'Con este programa Unifyscratch controla la Micro:bit por Bluetooth o USB, y la Micro:bit envía y recibe datos de la nube Wappsto a través de la placa Wappsto:bit.', 'Amb aquest programa Unifyscratch controla la Micro:bit per Bluetooth o USB, i la Micro:bit envia i rep dades del núvol Wappsto a través de la placa Wappsto:bit.'],
        actions: [
            {type: 'download', path: WAPPSTO_HEX_PATH, file: WAPPSTO_HEX_FILE, label: ['Download Micro:bit program (.hex)', 'Descargar programa para Micro:bit (.hex)', 'Descarregar el programa per a Micro:bit (.hex)']},
            {type: 'link', href: WAPPSTO_SETUP_URL, label: ['Wappsto:bit setup video', 'Vídeo: configurar la Wappsto:bit', 'Vídeo: configurar la Wappsto:bit']}
        ],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    [`Create a Wappsto account in the Wappsto app or at [wappsto.com](https://wappsto.com), add the Wappsto:bit with the (+) button and follow the app to set up its WiFi ([video](${WAPPSTO_SETUP_URL})).`, `Crea una cuenta de Wappsto en la app Wappsto o en [wappsto.com](https://wappsto.com), añade la Wappsto:bit con el botón (+) y sigue la app para configurar su WiFi ([vídeo](${WAPPSTO_SETUP_URL})).`, `Crea un compte de Wappsto a l’app Wappsto o a [wappsto.com](https://wappsto.com), afegeix la Wappsto:bit amb el botó (+) i segueix l’app per configurar-ne la WiFi ([vídeo](${WAPPSTO_SETUP_URL})).`],
                    ['Press «Download Micro:bit program (.hex)», connect the Micro:bit by USB and copy the file to the MICROBIT drive. The display shows a «W» when it is ready.', 'Pulsa «Descargar programa para Micro:bit (.hex)», conecta la Micro:bit por USB y copia el archivo en la unidad MICROBIT. La pantalla muestra una «W» cuando está lista.', 'Prem «Descarregar el programa per a Micro:bit (.hex)», connecta la Micro:bit per USB i copia el fitxer a la unitat MICROBIT. La pantalla mostra una «W» quan està a punt.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['With everything switched off, insert the Micro:bit in the Wappsto:bit (LEDs and buttons facing out) and power the board through its own micro USB, never through the Micro:bit.', 'Con todo apagado, inserta la Micro:bit en la Wappsto:bit (LEDs y botones hacia fuera) y alimenta la placa por su propio micro USB, nunca a través de la Micro:bit.', 'Amb tot apagat, insereix la Micro:bit a la Wappsto:bit (LEDs i botons cap enfora) i alimenta la placa pel seu propi micro USB, mai a través de la Micro:bit.'],
                    ['Click «connect Micro:bit by Bluetooth» and choose «BBC Micro:bit» (Chrome or Edge). Without Bluetooth, connect a USB cable to the Micro:bit itself and use «connect Micro:bit by USB».', 'Haz clic en «conectar Micro:bit por Bluetooth» y elige «BBC Micro:bit» (Chrome o Edge). Sin Bluetooth, conecta un cable USB a la propia Micro:bit y usa «conectar Micro:bit por USB».', 'Fes clic a «connecta Micro:bit per Bluetooth» i tria «BBC Micro:bit» (Chrome o Edge). Sense Bluetooth, connecta un cable USB a la mateixa Micro:bit i fes servir «connecta Micro:bit per USB».'],
                    ['Use «set up Wappsto number value» to create values, and «send number» to publish them. The block «Wappsto:bit online?» says when the board has reached the cloud; settings given before are sent when it connects.', 'Usa «configurar valor numérico de Wappsto» para crear valores y «enviar número» para publicarlos. El bloque «¿Wappsto:bit en línea?» indica cuándo la placa ha llegado a la nube; lo configurado antes se envía al conectarse.', 'Fes servir «configura el valor numèric de Wappsto» per crear valors i «envia el número» per publicar-los. El bloc «Wappsto:bit en línia?» indica quan la placa ha arribat al núvol; el que s’hagi configurat abans s’envia en connectar-se.'],
                    ['In the Wappsto dashboard add a dashboard (template «Wappsto:bit» or blank): the values appear under IoT devices.', 'En el panel de Wappsto añade un dashboard (plantilla «Wappsto:bit» o en blanco): los valores aparecen en «IoT Devices».', 'Al tauler de Wappsto afegeix un dashboard (plantilla «Wappsto:bit» o en blanc): els valors apareixen a «IoT Devices».'],
                    ['Sensor kit: connect each module to P0, P1 or P2 with crocodile clips (signal), plus 3V and GND. Only three modules at a time; the OLED, gyro, CO2 and barometer need I2C, which the Wappsto:bit uses.', 'Kit de sensores: conecta cada módulo a P0, P1 o P2 con pinzas de cocodrilo (señal), además de 3V y GND. Solo caben tres módulos a la vez; la OLED, el giroscopio, el CO2 y el barómetro necesitan I2C, que usa la Wappsto:bit.', 'Kit de sensors: connecta cada mòdul a P0, P1 o P2 amb pinces de cocodril (senyal), a més de 3V i GND. Només hi caben tres mòduls alhora; l’OLED, el giroscopi, el CO2 i el baròmetre necessiten I2C, que fa servir la Wappsto:bit.']
                ]}
        ],
        note: [`The free Wappsto plan allows 1,000,000 data points a month: send with «if changed» or with waits. ${LAST_ERROR[0]}`, `El plan gratuito de Wappsto permite 1.000.000 de datos al mes: envía con «si cambia» o con esperas. ${LAST_ERROR[1]}`, `El pla gratuït de Wappsto permet 1.000.000 de dades al mes: envia amb «si canvia» o amb esperes. ${LAST_ERROR[2]}`]
    },
    smartCutebot: {
        name: 'Cutebot',
        warning: ['Cutebot needs the Unifyscratch program on its Micro:bit. Loading it replaces the program the Micro:bit had; you can load another one later.', 'El Cutebot necesita el programa de Unifyscratch en su Micro:bit. Al cargarlo se sustituye el programa que tuviera la Micro:bit; más adelante puedes cargar otro.', 'El Cutebot necessita el programa d’Unifyscratch a la seva Micro:bit. En carregar-lo se substitueix el programa que tingués la Micro:bit; més endavant en pots carregar un altre.'],
        intro: ['The program (.hex) lets Unifyscratch control the robot by Bluetooth or by USB. You only load it once.', 'El programa (.hex) permite que Unifyscratch controle el robot por Bluetooth o por USB. Solo hay que cargarlo una vez.', 'El programa (.hex) permet que Unifyscratch controli el robot per Bluetooth o per USB. Només cal carregar-lo una vegada.'],
        actions: [{type: 'download', path: CUTEBOT_HEX_PATH, file: CUTEBOT_HEX_FILE, label: ['Download Micro:bit program (.hex)', 'Descargar programa para Micro:bit (.hex)', 'Descarregar el programa per a Micro:bit (.hex)']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Press «Download Micro:bit program (.hex)».', 'Pulsa «Descargar programa para Micro:bit (.hex)».', 'Prem «Descarregar el programa per a Micro:bit (.hex)».'],
                    ['Connect the Micro:bit to the computer by USB. It appears as a drive called MICROBIT.', 'Conecta la Micro:bit al ordenador por USB. Aparece como una unidad llamada MICROBIT.', 'Connecta la Micro:bit a l’ordinador per USB. Apareix com una unitat anomenada MICROBIT.'],
                    ['Copy the .hex file to the MICROBIT drive and wait until the light stops blinking. The display shows a «C» when it is ready.', 'Copia el archivo .hex en la unidad MICROBIT y espera a que la luz deje de parpadear. La pantalla muestra una «C» cuando está lista.', 'Copia el fitxer .hex a la unitat MICROBIT i espera que la llum deixi de parpellejar. La pantalla mostra una «C» quan està a punt.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Fit the Micro:bit on the Cutebot and switch the robot on. Use Chrome or Edge with the computer’s Bluetooth turned on.', 'Coloca la Micro:bit en el Cutebot y enciende el robot. Usa Chrome o Edge con el Bluetooth del ordenador activado.', 'Col·loca la Micro:bit al Cutebot i encén el robot. Fes servir Chrome o Edge amb el Bluetooth de l’ordinador activat.'],
                    ['Press the button «connect Cutebot by Bluetooth» and choose «BBC Micro:bit» in the browser window. A tick appears on the display.', 'Pulsa el botón «conectar Cutebot por Bluetooth» y elige «BBC Micro:bit» en la ventana del navegador. En la pantalla aparece un tic.', 'Prem el botó «connecta Cutebot per Bluetooth» i tria «BBC Micro:bit» a la finestra del navegador. A la pantalla apareix un tic.'],
                    ['Without Bluetooth, connect the Micro:bit with the USB cable and use «connect Cutebot by USB» instead.', 'Sin Bluetooth, conecta la Micro:bit con el cable USB y usa «conectar Cutebot por USB».', 'Sense Bluetooth, connecta la Micro:bit amb el cable USB i fes servir «connecta Cutebot per USB».'],
                    ['The red flag stops the robot. If the connection is lost, the motors stop by themselves.', 'La bandera roja detiene el robot. Si se pierde la conexión, los motores se paran solos.', 'La bandera vermella atura el robot. Si es perd la connexió, els motors s’aturen sols.']
                ]}
        ],
        note: LAST_ERROR
    },
    legoSpikePrime: {
        name: 'LEGO SPIKE Prime',
        warning: ['SPIKE Prime needs the free Pybricks firmware on the hub. Installing it replaces the LEGO firmware; Pybricks Code can put the LEGO firmware back at any time (Tools menu, «Restore official LEGO firmware»).', 'SPIKE Prime necesita el firmware gratuito Pybricks en el hub. Al instalarlo se sustituye el firmware de LEGO; Pybricks Code puede volver a poner el de LEGO cuando quieras (menú Herramientas, «Restore official LEGO firmware»).', 'SPIKE Prime necessita el firmware gratuït Pybricks al hub. En instal·lar-lo se substitueix el firmware de LEGO; Pybricks Code pot tornar a posar el de LEGO quan vulguis (menú Eines, «Restore official LEGO firmware»).'],
        intro: ['With Pybricks the hub connects to Unifyscratch by Bluetooth, with no cable and no extra program. You only install it once per hub.', 'Con Pybricks el hub se conecta a Unifyscratch por Bluetooth, sin cable ni programas extra. Solo hay que instalarlo una vez en cada hub.', 'Amb Pybricks el hub es connecta a Unifyscratch per Bluetooth, sense cable ni programes extra. Només cal instal·lar-lo una vegada a cada hub.'],
        actions: [{type: 'link', href: PYBRICKS_CODE_URL, label: ['Open Pybricks Code', 'Abrir Pybricks Code', 'Obrir Pybricks Code']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Press «Open Pybricks Code» (Chrome or Edge). In its Tools menu choose «Install Pybricks Firmware».', 'Pulsa «Abrir Pybricks Code» (Chrome o Edge). En su menú Herramientas (Tools) elige «Install Pybricks Firmware».', 'Prem «Obrir Pybricks Code» (Chrome o Edge). Al seu menú Eines (Tools) tria «Install Pybricks Firmware».'],
                    ['Choose SPIKE Prime, accept the licences and give the hub a name if you like (it helps to tell the hubs of a class apart). Then follow the video on screen: connect the hub by USB in update mode (the light blinks red, green and blue), choose it in the browser window and wait for the progress bar to finish. If Windows asks for an extra driver, follow the instructions shown.', 'Elige SPIKE Prime, acepta las licencias y, si quieres, ponle un nombre al hub (ayuda a distinguir los hubs de la clase). Después sigue el vídeo de la pantalla: conecta el hub por USB en modo actualización (la luz parpadea en rojo, verde y azul), elígelo en la ventana del navegador y espera a que acabe la barra de progreso. Si Windows pide un controlador extra, sigue las instrucciones que aparecen.', 'Tria SPIKE Prime, accepta les llicències i, si vols, posa-li un nom al hub (ajuda a distingir els hubs de la classe). Després segueix el vídeo de la pantalla: connecta el hub per USB en mode actualització (la llum parpelleja en vermell, verd i blau), tria’l a la finestra del navegador i espera que acabi la barra de progrés. Si Windows demana un controlador extra, segueix les instruccions que apareixen.'],
                    ['Repeat it on each hub, then close Pybricks Code. To go back to the LEGO firmware: Pybricks Code, Tools menu, «Restore official LEGO firmware».', 'Repítelo en cada hub y luego cierra Pybricks Code. Para volver al firmware de LEGO: Pybricks Code, menú Herramientas, «Restore official LEGO firmware».', 'Repeteix-ho a cada hub i després tanca Pybricks Code. Per tornar al firmware de LEGO: Pybricks Code, menú Eines, «Restore official LEGO firmware».']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Switch the hub on with the centre button. Use Chrome or Edge with the computer’s Bluetooth turned on, and close Pybricks Code if it is open: only one application can be connected.', 'Enciende el hub con el botón central. Usa Chrome o Edge con el Bluetooth del ordenador activado y cierra Pybricks Code si está abierto: solo una aplicación puede estar conectada.', 'Encén el hub amb el botó central. Fes servir Chrome o Edge amb el Bluetooth de l’ordinador activat i tanca Pybricks Code si és obert: només una aplicació pot estar connectada.'],
                    ['Press the button «connect SPIKE Prime by Bluetooth» and choose «Pybricks Hub» (or the name you gave it) in the browser window.', 'Pulsa el botón «conectar SPIKE Prime por Bluetooth» y elige «Pybricks Hub» (o el nombre que le hayas dado) en la ventana del navegador.', 'Prem el botó «connecta SPIKE Prime per Bluetooth» i tria «Pybricks Hub» (o el nom que li hagis posat) a la finestra del navegador.'],
                    ['Plug motors and sensors into ports A to F and choose the same port in the blocks.', 'Conecta motores y sensores en los puertos A a F y elige el mismo puerto en los bloques.', 'Connecta motors i sensors als ports A a F i tria el mateix port als blocs.'],
                    ['The red stop sign stops the motors. The Bluetooth button of the hub also stops them; the next block starts again by itself.', 'La señal roja de parar detiene los motores. El botón Bluetooth del hub también los para; el siguiente bloque vuelve a arrancar solo.', 'El senyal vermell d’aturar atura els motors. El botó Bluetooth del hub també els atura; el següent bloc torna a arrencar sol.']
                ]}
        ],
        note: LAST_ERROR
    },
    blueBot: {
        name: 'Blue-Bot',
        openOnAdd: false,
        linkText: BLUETOOTH_GUIDE_LINK,
        intro: ['BlueBot connects by Bluetooth directly from Chrome or Edge: there is nothing to install on the robot or on the computer.', 'BlueBot se conecta por Bluetooth directamente desde Chrome o Edge: no hay que instalar nada ni en el robot ni en el ordenador.', 'BlueBot es connecta per Bluetooth directament des de Chrome o Edge: no cal instal·lar res ni al robot ni a l’ordinador.'],
        actions: [],
        sections: [
            {title: ['1. Prepare it', '1. Prepararlo', '1. Preparar-lo'],
                steps: [
                    ['Charge the robot with its USB cable. Turn it on with the switch underneath.', 'Carga el robot con su cable USB. Enciéndelo con el interruptor de la parte de abajo.', 'Carrega el robot amb el seu cable USB. Encén-lo amb l’interruptor de la part de sota.'],
                    ['Close the Blue-Bot app on tablets and computers nearby: the robot only accepts one Bluetooth connection at a time.', 'Cierra la app Blue-Bot en las tabletas y ordenadores cercanos: el robot solo acepta una conexión Bluetooth a la vez.', 'Tanca l’app Blue-Bot a les tauletes i ordinadors propers: el robot només accepta una connexió Bluetooth alhora.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Use Chrome or Edge with the computer’s Bluetooth turned on.', 'Usa Chrome o Edge con el Bluetooth del ordenador activado.', 'Fes servir Chrome o Edge amb el Bluetooth de l’ordinador activat.'],
                    ['Press the button «connect BlueBot by Bluetooth» and choose your robot («BlueBot…») in the browser window.', 'Pulsa el botón «conectar BlueBot por Bluetooth» y elige tu robot («BlueBot…») en la ventana del navegador.', 'Prem el botó «connecta BlueBot per Bluetooth» i tria el teu robot («BlueBot…») a la finestra del navegador.'],
                    ['Each step moves 15 cm and turns are of 45, 90 or 135 degrees. The blocks wait while the robot moves; if your robot is faster or slower, change it with «one step lasts … s».', 'Cada paso avanza 15 cm y los giros son de 45, 90 o 135 grados. Los bloques esperan mientras el robot se mueve; si tu robot va más rápido o más lento, cámbialo con «un paso dura … s».', 'Cada pas avança 15 cm i els girs són de 45, 90 o 135 graus. Els blocs esperen mentre el robot es mou; si el teu robot va més ràpid o més lent, canvia-ho amb «un pas dura … s».'],
                    ['The red stop sign stops the blocks that remain, but the step the robot has already started finishes.', 'La señal roja de parar detiene los bloques que faltan, pero el paso que el robot ya ha empezado se termina.', 'El senyal vermell d’aturar atura els blocs que falten, però el pas que el robot ja ha començat s’acaba.']
                ]}
        ],
        note: LAST_ERROR
    },
    taleBotPro: {
        name: 'Tale-Bot Pro',
        openOnAdd: false,
        linkText: BLUETOOTH_GUIDE_LINK,
        intro: ['Tale-Bot Pro connects by Bluetooth directly from Chrome or Edge: there is nothing to install on the robot or on the computer.', 'Tale-Bot Pro se conecta por Bluetooth directamente desde Chrome o Edge: no hay que instalar nada ni en el robot ni en el ordenador.', 'Tale-Bot Pro es connecta per Bluetooth directament des de Chrome o Edge: no cal instal·lar res ni al robot ni a l’ordinador.'],
        actions: [],
        sections: [
            {title: ['1. Prepare it', '1. Prepararlo', '1. Preparar-lo'],
                steps: [
                    ['Charge the robot with its USB-C cable and turn it on.', 'Carga el robot con su cable USB-C y enciéndelo.', 'Carrega el robot amb el seu cable USB-C i encén-lo.'],
                    ['Close the MatataCode app on tablets and phones nearby: the robot only accepts one Bluetooth connection at a time.', 'Cierra la app MatataCode en las tabletas y móviles cercanos: el robot solo acepta una conexión Bluetooth a la vez.', 'Tanca l’app MatataCode a les tauletes i mòbils propers: el robot només accepta una connexió Bluetooth alhora.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Use Chrome or Edge with the computer’s Bluetooth turned on.', 'Usa Chrome o Edge con el Bluetooth del ordenador activado.', 'Fes servir Chrome o Edge amb el Bluetooth de l’ordinador activat.'],
                    ['Press the button «connect Tale-Bot Pro by Bluetooth» and choose your robot in the browser window.', 'Pulsa el botón «conectar Tale-Bot Pro por Bluetooth» y elige tu robot en la ventana del navegador.', 'Prem el botó «connecta Tale-Bot Pro per Bluetooth» i tria el teu robot a la finestra del navegador.'],
                    ['Each step moves 10 cm. The blocks wait until the robot has finished each movement, dance or melody.', 'Cada paso avanza 10 cm. Los bloques esperan a que el robot termine cada movimiento, baile o melodía.', 'Cada pas avança 10 cm. Els blocs esperen que el robot acabi cada moviment, ball o melodia.'],
                    ['The red stop sign stops the wheels and the blocks that remain.', 'La señal roja de parar detiene las ruedas y los bloques que faltan.', 'El senyal vermell d’aturar atura les rodes i els blocs que falten.']
                ]}
        ],
        note: LAST_ERROR
    },
    makeblockCodeyRocky: makeblockGuide('Codey Rocky',
        ['connect Codey Rocky by USB', 'conectar Codey Rocky por USB', 'connecta Codey Rocky per USB'],
        ['connect Codey Rocky by Bluetooth', 'conectar Codey Rocky por Bluetooth', 'connecta Codey Rocky per Bluetooth']),
    makeblockMbot2: makeblockGuide('mBot2',
        ['connect mBot2 by USB', 'conectar mBot2 por USB', 'connecta mBot2 per USB'],
        ['connect mBot2 by Bluetooth', 'conectar mBot2 por Bluetooth', 'connecta mBot2 per Bluetooth']),
    // Privacy notices: these extensions send what the program gives them to an
    // external service, so the notice opens when the extension is added.
    chatgpt2scratch: onlineAiGuide('ChatGPT2Scratch', 'OpenAI', OPENAI_KEYS_URL,
        ['Get an OpenAI API key (it is paid per use) and type it with the «Set API key» block.', 'Consigue una clave de API de OpenAI (se paga según el uso) y escríbela con el bloque «configurar clave de API».', 'Aconsegueix una clau d’API d’OpenAI (es paga segons l’ús) i escriu-la amb el bloc «configura la clau d’API».']),
    gai: onlineAiGuide('IA generativa', 'Google (Gemini), OpenAI or Anthropic', GEMINI_KEYS_URL,
        ['Get an API key from the AI service you will use (for example Gemini, in Google AI Studio) and type it with the «set API key to» block.', 'Consigue una clave de API del servicio de IA que vayas a usar (por ejemplo Gemini, en Google AI Studio) y escríbela con el bloque «fijar clave de API a».', 'Aconsegueix una clau d’API del servei d’IA que facis servir (per exemple Gemini, a Google AI Studio) i escriu-la amb el bloc «fixa la clau d’API a».'],
        ['Google (Gemini), OpenAI o Anthropic', 'Google (Gemini), OpenAI o Anthropic']),
    speech2scratch: {
        name: 'Speech2Scratch',
        linkText: PRIVACY_LINK,
        warning: ['Speech recognition uses the browser’s service: in Chrome and Edge the audio is sent to Google or Microsoft servers to be transcribed.', 'El reconocimiento de voz usa el servicio del navegador: en Chrome y Edge el audio se envía a servidores de Google o Microsoft para transcribirlo.', 'El reconeixement de veu fa servir el servei del navegador: a Chrome i Edge l’àudio s’envia a servidors de Google o Microsoft per transcriure’l.'],
        intro: ['Use Chrome or Edge and allow the microphone when the browser asks.', 'Usa Chrome o Edge y permite el micrófono cuando el navegador lo pida.', 'Fes servir Chrome o Edge i permet el micròfon quan el navegador ho demani.'],
        actions: [],
        sections: [],
        note: MINORS_NOTE
    },
    microbitMore: {
        name: 'Microbit More',
        intro: ['The Micro:bit needs the Microbit More program. You only load it once.', 'La Micro:bit necesita el programa de Microbit More. Solo hay que cargarlo una vez.', 'La Micro:bit necessita el programa de Microbit More. Només cal carregar-lo una vegada.'],
        actions: [{type: 'link', href: MICROBIT_MORE_HEX, label: ['Download Micro:bit program (.hex)', 'Descargar programa para Micro:bit (.hex)', 'Descarregar el programa per a Micro:bit (.hex)']}],
        sections: [
            {title: FIRST_TIME,
                steps: [
                    ['Download the .hex program and connect the Micro:bit by USB. It appears as a drive called MICROBIT.', 'Descarga el programa .hex y conecta la Micro:bit por USB. Aparece como una unidad llamada MICROBIT.', 'Descarrega el programa .hex i connecta la Micro:bit per USB. Apareix com una unitat anomenada MICROBIT.'],
                    ['Copy the .hex file to the MICROBIT drive and wait until the board’s light stops blinking.', 'Copia el archivo .hex en la unidad MICROBIT y espera a que la luz de la placa deje de parpadear.', 'Copia el fitxer .hex a la unitat MICROBIT i espera que la llum de la placa deixi de parpellejar.']
                ]},
            {title: EVERY_TIME,
                steps: [
                    ['Power the Micro:bit and use Chrome or Edge, which connect directly by Bluetooth. Other browsers need Scratch Link.', 'Alimenta la Micro:bit y usa Chrome o Edge, que conectan directamente por Bluetooth. Otros navegadores necesitan Scratch Link.', 'Alimenta la Micro:bit i fes servir Chrome o Edge, que connecten directament per Bluetooth. Altres navegadors necessiten Scratch Link.'],
                    ['Press the orange warning button next to the extension’s name in the block palette and choose your Micro:bit.', 'Pulsa el botón naranja de aviso junto al nombre de la extensión en la paleta de bloques y elige tu Micro:bit.', 'Prem el botó taronja d’avís al costat del nom de l’extensió a la paleta de blocs i tria la teva Micro:bit.']
                ]}
        ]
    },
    spikeessential: webBluetoothGuide('LEGO SPIKE Essential', PRESS_HUB),
    legoble: webBluetoothGuide('LEGO BLE Device', PRESS_HUB),
    poweredup: webBluetoothGuide('LEGO Powered UP', PRESS_HUB),
    legoremote: webBluetoothGuide('LEGO Powered UP Remote', ['Press the green button on the remote so that its light blinks.', 'Pulsa el botón verde del mando para que la luz parpadee.', 'Prem el botó verd del comandament perquè la llum parpellegi.']),
    controlplus: webBluetoothGuide('LEGO Technic CONTROL+', PRESS_HUB),
    duplotrain: webBluetoothGuide('LEGO DUPLO Train', ['Push the train forward so that it switches on and its light blinks.', 'Empuja el tren hacia delante para que se encienda y su luz parpadee.', 'Empeny el tren endavant perquè s’encengui i la seva llum parpellegi.']),
    legomario: webBluetoothGuide('LEGO Mario', ['Switch on the figure and press its Bluetooth button.', 'Enciende la figura y pulsa su botón de Bluetooth.', 'Encén la figura i prem el botó de Bluetooth.']),
    legoluigi: webBluetoothGuide('LEGO Luigi', ['Switch on the figure and press its Bluetooth button.', 'Enciende la figura y pulsa su botón de Bluetooth.', 'Encén la figura i prem el botó de Bluetooth.']),
    legopeach: webBluetoothGuide('LEGO Peach', ['Switch on the figure and press its Bluetooth button.', 'Enciende la figura y pulsa su botón de Bluetooth.', 'Encén la figura i prem el botó de Bluetooth.']),
    ev3: scratchLinkGuide('LEGO EV3', ['Switch on the EV3 and pair it with the computer in the system’s Bluetooth settings.', 'Enciende el EV3 y emparéjalo con el ordenador en los ajustes de Bluetooth del sistema.', 'Encén l’EV3 i aparella’l amb l’ordinador a la configuració de Bluetooth del sistema.']),
    boost: webBluetoothGuide('LEGO BOOST', PRESS_HUB),
    wedo2: webBluetoothGuide('LEGO WeDo 2.0', PRESS_HUB),
    gdxfor: webBluetoothGuide('Go Direct Force & Acceleration', SWITCH_ON)
};

// Windows that show a program made from the blocks (opened with {program}).
// They are not preparation guides, so they have no library card links.
const programGuides = {
    edisonV3Program: {
        name: 'Edison V3',
        title: ['Program Edison V3', 'Programar Edison V3', 'Programar l’Edison V3'],
        intro: ['This is your green flag script in EdPy, the language of Edison. Load it on the robot and it will run on its own, also with its wheels.', 'Este es tu programa de la bandera verde en EdPy, el lenguaje del Edison. Cárgalo en el robot y funcionará solo, también con las ruedas.', 'Aquest és el teu programa de la bandera verda en EdPy, el llenguatge de l’Edison. Carrega’l al robot i funcionarà sol, també amb les rodes.'],
        actions: [
            {type: 'uploadProgram', label: ['Load on Edison by USB', 'Cargar en el Edison por USB', 'Carregar a l’Edison per USB']},
            {type: 'copyProgram', label: ['Copy program', 'Copiar programa', 'Copiar el programa']},
            {type: 'link', href: EDPY_URL, label: ['Open EdPy V3', 'Abrir EdPy V3', 'Obrir EdPy V3']}
        ],
        sections: [
            {title: ['Load it on Edison', 'Cargarlo en el Edison', 'Carregar-lo a l’Edison'],
                steps: [
                    ['Connect Edison to the computer with the USB cable and switch it on. Use Chrome or Edge.', 'Conecta el Edison al ordenador con el cable USB y enciéndelo. Usa Chrome o Edge.', 'Connecta l’Edison a l’ordinador amb el cable USB i encén-lo. Fes servir Chrome o Edge.'],
                    ['Press «Load on Edison by USB» and choose Edison in the browser window. It takes a moment.', 'Pulsa «Cargar en el Edison por USB» y elige el Edison en la ventana del navegador. Tarda un momento.', 'Prem «Carregar a l’Edison per USB» i tria l’Edison a la finestra del navegador. Triga un moment.'],
                    ['Unplug the cable, put Edison on the floor and press its triangle button to start; the square button stops it.', 'Desconecta el cable, deja el Edison en el suelo y pulsa su botón triángulo para empezar; el botón cuadrado lo para.', 'Desconnecta el cable, deixa l’Edison a terra i prem el botó triangle per començar; el botó quadrat l’atura.']
                ]}
        ],
        note: ['Edison keeps this program until you load another one. To control it live again, press «connect Edison V3 by USB»: Unifyscratch loads its bridge program again by itself. You can also copy the program and load it with the official EdPy V3 app.', 'El Edison guarda este programa hasta que cargues otro. Para volver a controlarlo en vivo, pulsa «conectar Edison V3 por USB»: Unifyscratch vuelve a cargar solo su programa puente. También puedes copiar el programa y cargarlo con la app oficial EdPy V3.', 'L’Edison guarda aquest programa fins que en carreguis un altre. Per tornar a controlar-lo en viu, prem «connecta Edison V3 per USB»: Unifyscratch torna a carregar sol el seu programa pont. També pots copiar el programa i carregar-lo amb l’app oficial EdPy V3.'],
        uploading: ['Loading the program on Edison…', 'Cargando el programa en el Edison…', 'Carregant el programa a l’Edison…'],
        uploaded: ['Done! Unplug the cable and press the triangle button on Edison.', '¡Listo! Desconecta el cable y pulsa el botón triángulo del Edison.', 'Fet! Desconnecta el cable i prem el botó triangle de l’Edison.'],
        uploadFailed: ['The program could not be loaded. Check the cable and that Edison is on.', 'No se ha podido cargar el programa. Revisa el cable y que el Edison esté encendido.', 'No s’ha pogut carregar el programa. Revisa el cable i que l’Edison estigui encès.'],
        problemsTitle: ['The program cannot be made yet', 'Todavía no se puede crear el programa', 'Encara no es pot crear el programa']
    }
};
export const programGuideFor = id => (Object.prototype.hasOwnProperty.call(programGuides, id) ? programGuides[id] : null);

export const guideFor = id => (Object.prototype.hasOwnProperty.call(guides, id) ? guides[id] : null);
export const guideIds = () => Object.keys(guides);
// Guides open by themselves when the extension is added, unless nothing needs preparing.
export const guideOpensOnAdd = id => {
    const guide = guideFor(id);
    return !!guide && guide.openOnAdd !== false;
};

// Extensions that use another extension's guide (same board and firmware).
const guideAliases = {microbitSensorKit: 'microShield'};
export const guideIdFor = id => {
    const target = Object.prototype.hasOwnProperty.call(guideAliases, id) ? guideAliases[id] : id;
    return guideFor(target) ? target : null;
};

const moreInfo = ['More information', 'Más información', 'Més informació'];

/**
 * Links shown both on the library card and in the guide, so they always match:
 * the guide's own link and download buttons, plus the extension's help page.
 * @param {string} id - guide id.
 * @param {string} locale - editor language.
 * @param {string} [helpLink] - the extension's help page, if any.
 * @returns {Array.<{href: string, download: ?string, text: string}>} links with labels in that language.
 */
export const guideLinksFor = (id, locale, helpLink) => {
    const guide = guideFor(id);
    const links = guide ? guide.actions
        .filter(action => action.type === 'link' || action.type === 'download')
        .map(action => ({
            href: action.href || action.path,
            download: action.type === 'download' ? action.file : null,
            text: pickText(action.label, locale)
        })) : [];
    if (helpLink && !links.some(link => link.href === helpLink)) {
        links.push({href: helpLink, download: null, text: pickText(moreInfo, locale)});
    }
    return links;
};

// Links for the library card: how to prepare it (opens the guide), then the
// same links the guide shows.
export const cardLinksFor = (id, locale, helpLink) => {
    const guideId = guideIdFor(id);
    return [
        ...(guideId ? [{guideId, text: pickText(guideFor(guideId).linkText || guideLink, locale)}] : []),
        ...guideLinksFor(guideId, locale, helpLink)
    ];
};
