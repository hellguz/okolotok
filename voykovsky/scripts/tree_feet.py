"""Bare earth around the trunks on lawns: no two patches alike, and none at all where grass or moss reaches the trunk. The shapes are guesses."""
import math, random

def foot_outline(x, z, crown):
    """Corners of the bare patch of the tree at x and z in metres, always the same for the same place, or nothing where grass hides it"""
    own = random.Random(round(x * 100) * 100003 + round(z * 100))
    if own.random() < .28: return []
    reach = min(.35 + .13 * crown, 1.3) * (.5 + .85 * own.random() ** 1.4)
    # longer on one side, where water runs off or feet pass, and never centred on the trunk
    turn, longer, away = own.uniform(0, math.tau), own.uniform(1.05, 1.75), own.uniform(0, .4) * reach
    waves = [(k, own.uniform(.04, .34) / k ** .6, own.uniform(0, math.tau)) for k in (2, 3, 5, 8)]
    corners = []
    for i in range(40):
        a = i / 40 * math.tau
        far = reach * max(.25, 1 + sum(high * math.sin(k * a + start) for k, high, start in waves))
        u, w = math.cos(a) * far * longer ** .5 + away, math.sin(a) * far / longer ** .5
        corners.append((x + u * math.cos(turn) - w * math.sin(turn), z + u * math.sin(turn) + w * math.cos(turn)))
    return corners

def foot_wear(x, z):
    """How worn the lawn around this trunk is, 0-1.2"""
    return random.Random(round(z * 100) * 100003 + round(x * 100)).choice((.15, .4, .65, .85, 1, 1.2))
