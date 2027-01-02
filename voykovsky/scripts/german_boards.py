"""Street name plates of a German town as boards for signs.json: blue enamel with a white line and white letters (sizes are usual ones, not measured)."""
blue, white = '#1d3f8f', '#f1f1ec'
# metres
tall, middle, gap = .24, 2.8, .04

def name_plate(id, name, x, z, angle, on_wall=False, y=None):
    """One plate. On a post ('name-post' at the same x, z) it starts beside the post and shows on both sides; on a wall x, z is the middle of the plate and angle the way the wall faces"""
    wide = round(min(max(.3 + len(name) * .062, .5), 1.3), 2)
    line_x, line_y = .012 / wide, .012 / tall
    art = [['r', 0, 0, 1, 1, white], ['r', line_x, line_y, 1 - line_x, 1 - line_y, blue], ['t', name, .5, .5, .4, white, 'narrow', 'c', .88]]
    return {'id': id, 'x': x, 'z': z, 'angle': angle, 'spot': [0, y or middle, .02] if on_wall else [round(wide / 2 + gap, 3), y or middle, 0], 'size': [wide, tall], 'both': not on_wall, 'glow': 0, 'art': art}

def corner_plates(id, names, x, z, angles):
    """The two plates of a street corner on one post, one above the other, each along its own street"""
    return [name_plate(f'{id}-{i}', name, x, z, angle, y=middle - i * (tall + .02)) for i, (name, angle) in enumerate(zip(names, angles))]
