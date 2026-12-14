#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
while True:

    var1 = (((Ed.ReadLeftLightLevel() % 256) - Ed.ReadLeftLightLevel()) >= -257)
    Ed.DistanceUnits = Ed.SPEED_5
    Ed.PlayBeep(Ed.ReadKeypad())
