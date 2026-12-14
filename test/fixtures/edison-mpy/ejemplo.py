import Ed
Ed.EdisonVersion = Ed.V3
Ed.DistanceUnits = Ed.CM
Ed.Tempo = Ed.TEMPO_MEDIUM
Ed.ObstacleDetectionBeam(Ed.ON)
var1 = 0
for i0 in range(3):
    var1 = var1 + 2
Ed.LeftLed(Ed.ON)
while not (var1 > 10):
    if (Ed.ReadObstacleDetection() == Ed.OBSTACLE_AHEAD):
        Ed.Drive(Ed.SPIN_LEFT, Ed.SPEED_5, 90)
    else:
        Ed.Drive(Ed.FORWARD, Ed.SPEED_5, var1)
    var1 = var1 + 1
Ed.TimeWait(500, Ed.TIME_MILLISECONDS)
Ed.PlayBeep()
