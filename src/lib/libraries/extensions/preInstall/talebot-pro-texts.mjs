/* eslint-disable max-len */
// Block texts of the Tale-Bot Pro (MatataStudio) extension: [English, Spanish, Catalan].
// Keys become unifiscratch.extensions.taleBotPro.<key>.
export const taleBotProTexts = {
    description: ['MatataStudio Tale-Bot Pro story robot by Bluetooth.', 'Robot cuentacuentos Tale-Bot Pro de MatataStudio por Bluetooth.', 'Robot explicacontes Tale-Bot Pro de MatataStudio per Bluetooth.'],
    showHelp: ['how to connect Tale-Bot Pro (help)', 'cómo conectar Tale-Bot Pro (ayuda)', 'com connectar Tale-Bot Pro (ajuda)'],
    connectBluetooth: ['connect Tale-Bot Pro by Bluetooth', 'conectar Tale-Bot Pro por Bluetooth', 'connecta Tale-Bot Pro per Bluetooth'],
    disconnect: ['disconnect Tale-Bot Pro', 'desconectar Tale-Bot Pro', 'desconnecta Tale-Bot Pro'],
    connected: ['Tale-Bot Pro connected?', '¿Tale-Bot Pro conectado?', 'Tale-Bot Pro connectat?'],
    move: ['move [DIRECTION] [STEPS] steps', 'moverse [DIRECTION] [STEPS] pasos', 'mou-te [DIRECTION] [STEPS] passos'],
    moveCm: ['move [DIRECTION] [CM] cm', 'moverse [DIRECTION] [CM] cm', 'mou-te [DIRECTION] [CM] cm'],
    turn: ['turn [SIDE] [ANGLE] degrees', 'girar a la [SIDE] [ANGLE] grados', 'gira a la [SIDE] [ANGLE] graus'],
    wheels: ['wheels left [LEFT] right [RIGHT] speed (-100..100)', 'ruedas izquierda [LEFT] derecha [RIGHT] velocidad (-100..100)', 'rodes esquerra [LEFT] dreta [RIGHT] velocitat (-100..100)'],
    stop: ['stop the wheels', 'parar las ruedas', 'atura les rodes'],
    dance: ['dance [NUMBER]', 'bailar el baile [NUMBER]', 'balla el ball [NUMBER]'],
    action: ['do action [NUMBER]', 'hacer la acción [NUMBER]', 'fes l’acció [NUMBER]'],
    playNote: ['play note [NOTE] for [BEATS] beats', 'tocar la nota [NOTE] durante [BEATS] tiempos', 'toca la nota [NOTE] durant [BEATS] temps'],
    playMelody: ['play melody [NUMBER]', 'tocar la melodía [NUMBER]', 'toca la melodia [NUMBER]'],
    playSong: ['play song [NUMBER]', 'tocar la canción [NUMBER]', 'toca la cançó [NUMBER]'],
    eyes: ['set [SIDE] eye to [COLOR]', 'poner el ojo [SIDE] de color [COLOR]', 'posa l’ull [SIDE] de color [COLOR]'],
    eyesOff: ['turn the eyes off', 'apagar los ojos', 'apaga els ulls'],
    version: ['firmware version', 'versión del firmware', 'versió del firmware'],
    lastMessage: ['last message from the robot (diagnostics)', 'último mensaje del robot (diagnóstico)', 'darrer missatge del robot (diagnòstic)'],
    history: ['messages with the robot (diagnostics)', 'mensajes con el robot (diagnóstico)', 'missatges amb el robot (diagnòstic)'],
    runPython: ['run Python on the robot [CODE] (diagnostics)', 'ejecutar Python en el robot [CODE] (diagnóstico)', 'executa Python al robot [CODE] (diagnòstic)'],
    sendRaw: ['send command [BYTES] and read answer (diagnostics)', 'enviar comando [BYTES] y leer respuesta (diagnóstico)', 'envia l’ordre [BYTES] i llegeix la resposta (diagnòstic)'],
    forward: ['forward', 'adelante', 'endavant'],
    backward: ['backward', 'atrás', 'enrere'],
    left: ['left', 'izquierda', 'esquerra'],
    right: ['right', 'derecha', 'dreta'],
    both: ['both', 'los dos', 'tots dos'],
    eyeLeft: ['left', 'izquierdo', 'esquerre'],
    eyeRight: ['right', 'derecho', 'dret'],
    noteC: ['C', 'do', 'do'],
    noteD: ['D', 're', 're'],
    noteE: ['E', 'mi', 'mi'],
    noteF: ['F', 'fa', 'fa'],
    noteG: ['G', 'sol', 'sol'],
    noteA: ['A', 'la', 'la'],
    noteB: ['B', 'si', 'si']
};

// High notes of the note menu: «C (high)», «do agudo», «do agut»...
for (const note of ['C', 'D', 'E', 'F', 'G', 'A', 'B']) {
    const [en, es, ca] = taleBotProTexts[`note${note}`];
    taleBotProTexts[`note${note}High`] = [`${en} (high)`, `${es} agudo`, `${ca} agut`];
}
