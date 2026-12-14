#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
Ed.Drive(260, (0 - (0 - Ed.ReadLeftLightLevel())), (0 - (-17 % 256)))
Ed.TimeWait((0 - var1), Ed.FORWARD, Ed.OFF, (0 - Ed.KEYPAD_ROUND), -1, (i0 - (Ed.ReadKeypad() + (0 - Ed.ReadObstacleDetection()))), (Ed.KEYPAD_ROUND - (Ed.FORWARD * Ed.ReadLeftLightLevel())), (158 + i0), -3450)
Ed.LeftLed(4, (0 - (Ed.OFF + 97)))
while True:
    pass
if 0:
    Ed.Drive(449916, -975568, (11 * var2), 28, Ed.ReadKeypad(), Ed.ReadObstacleDetection(), Ed.OBSTACLE_AHEAD, Ed.ReadObstacleDetection(), ((i0 / var1) * (var1 + 5)))
elif (((Ed.OFF >= 43908) or (222 != Ed.OFF) or ((38 - -391772) < (Ed.KEYPAD_ROUND // 4096)) or (((-16 + 22) <= 31) and (8 == Ed.OFF))) and ((Ed.ON >= var1) and ((i0 * Ed.FORWARD) >= (0 - Ed.FORWARD))) or ((-66442 == 13) and (((0 - 34) + ((0 - 37) - (23 - -102))) < -439408)) or (not ((0 - amount) != i0))):
    var1 = (i0 / 4096)
Ed.Drive(((var1 / 4096) % 4096))

Ed.TimeWait(-226, Ed.FORWARD, var2, (0 - ((Ed.ReadObstacleDetection() + 242) + -300)), (var1 / 4096), i0, ((2996 - (var2 / var1)) + (49 * 49)), Ed.ON, 15)
while True:
    i0 = (-59193 < 5222)
    for i1 in range(3):
        if (not (not ((26 != (0 - Ed.ReadLeftLightLevel())) and (i0 < (0 - 216))))):
            pass
            Ed.PlayBeep(-262, (var1 / var1), var1)
        else:
            Ed.TimeWait(Ed.SPEED_5, -37695, Ed.ON)
            Ed.TimeWait(-36700)
            Ed.LeftLed(Ed.ReadLeftLightLevel(), -11, amount, Ed.SPEED_5, var2, var1, i0, (0 - 17), i0)
        pass
        if ((i0 != (-93 - Ed.ReadLeftLightLevel())) and False):
            var2 = (True or 1)
        var2 = (0 - 1)

    var1 = (i0 % 3)
while True:
    while not (var1 > 10):

        if (var2 >= (0 - (Ed.OFF * i0))):
            pass
            amount = (-17 // 3)

            amount = (amount != (var2 - Ed.ReadKeypad()))
        else:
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
#c
#c
#c
            var1 = -34849
            Ed.PlayBeep(amount, ((0 - (0 - (31 + -14))) + -131))
            amount = var1
        Ed.LeftLed()

        i0 = (not (-3 <= (var1 * Ed.ReadLeftLightLevel())) or (not (var2 <= var1)) or ((0 - 91) > Ed.ReadObstacleDetection()))
        Ed.LeftLed(Ed.ReadKeypad(), (0 - Ed.ReadKeypad()))
Ed.PlayBeep((0 - 5), 15, Ed.ON)
Ed.LeftLed((211 + 148), (Ed.OBSTACLE_AHEAD - Ed.ReadKeypad()), (0 - Ed.ReadObstacleDetection()), ((0 - (Ed.OFF + amount)) + Ed.KEYPAD_ROUND), (0 - Ed.ReadLeftLightLevel()), (Ed.ReadKeypad() // 3))
