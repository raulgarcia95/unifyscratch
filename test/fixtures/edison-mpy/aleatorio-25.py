#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0

Ed.Drive(Ed.ReadKeypad(), Ed.OFF, (0 - Ed.ON))
Ed.Drive((i0 / 3), i0, Ed.ReadKeypad(), Ed.KEYPAD_ROUND, ((0 - var2) - 62906), -16)
#c
#c
#c
if (not (not ((i0 >= Ed.KEYPAD_ROUND) and ((0 - Ed.ReadKeypad()) <= -9)))):

    while True:
        amount = i0
        if True:
            var1 = Ed.ON
        else:
            Ed.Tempo = Ed.OFF
#c
#c
#c
            Ed.TimeWait(((-29068 - Ed.OFF) + -42), 9, Ed.ReadLeftLightLevel())
            Ed.Drive(Ed.ReadObstacleDetection(), (amount / i0))
            amount = 49
    while not (var1 > 10):

        Ed.LeftLed((Ed.ReadKeypad() + Ed.ReadObstacleDetection()))
        pass
        Ed.PlayBeep()
else:
    for i1 in range(Ed.ON):
        if (0 and (not (amount < Ed.OFF))):
            i0 = (var2 // 4096)
        elif (50 <= -7):
            amount = -54
        elif (((0 - i0) < -89) or (Ed.ON < (0 - Ed.ReadObstacleDetection()))):
            var1 = ((var2 / amount) - i0)
            amount = (0 - var1)
        elif True:
            Ed.Drive((0 - -6), var1, var2, (0 - 293), i0, var1, (0 - ((0 - Ed.ReadLeftLightLevel()) - ((0 - 17093) * var2))), (i0 + Ed.KEYPAD_ROUND), 1, 238, Ed.ReadKeypad(), (66976 - 33150), (Ed.ReadKeypad() % 256), Ed.ReadLeftLightLevel(), 22989, (0 - (0 - 24)), 42, (62516 + Ed.ReadLeftLightLevel()))
            Ed.TimeWait((var2 + 163), (0 - Ed.ReadObstacleDetection()), ((amount / 4096) + 43539), 26, 26, (46 // 256), Ed.KEYPAD_ROUND, (0 - Ed.SPEED_5), ((Ed.OFF + 449791) % 2), ((193 - i0) - Ed.ReadLeftLightLevel()), ((0 - i0) - var2), (0 - (0 - (0 - Ed.FORWARD))), amount, (-33158 - Ed.OFF), Ed.ReadKeypad(), (amount / 3), var2, amount)

            pass
            var2 = ((var1 + Ed.ReadKeypad()) < Ed.ReadObstacleDetection())

        var2 = (not (((26 // 4096) < (0 - (var1 / 2))) or (var1 > ((Ed.ReadObstacleDetection() % 3) - (31819 * (0 - 49))))))
        Ed.TimeWait((Ed.ReadLeftLightLevel() - (0 - (0 - 35))), (i0 + (0 - (amount + Ed.ReadKeypad()))), Ed.SPEED_5, -14815, 50, (Ed.OFF * Ed.KEYPAD_ROUND))
    if (Ed.OFF >= -153):
        Ed.PlayBeep(amount, (0 - Ed.OFF), -51572, amount, -1, (0 - 260))
    Ed.TimeWait(var2, -116066)
    Ed.Drive((266638 + Ed.FORWARD), -52793, (0 - (0 - var2)))
