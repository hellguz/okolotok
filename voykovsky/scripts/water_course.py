"""How water travels, for scripts/bake-water.py: seconds down to the drain and metres across the flow, so that a picture laid on both and moved in time runs along every bend at the baked speed.
Also the fans of water below downpipes and the wheels that stand in a stream."""
import numpy as np
from scipy import ndimage as nd, sparse
from scipy.sparse.linalg import splu

# the bytes of the map repeat after so many seconds and metres
seconds, metres = 16, 8
# metres up to which the map tells the way to the nearest wheel
wheel_reach = 2
# metres per second of the surface
slowest, fastest = .2, 1
# metres of rain per second in a downpour, and the roughness of asphalt after Manning
rainfall, manning = 40 / 1000 / 3600, .015
# how much more the way of the water counts than the shape of its crests
strict = 12
# middle of the front and rear wheels along each body, in the order of parkedVehicles, and half the track (src/geometry, create-parked-cars.ts)
half_track = .775


def find_speed(catchment, wide, slope):
    """Metres per second of a stream after Manning, from the square metres that drain into it and its width; the surface runs ahead of the mean"""
    flow = rainfall * catchment / wide
    return np.clip(1.35 * flow ** .4 * np.maximum(slope, .002) ** .3 / manning ** .6, slowest, fastest)


def solve_course(course, speed, weight, rounds=7):
    """Two fields on the nodes of a grid of 1 m whose slopes suit the unit vectors, speeds and weights given for the squares between the nodes. What cannot be suited gathers in few places, where waters part or meet"""
    down, across = course.shape[1] + 1, course.shape[2] + 1
    number = np.arange(down * across).reshape(down, across)
    a, b, c, d = (part.ravel() for part in (number[:-1, :-1], number[:-1, 1:], number[1:, :-1], number[1:, 1:]))
    count = a.size; line = np.arange(count)
    def matrix(signs): return sparse.csr_matrix((np.repeat(signs, count), (np.tile(line, 4), np.concatenate([a, b, c, d]))), (count, down * across))
    along_x, along_z, twist = matrix([-.5, .5, -.5, .5]), matrix([-.5, -.5, .5, .5]), matrix([.5, -.5, -.5, .5])
    cx, cz = course[0].ravel(), course[1].ravel(); slow = 1 / speed.ravel(); base = weight.ravel()
    ahead = sparse.diags(cx) @ along_x + sparse.diags(cz) @ along_z
    aside = sparse.diags(-cz) @ along_x + sparse.diags(cx) @ along_z
    trust = np.ones(count); fields = None
    for turn in range(rounds):
        w = base * trust
        def normal(share): return ahead.T @ sparse.diags(strict * w * share) @ ahead + aside.T @ sparse.diags(w * share) @ aside + twist.T @ sparse.diags(w * share * .5) @ twist + sparse.eye(down * across) * 1e-9
        # an error counts by its share of the slope, which is steep where water is slow
        found = [splu(normal(share).tocsc(), permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0, options={'SymmetricMode': True}).solve(right) for share, right in (
            (speed.ravel() ** 2, ahead.T @ (-strict * w * speed.ravel() ** 2 * slow)), (np.ones(count), aside.T @ w))]
        late, off = (ahead @ found[0] + slow) / slow, ahead @ found[1]
        wrong = np.sqrt(late ** 2 + off ** 2 + .1 * (aside @ found[0] / slow) ** 2 + .1 * (aside @ found[1] - 1) ** 2)
        trust = 1 / (1 + (wrong / .25) ** 2) + 1e-3
        fields = found
        if turn == rounds - 1: print('course', 'wrong by a quarter:', round(float((base * (wrong > .25)).sum() / base.sum()) * 100, 1), '% of the water')
    return fields[0].reshape(down, across), fields[1].reshape(down, across), wrong.reshape(down - 1, across - 1)


def find_trust(late, off, course, speed, is_seen):
    """How far, 0-1, the waves may be shown at every node, from both fields in turns as the map keeps them; squares where no water is seen do not count. Told at the nodes, so that it fades between them and no square of the grid shows"""
    corners = [np.s_[:-1, :-1], np.s_[:-1, 1:], np.s_[1:, :-1], np.s_[1:, 1:]]
    # slopes in the middle of every square
    steps = [[(part[corner] - part[corners[0]] + .5) % 1 - .5 for corner in corners[1:]] for part in (late, off)]
    (tx, tz), (qx, qz) = [((b + d - c) / 2 * whole, (c + d - b) / 2 * whole) for (b, c, d), whole in zip(steps, (seconds, metres))]
    slow, wide = np.maximum(np.hypot(tx, tz), .05), np.maximum(np.hypot(qx, qz), .05)
    square = (tz * qx - tx * qz) / slow / wide
    ahead = -(tx * course[0] + tz * course[1]) / slow
    strays = np.abs(np.log(slow * speed))
    worst = np.minimum.reduce([ease(.1, .45, square), ease(.12, .25, wide), ease(4, 2.6, wide), ease(.7, .91, ahead), ease(.8, .45, strays)])
    around = np.pad(np.where(is_seen, worst, 1), 1, constant_values=1)
    return np.minimum.reduce([around[corner] for corner in corners])


def ease(low, high, value):
    part = np.clip((value - low) / (high - low), 0, 1)
    return part * part * (3 - 2 * part)


def nearest_wheels(cars, axles, xs, zs):
    """Metres along x and z from every node to the nearest wheel of a parked car, at most wheel_reach"""
    away = np.full((len(zs), len(xs)), np.inf); way = np.full((2, len(zs), len(xs)), float(wheel_reach))
    for car in cars:
        x, z, angle, body = car[:4]; cos, sin = np.cos(angle), np.sin(angle)
        for along in axles[int(body)]:
            for side in (-half_track, half_track):
                wx, wz = x + cos * along + sin * side, z - sin * along + cos * side
                c, r = np.nonzero(np.abs(xs - wx) < wheel_reach)[0], np.nonzero(np.abs(zs - wz) < wheel_reach)[0]
                if not len(c) or not len(r): continue
                box = np.s_[r[0]:r[-1] + 1, c[0]:c[-1] + 1]
                dx, dz = np.broadcast_arrays(wx - xs[c][None], wz - zs[r][:, None]); far = np.hypot(dx, dz); nearer = far < away[box]
                away[box] = np.where(nearer, far, away[box])
                for part, new in ((way[0], dx), (way[1], dz)): part[box] = np.where(nearer, new, part[box])
    return way


def smooth_course(way, weight, length):
    """Averages unit vectors, in which much water counts more than little"""
    way = np.stack([nd.gaussian_filter(part * weight, length) for part in way])
    return way / np.maximum(np.hypot(*way), 1e-9)
