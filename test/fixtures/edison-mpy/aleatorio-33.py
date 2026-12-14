#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
Ed.Drive((0 - (0 - ((10 - -30) - var2))), ((252 - -9163) - Ed.ReadKeypad()), (0 - var2))
i0 = (0 - 975696)
for i0 in range((0 - (-516848 % -7))):
    amount = (var1 * (0 - i0))
    Ed.LeftLed(((var2 / 3) // 4096), (0 - Ed.ON), ((0 - Ed.OBSTACLE_AHEAD) // 3), (0 - (amount // 3)), 25, 44)
    Ed.TimeWait(((0 - (-42568 + Ed.ReadLeftLightLevel())) - (0 - Ed.ON)), ((Ed.ReadKeypad() // 256) // 256), (Ed.KEYPAD_ROUND % 2), Ed.ON, (0 - i0), Ed.ReadObstacleDetection(), (var1 / 3), Ed.KEYPAD_ROUND, (0 - 262))
Ed.DistanceUnits = Ed.SPEED_5
for i0 in range(11):
    while True:
        Ed.Drive((0 - 8), (0 - Ed.ReadKeypad()))

    amount = (-153 + 72)
pass
Ed.PlayBeep()
Ed.LeftLed(Ed.ReadKeypad(), (0 - 32), (38039 + 2), (40575 - Ed.ReadKeypad()), Ed.ReadKeypad(), 43, (Ed.OBSTACLE_AHEAD + 39445), Ed.ReadKeypad(), (20 * ((55240 + 24) // 3)))
var2 = (Ed.ReadKeypad() - (13 - 242))
