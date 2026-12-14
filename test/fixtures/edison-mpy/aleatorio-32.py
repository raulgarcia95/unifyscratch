#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
while (((i0 * 16) * (0 - Ed.SPEED_5)) > Ed.SPEED_5):
    pass
    Ed.DistanceUnits = Ed.ON
    Ed.LeftLed(-5613, (Ed.ReadObstacleDetection() // 3), 27961)
    for i1 in range(42):
        Ed.Drive((0 - amount), Ed.KEYPAD_ROUND, -66974, Ed.OBSTACLE_AHEAD, (i0 * (21 // 2)), amount)
        Ed.TimeWait((0 - (0 - (0 - 45))))
        var1 = (var1 == Ed.ReadLeftLightLevel())
Ed.LeftLed((((Ed.SPEED_5 - var2) + Ed.FORWARD) - Ed.OFF), (0 - (0 - 60713)), 23, amount, -10740, var2, (0 - var1), (184 // 2), i0, 65, -202498, Ed.SPEED_5, var2, var2, (0 - 10), var2, var2, (0 - 175))
Ed.PlayBeep(-61, (0 - 7723), Ed.ReadKeypad(), Ed.ReadLeftLightLevel(), -113, Ed.ReadObstacleDetection())
Ed.PlayBeep(var2)
var2 = 4677
amount = False
Ed.LeftLed(7)
