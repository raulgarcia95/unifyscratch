#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
var1 = 0
var2 = 0
amount = 0
i0 = 0
Ed.Drive(Ed.SPEED_5, ((-19089 * Ed.ReadObstacleDetection()) * amount), 47, amount, Ed.ReadKeypad(), var2)
