#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
i0 = Ed.OBSTACLE_AHEAD
for i0 in range(3):
    Ed.LeftLed(((i0 // 4096) + Ed.ReadObstacleDetection()), (Ed.ReadLeftLightLevel() // 2))
pass
Ed.LeftLed(Ed.SPEED_5, -212, ((69 - Ed.ON) % -7), ((0 - Ed.ReadObstacleDetection()) % 3), ((0 - -5) // 2), Ed.ReadKeypad())
var2 = 1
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
for i0 in range(3):

    var2 = Ed.ReadObstacleDetection()
for i0 in range(3):
    Ed.DistanceUnits = Ed.OBSTACLE_AHEAD
    if (-131 < Ed.KEYPAD_ROUND):
        for i2 in range(-5):
            Ed.Drive(amount, ((Ed.ReadLeftLightLevel() + -287) - Ed.ReadKeypad()), (0 - var1))
            amount = (0 - (0 - -11))
    for i1 in range((var1 + 2)):
        amount = (not (((0 - ((0 - -44) // 2)) >= 213) and (var2 <= (((-692551 % 2) * amount) + (0 - 189)))) or ((i0 <= var2) or (46204 == (Ed.OFF - (105 // -7)))) or (((-22 + -10) + 43) > Ed.ReadKeypad()))
        while not (var1 > 10):
            var1 = 110630
            Ed.Drive()

        amount = (Ed.ReadKeypad() == (-64 + i0))
        if ((False and (((0 - (Ed.ReadObstacleDetection() + (0 - 146))) >= Ed.OBSTACLE_AHEAD) and (22 != (0 - Ed.SPEED_5)))) and (((var1 * (-6 * 47)) - i0) < Ed.ON)):
            i0 = (0 - Ed.ReadObstacleDetection())
            Ed.Drive(-196)
            pass
            Ed.Drive((Ed.ReadKeypad() + (amount + ((28 // 3) // 4096))))
        elif (not (i0 != Ed.ReadKeypad())):
            var1 = -278
            var2 = (((not (((var1 - (41 // 256)) - (0 - (-58 % 3))) >= Ed.ReadLeftLightLevel())) and ((29 != (0 - 146)) and (-262 < -1260))) or (49589 >= Ed.ReadLeftLightLevel()))
        elif ((i0 / 2) != ((0 - 36) - (232 * (0 - -6)))):
            var2 = (0 - -68968)
        elif ((0 - (291 % 2)) != (5 // -7)):
            amount = 0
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
            i0 = (37 >= Ed.ReadKeypad())
    Ed.TimeWait((0 - amount), i0)
Ed.PlayBeep(Ed.ReadKeypad(), (var2 % 256), i0)
