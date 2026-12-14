#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
while True:
    Ed.PlayBeep()
    Ed.TimeWait(((0 - var1) // 2), var1, (0 - (var1 / 4096)))
    while True:
        Ed.LeftLed(var2)

        Ed.PlayBeep(48, (0 - (((-952735 + 22555) - 0) + Ed.ReadLeftLightLevel())))
        while True:
            amount = (((47 > -15) or ((-6 < amount) or (44772 <= (amount / 3)))) or (False or False))
            pass
            Ed.DistanceUnits = Ed.KEYPAD_ROUND
            var1 = 12
        for i2 in range(Ed.FORWARD):
            Ed.PlayBeep(var2, (i0 - var2))
            Ed.PlayBeep(Ed.OFF)
    Ed.LeftLed()
Ed.Drive()
pass
