"""Lifts false hollows of the open terrain to heights that solved photo cameras show"""
import json, os
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve

def lift_ground(heights, marks_file, half_x, half_z, step):
    """Adds one smooth change (least bending) through the marks; it runs out flat `reach` metres from them. Without the file nothing moves"""
    if not os.path.exists(marks_file): return heights
    with open(marks_file, encoding='utf8') as f: listed = json.load(f)
    marks = listed['marks']
    rows, cols = heights.shape
    z, x = np.mgrid[:rows, :cols] * step
    near = np.min([np.hypot(x - half_x - m['x'], z - half_z - m['z']) for m in marks], axis=0) < listed['reach']
    index = np.full(heights.shape, -1); index[near] = np.arange(near.sum())
    lines, values = [], []
    for r, c in zip(*np.nonzero(near)):
        for dr, dc in ((0, 1), (1, 0)):
            for shift in (-1, 0, 1): lines.append([((r + (shift + k) * dr, c + (shift + k) * dc), w * listed['stiffness']) for k, w in ((-1, 1), (0, -2), (1, 1))]); values.append(0)
    for m in marks:
        col, row = (m['x'] + half_x) / step, (m['z'] + half_z) / step
        c, r = int(col), int(row); fx, fz = col - c, row - r
        corners = [((r, c), (1 - fx) * (1 - fz)), ((r, c + 1), fx * (1 - fz)), ((r + 1, c), (1 - fx) * fz), ((r + 1, c + 1), fx * fz)]
        lines.append([(n, w / m['sigma']) for n, w in corners]); values.append((m['y'] - sum(heights[n] * w for n, w in corners)) / m['sigma'])
    cells = [(k, index[n], w) for k, line in enumerate(lines) for n, w in line if 0 <= n[0] < rows and 0 <= n[1] < cols and index[n] >= 0]
    i, j, w = zip(*cells)
    A = coo_matrix((w, (i, j)), (len(lines), near.sum())).tocsr()
    moves = np.zeros(heights.shape); moves[near] = spsolve((A.T @ A).tocsc(), A.T @ np.array(values))
    print('ground lifted by', round(float(moves.max()), 2), 'm, lowered by', round(float(-moves.min()), 2), 'm')
    return heights + moves
