#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
amount = False
Ed.Drive()
Ed.Drive(16, Ed.ReadLeftLightLevel(), var2, ((var1 * Ed.FORWARD) // 2), Ed.ReadObstacleDetection(), (var1 / 3), (0 - Ed.KEYPAD_ROUND), 1, (0 - ((var1 / 4096) - Ed.KEYPAD_ROUND)))
