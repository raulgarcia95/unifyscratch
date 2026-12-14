#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
for i0 in range((var1 + 2)):

    var1 = -16
    Ed.LeftLed((((0 - var2) + (47 // 2)) % 2), (0 - 129), Ed.SPEED_5)
    Ed.Drive(Ed.ReadKeypad(), -48383)
    for i1 in range((218 * -69)):
        if (not (Ed.ReadObstacleDetection() > Ed.ON)):
            amount = ((Ed.SPEED_5 >= 39) or ((i0 != -12) or (Ed.ReadObstacleDetection() < ((0 - (244 + 265)) - (0 - (45 * -53)))) or (var2 == (Ed.OBSTACLE_AHEAD % 4096)) or (Ed.ReadKeypad() <= (i0 + Ed.OFF)) or (((var2 - (3 * -8)) + (Ed.ReadLeftLightLevel() * (var2 / 4096))) < Ed.ReadKeypad()) or (140 > var2)))
        else:
            Ed.LeftLed(40, 41412, (var1 + i0))
            amount = amount
        while ((0 and (i0 >= 1) or (i0 >= 29) or ((amount / 2) >= (0 - Ed.ReadLeftLightLevel()))) and 0):
            Ed.Drive(amount, (62 * 37))
            var2 = (((((Ed.ON % -7) != amount) or (-12669 != i0)) and ((-4 != (var1 - var1)) and (52159 <= Ed.ReadKeypad()))) or True)
        pass

        while not (var1 > 10):
            amount = ((not (((24 - ((amount / var1) - amount)) >= -196832) and (Ed.ReadObstacleDetection() < (0 - (255 % 2))))) and (i0 <= Ed.ReadObstacleDetection()))
            Ed.Tempo = Ed.FORWARD
            var1 = (0 - (-37685 - (amount - var1)))
            var1 = -132
#c
#c
#c
#c
#c
#c
#c
#c
#c
if ((64392 * (i0 % 256)) < (0 - 59410)):
    while True:
        i0 = False

        Ed.PlayBeep(8900, amount, (Ed.OFF - amount), (0 - (((33 - -438446) + (33 + -49)) // 3)), var2, (0 - -9), Ed.FORWARD, 277, Ed.OBSTACLE_AHEAD, (i0 + 243), (0 - (0 - ((26 * 49) - Ed.SPEED_5))), (0 - 554164), Ed.SPEED_5, (Ed.ReadKeypad() % 4096), 48543, (i0 / 2), (0 - -11), var1)
        var1 = ((0 - (-4 - amount)) > -19)
Ed.DistanceUnits = Ed.FORWARD
while not (var1 > 10):
    var1 = -13
    Ed.TimeWait(Ed.ReadKeypad(), (var2 / 2), (-822628 - ((Ed.OBSTACLE_AHEAD + var1) + -106)), 16, (((0 - Ed.ReadKeypad()) - (100 * (0 - -69544))) // 2), var1)
    Ed.Tempo = Ed.FORWARD
    Ed.Tempo = Ed.SPEED_5
