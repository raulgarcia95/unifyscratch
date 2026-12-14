#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
Ed.LeftLed(i0, Ed.SPEED_5, Ed.FORWARD, (0 - i0), (var2 / 4096), (amount / 2), (0 - 8), (i0 - 67465), (0 - (0 - ((2 - 112) - 40))), -296, Ed.ReadLeftLightLevel(), (0 - 71), i0, (0 - Ed.ReadKeypad()), 3, amount, (((Ed.ReadObstacleDetection() % 3) % 256) // 256), Ed.ReadLeftLightLevel())
Ed.Drive(var1)
for i0 in range((0 - amount)):
    Ed.LeftLed((((0 - (-172717 + -12668)) + -220) + Ed.ON), 50)
    pass
i0 = i0
