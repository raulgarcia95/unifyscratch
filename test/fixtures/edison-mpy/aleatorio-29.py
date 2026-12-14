#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
Ed.PlayBeep(((0 - Ed.KEYPAD_ROUND) - (Ed.ReadKeypad() // 256)), ((0 - 369703) + (6 + Ed.OBSTACLE_AHEAD)))

Ed.PlayBeep(amount, (Ed.ReadLeftLightLevel() % 4096))
#c
#c
var1 = Ed.OBSTACLE_AHEAD
while ((0 - 237) < (((var2 / var1) + 54) + Ed.ReadObstacleDetection())):
    for i1 in range(i0):
        Ed.PlayBeep(Ed.ReadKeypad(), Ed.ReadKeypad())

        while (i0 < Ed.KEYPAD_ROUND):
            i0 = (not ((399647 != (0 - (0 - 126))) and (41 <= 29423)))
            Ed.TimeWait((0 - (Ed.KEYPAD_ROUND + Ed.ReadLeftLightLevel())), ((0 - (0 - (-14 + -13))) // 2))
    Ed.LeftLed()
    while not (var1 > 10):
        while True:
            amount = (20 > Ed.ReadObstacleDetection())
            Ed.TimeWait(((((0 - -16) + Ed.FORWARD) % 2) + -14), 36, (-15 + var2), -296, 49, (11 * ((0 - 35460) * i0)))
        Ed.PlayBeep()
