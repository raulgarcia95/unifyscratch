#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
for i0 in range(var2):
    Ed.PlayBeep(42767, 27, ((0 - -17) - Ed.ON))
    if (Ed.ReadObstacleDetection() >= Ed.ReadLeftLightLevel()):
        var1 = (not (i0 != 20))
    else:
        i0 = -68
    Ed.Drive(((var1 / 4096) % -7), ((0 - (0 - Ed.ReadObstacleDetection())) % 2), (0 - (Ed.ReadKeypad() - amount)), Ed.ReadObstacleDetection(), ((0 - Ed.ReadObstacleDetection()) - var2), (0 - (0 - -305150)), (0 - ((Ed.FORWARD % 2) - ((261 % 4096) - (0 - 40)))), (0 - -197), -228)
if (Ed.FORWARD >= (Ed.ReadKeypad() % 4096)):
    while not (var1 > 10):
        Ed.LeftLed(951283, 195, ((37 - Ed.ReadKeypad()) % 2), Ed.ReadKeypad(), ((((0 - 16103) - -9) - (0 - (-110 - 22))) * var1), (88 // 3))
        var1 = (0 - (0 - (0 - var2)))
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
#c
        var1 = (not 1)
        var2 = i0
    while not (var1 > 10):
        var1 = 235
        Ed.LeftLed(i0, (Ed.OBSTACLE_AHEAD - (amount * 3)), (0 - var1), i0, (Ed.ON % -7), Ed.ReadKeypad(), Ed.ReadKeypad(), (0 - var2), Ed.OBSTACLE_AHEAD, (amount * (-465873 - Ed.ON)), -11, -63483, (Ed.ReadKeypad() + (((-15 + 34) + Ed.KEYPAD_ROUND) + Ed.ReadObstacleDetection())), 22, 140, 36, Ed.OBSTACLE_AHEAD, 29)
        var1 = ((var1 + ((577783 - -95) + Ed.SPEED_5)) != -58093)
else:
    while not (var1 > 10):
        for i2 in range(221):
            var2 = Ed.KEYPAD_ROUND
            i0 = (-15 + var2)
            amount = (i0 <= var1) or ((((0 - 676105) + 104) + (0 - 14)) == Ed.FORWARD) or (33 > i0) or ((var2 - ((-26928 // 4096) % 2)) < -16) or 1
            amount = -15

        Ed.DistanceUnits = Ed.ON
        var1 = (not ((0 - (0 - 4)) == 15411))
