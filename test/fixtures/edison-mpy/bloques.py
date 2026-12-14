#-------------Setup----------------

import Ed

Ed.EdisonVersion = Ed.V3
Ed.DistanceUnits = Ed.CM
Ed.Tempo = Ed.TEMPO_MEDIUM

#--------Your code below-----------
# Made with Unifyscratch from the Edison blocks of the sprite.
# Press the triangle button to start and the square button to stop.
Ed.ObstacleDetectionBeam(Ed.ON)
Ed.LineTrackerLed(Ed.ON)
var1 = 0  # pasos
amount = 0

var1 = 10
Ed.LeftLed(Ed.ON)
Ed.RightLed(Ed.OFF)
Ed.TimeWait(1500, Ed.TIME_MILLISECONDS)
while not (Ed.ReadObstacleDetection() != Ed.OBSTACLE_NONE):
    if (Ed.ReadLineState() == Ed.LINE_ON_BLACK):
        Ed.Drive(Ed.SPIN_RIGHT, Ed.SPEED_5, 90)
    else:
        amount = (var1 // 2)
        if amount > 0:
            Ed.Drive(Ed.FORWARD, Ed.SPEED_5, amount)
        elif amount < 0:
            Ed.Drive(Ed.BACKWARD, Ed.SPEED_5, 0 - amount)
        var1 = var1 + 5
Ed.PlayBeep()
Ed.Drive(Ed.STOP, Ed.SPEED_5, 0)
