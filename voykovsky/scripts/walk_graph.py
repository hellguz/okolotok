"""Network of ways for bake-walks.py: every way is led around obstacles through the field of free room, so that a person on it touches nothing"""
import math
import numpy as np
from skimage.graph import MCP_Geometric

def find_way(prices, start, goals, window):
    """Cheapest way over cells from a start to the nearest of the goals; None without one"""
    r0, c0, r1, c1 = window; part = prices[r0:r1, c0:c1]; cost = np.where(part > 0, part, -1.)
    start = start[0] - r0, start[1] - c0
    if cost[start] < 0: return None
    goals = [(r - r0, c - c0) for r, c in goals if r0 <= r < r1 and c0 <= c < c1 and cost[r - r0, c - c0] > 0]
    if not goals: return None
    search = MCP_Geometric(cost); total, _ = search.find_costs([start], goals, find_all_ends=False); best = min(goals, key=lambda g: total[g])
    if not np.isfinite(total[best]): return None
    return [(r + r0, c + c0) for r, c in search.traceback(best)], float(total[best])

class Graph:
    def __init__(self, prices, fields, cell, half):
        self.prices, self.fields, self.cell, self.half = prices, fields, cell, half
        self.nodes, self.levels, self.edges, self.cells = [], [], [], {}

    def cell_of(self, p): return min(max(int((p[1] + self.half[1]) / self.cell), 0), self.prices[0].shape[0] - 1), min(max(int((p[0] + self.half[0]) / self.cell), 0), self.prices[0].shape[1] - 1)
    def middle(self, rc): return rc[1] * self.cell - self.half[0] + self.cell / 2, rc[0] * self.cell - self.half[1] + self.cell / 2

    def room(self, p, level):
        f = self.fields[level]; u, v = (p[0] + self.half[0]) / self.cell - .5, (p[1] + self.half[1]) / self.cell - .5
        u, v = min(max(u, 0), f.shape[1] - 1.001), min(max(v, 0), f.shape[0] - 1.001); c, r = int(u), int(v); u -= c; v -= r
        return (f[r, c] * (1 - u) + f[r, c + 1] * u) * (1 - v) + (f[r + 1, c] * (1 - u) + f[r + 1, c + 1] * u) * v

    def near_point(self, p, reach, least, level=0):
        """The place with enough room that is nearest"""
        if self.room(p, level) >= least: return tuple(p)
        r, c = self.cell_of(p); n = int(reach / self.cell) + 1; f = self.fields[level]; r0, c0 = max(r - n, 0), max(c - n, 0); rr, cc = np.nonzero(f[r0:r + n + 1, c0:c + n + 1] >= least)
        if not len(rr): return None
        x, z = (cc + c0) * self.cell - self.half[0] + self.cell / 2, (rr + r0) * self.cell - self.half[1] + self.cell / 2; d = np.hypot(x - p[0], z - p[1]); k = d.argmin()
        return (float(x[k]), float(z[k])) if d[k] <= reach else None

    def add_node(self, p, level, merge=.8):
        for k, (q, l) in enumerate(zip(self.nodes, self.levels)):
            if l == level and abs(q[0] - p[0]) < merge and abs(q[1] - p[1]) < merge and math.dist(p, q) < merge: return k
        self.nodes.append((float(p[0]), float(p[1]))); self.levels.append(level); return len(self.nodes) - 1

    def add_line(self, points, kind, level, crossing=-1, is_straight=False):
        """A way in one piece if all of it is free, otherwise led around what stands on it"""
        points = [tuple(p) for p in points]; ends = [self.near_point(p, 3, .45, level) for p in (points[0], points[-1])]
        if None in ends or math.dist(*ends) < .3 and len(points) < 4: return None
        points[0], points[-1] = ends; a, b = self.add_node(ends[0], level), self.add_node(ends[1], level); points[0], points[-1] = self.nodes[a], self.nodes[b]
        if not is_straight or not self.is_free(points, level):
            points = self.lead(points, level)
            if points is None: return None
        self.add_edge(a, b, points, kind, level, crossing); return a, b

    def add_edge(self, a, b, points, kind, level, crossing=-1):
        length = sum(math.dist(p, q) for p, q in zip(points, points[1:]))
        if a == b or any({e['a'], e['b']} == {a, b} and abs(e['length'] - length) < 1.5 for e in self.edges): return
        self.edges.append(dict(a=a, b=b, points=points, kind=kind, level=level, crossing=crossing, length=length))

    def is_free(self, points, level, least=.42):
        for a, b in zip(points, points[1:]):
            n = max(int(math.dist(a, b) / .2), 1)
            if any(self.room((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), level) < least for k in range(n + 1)): return False
        return True

    def lead(self, points, level):
        """Keeps the free parts of a line and finds a way around each blocked one"""
        dense = []
        for a, b in zip(points, points[1:]):
            n = max(int(math.dist(a, b) / .5), 1); dense += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
        dense.append(points[-1]); free = [self.room(p, level) >= .5 for p in dense]; free[0] = free[-1] = True; found = [dense[0]]; k = 1
        while k < len(dense):
            if free[k] and self.is_free([found[-1], dense[k]], level): found.append(dense[k]); k += 1; continue
            goal = k
            while goal < len(dense) and not (free[goal] and self.room(dense[goal], level) >= .5): goal += 1
            goal = min(goal + 1, len(dense) - 1)
            while goal < len(dense) - 1 and not free[goal]: goal += 1
            way = self.way(found[-1], dense[goal], level, 14)
            if way is None: return None
            found += way[1:]; k = goal + 1
        return self.smooth(found, level)

    def way(self, a, b, level, spare):
        s, g = self.cell_of(a), self.cell_of(b); n = int(spare / self.cell); shape = self.prices[level].shape
        window = max(min(s[0], g[0]) - n, 0), max(min(s[1], g[1]) - n, 0), min(max(s[0], g[0]) + n, shape[0]), min(max(s[1], g[1]) + n, shape[1])
        s, g = self.usable(s, level), self.usable(g, level)
        if s is None or g is None: return None
        found = find_way(self.prices[level], s, [g], window)
        return [a, *[self.middle(rc) for rc in found[0][1:-1]], b] if found else None

    def usable(self, rc, level):
        """The cell itself or the best one beside it"""
        p = self.prices[level]; near = [(r, c) for r in range(rc[0] - 1, rc[0] + 2) for c in range(rc[1] - 1, rc[1] + 2) if 0 <= r < p.shape[0] and 0 <= c < p.shape[1] and p[r, c] > 0]
        return rc if p[rc] > 0 else min(near, key=lambda q: math.dist(q, rc)) if near else None

    def smooth(self, points, level):
        """Corners that are not needed go, then the others get round"""
        kept = [points[0]]; k = 0
        while k < len(points) - 1:
            far = k + 1
            for j in range(min(k + 24, len(points) - 1), k + 1, -1):
                line = [points[k], points[j]]; off = max(self.off(p, *line) for p in points[k:j + 1])
                if off < .35 and self.is_free(line, level, .5): far = j; break
            kept.append(points[far]); k = far
        for _ in range(2):
            if len(kept) < 3: break
            round_ = [kept[0]]
            for a, b, c in zip(kept, kept[1:], kept[2:]):
                p, q = [tuple(b[i] + (o[i] - b[i]) * min(.3, 1.2 / max(math.dist(o, b), .01)) for i in (0, 1)) for o in (a, c)]
                round_ += [p, q] if self.is_free([p, q], level, .45) else [b]
            kept = [*round_, kept[-1]]
        return kept

    @staticmethod
    def off(p, a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]; n = dx * dx + dz * dz; t = 0 if n == 0 else min(max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / n, 0), 1); return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)

    def split_at(self, index, p):
        """A node on an edge near a point"""
        e = self.edges[index]; points = e['points']; best = min(range(len(points) - 1), key=lambda k: self.off(p, points[k], points[k + 1])); a, b = points[best], points[best + 1]
        dx, dz = b[0] - a[0], b[1] - a[1]; n = dx * dx + dz * dz; t = 0 if n == 0 else min(max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / n, 0), 1); q = a[0] + dx * t, a[1] + dz * t
        for end in ('a', 'b'):
            if math.dist(self.nodes[e[end]], q) < .8: return e[end]
        self.nodes.append(q); self.levels.append(e['level']); k = len(self.nodes) - 1
        self.edges[index] = dict(e, b=k, points=[*points[:best + 1], q]); self.edges.append(dict(e, a=k, points=[q, *points[best + 1:]]))
        for i in (index, -1): self.edges[i]['length'] = sum(math.dist(p, q) for p, q in zip(self.edges[i]['points'], self.edges[i]['points'][1:]))
        return k

    def nearest_edge(self, p, reach, level, skip=()):
        best = None
        for i, e in enumerate(self.edges):
            if e['level'] != level or i in skip or e['crossing'] >= 0: continue
            d = min(self.off(p, a, b) for a, b in zip(e['points'], e['points'][1:]))
            if d <= reach and (best is None or d < best[0]): best = d, i
        return best

    def edge_cells(self, level, allowed=None):
        """Cells under all edges, with the edge that lies there"""
        found = {}
        for i, e in enumerate(self.edges):
            if e['level'] != level or e['crossing'] >= 0 or allowed is not None and i not in allowed: continue
            for rc in self.cells_of(e['points']): found[rc] = i
        return found

    def cells_of(self, points):
        known = self.cells.get(id(points))
        if known and known[0] is points: return known[1]
        cells = []
        for a, b in zip(points, points[1:]):
            n = max(int(math.dist(a, b) / .4), 1); cells += [self.cell_of((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) for k in range(n + 1)]
        self.cells[id(points)] = points, cells; return cells

    def join_point(self, p, reach, kind='link', level=0, allowed=None):
        """Leads a place to the nearest way and returns its node"""
        spot = self.near_point(p, 1.6 if kind != 'bench' else 2.2, .45, level)
        if spot is None: return None
        node = self.add_node(spot, level, .6); return node if self.join_node(node, reach, allowed) else None

    def join_node(self, node, reach, allowed=None):
        p, level = self.nodes[node], self.levels[node]; cells = self.edge_cells(level, allowed); s = self.usable(self.cell_of(p), level)
        if allowed is None and self.degree(node): return True
        if s is None: return False
        n = int(reach / self.cell); shape = self.prices[level].shape; window = max(s[0] - n, 0), max(s[1] - n, 0), min(s[0] + n, shape[0]), min(s[1] + n, shape[1])
        found = find_way(self.prices[level], s, list(cells), window)
        if not found: return False
        last = found[0][-1]; other = self.split_at(cells[last], self.middle(last)); points = self.smooth([p, *[self.middle(rc) for rc in found[0][1:-1]], self.nodes[other]], level)
        if other != node: self.add_edge(node, other, points, 'link', level)
        return True

    def degree(self, node): return sum(node in (e['a'], e['b']) for e in self.edges)

    def join_near(self, reach):
        """Loose ends that nearly touch another way are led to it"""
        for node in range(len(self.nodes)):
            if self.degree(node) != 1 or max(abs(self.nodes[node][0]) - self.half[0], abs(self.nodes[node][1]) - self.half[1]) > -6: continue
            own = {i for i, e in enumerate(self.edges) if node in (e['a'], e['b'])}; best = self.nearest_edge(self.nodes[node], reach + 2, self.levels[node], own)
            if best: self.join_node(node, reach + 3, {i for i, e in enumerate(self.edges) if i not in own and e['level'] == self.levels[node]})

    def join_touching(self, level, reach=.6):
        """A way that begins on the middle of another one is joined to it there, as the stairs of a platform to the bridge above"""
        for node in range(len(self.nodes)):
            if self.levels[node] != level or not self.degree(node): continue
            own = {i for i, e in enumerate(self.edges) if node in (e['a'], e['b'])}; best = self.nearest_edge(self.nodes[node], reach, level, own)
            if not best: continue
            other = self.split_at(best[1], self.nodes[node])
            if other != node: self.add_edge(node, other, [self.nodes[node], self.nodes[other]], 'link', level)

    def is_loose(self, node):
        """All ways of a node leave it to one side, such as the two drawings of one stair"""
        turns = []
        for e in self.edges:
            if node not in (e['a'], e['b']) or e['length'] < 1.5: continue
            points = e['points'] if e['a'] == node else e['points'][::-1]; far = next((q for q in points if math.dist(q, points[0]) > 1), points[-1]); turns.append(math.atan2(far[1] - points[0][1], far[0] - points[0][0]))
        return bool(turns) and all(math.cos(turn - turns[0]) > .8 for turn in turns)

    def join_levels(self, deck_height, ground, decks, has_doubles=False):
        """Where a way on a bridge begins at the height of the ground, it goes on there"""
        from shapely.geometry import Point
        for node in range(len(self.nodes)):
            if self.levels[node] != 1 or self.degree(node) != 1 and not (has_doubles and self.is_loose(node)): continue
            p = self.nodes[node]; h = deck_height(*p); h = ground(*p) if h is None else h
            if h - ground(*p) > .8 and not Point(p).distance(decks.boundary) < 1.6: continue
            low = self.near_point(p, 3.5, .45, 0)
            if low is None or abs(ground(*low) - h) > .8: continue
            other = self.add_node(low, 0, .3); self.edges.append(dict(a=node, b=other, points=[p, low], kind='link', level=1 if self.room(low, 1) > .3 else 0, crossing=-1, length=math.dist(p, low) + .01))
            if self.degree(other) < 2: self.join_node(other, 25, {i for i, e in enumerate(self.edges) if e['level'] == 0 and other not in (e['a'], e['b'])})

    def parts(self):
        label = list(range(len(self.nodes)))
        def top(k):
            while label[k] != k: label[k] = label[label[k]]; k = label[k]
            return k
        for e in self.edges: label[top(e['a'])] = top(e['b'])
        return [top(k) for k in range(len(self.nodes))]

    def count_parts(self): used = {e['a'] for e in self.edges}; label = self.parts(); return len({label[k] for k in used})

    def join_parts(self, reach):
        """Parts of the network without a link, from the largest on, are led to each other where nothing but grass or a yard is between them"""
        tried = set()
        while True:
            label = self.parts(); sizes = {}
            for e in self.edges: sizes[label[e['a']]] = sizes.get(label[e['a']], 0) + e['length']
            open_ = [k for k in sizes if k not in tried]
            if len(sizes) < 2 or not open_: return
            part = min(open_, key=sizes.get); nodes = [k for k in range(len(self.nodes)) if label[k] == part and self.degree(k)]; others = {i for i, e in enumerate(self.edges) if label[e['a']] != part}
            nodes.sort(key=lambda k: (self.nearest_other(k, others), k))
            if not any(self.join_node(k, reach, others) for k in nodes[:4]): tried.add(part)

    def nearest_other(self, node, others):
        p = self.nodes[node]; return min((math.dist(p, q) for i in others if self.edges[i]['level'] == self.levels[node] for q in self.edges[i]['points'][::4]), default=1e9)

    def keep_reachable(self, ends):
        """Parts with fewer than two ends lead nowhere; returns the lengths of the others"""
        label = self.parts(); counts = {}
        for e in ends: counts[label[e['node']]] = counts.get(label[e['node']], 0) + 1
        self.edges = [e for e in self.edges if counts.get(label[e['a']], 0) > 1]; ends[:] = [e for e in ends if counts[label[e['node']]] > 1 and self.degree(e['node'])]
        # dead ends without a door are of no use
        goals = {e['node'] for e in ends}
        while True:
            degree = {}
            for e in self.edges:
                for k in (e['a'], e['b']): degree[k] = degree.get(k, 0) + 1
            kept = [e for e in self.edges if all(degree[k] > 1 or k in goals for k in (e['a'], e['b']))]
            if len(kept) == len(self.edges): break
            self.edges = kept
        sizes = {}
        for e in self.edges: sizes[label[e['a']]] = sizes.get(label[e['a']], 0) + e['length']
        return [dict(metres=round(v), ends=counts[k]) for k, v in sorted(sizes.items(), key=lambda s: -s[1])]

    def export(self, kinds, height_of):
        used = sorted({k for e in self.edges for k in (e['a'], e['b'])}); number = {k: i for i, k in enumerate(used)}; label = self.parts(); names = {}; edges = []
        for e in self.edges:
            points = [[round(p[0], 2), round(p[1], 2)] + ([round(height_of(p, 1), 2)] if e['level'] else []) for p in e['points']]
            edges.append(dict(a=number[e['a']], b=number[e['b']], kind=kinds.index(e['kind']), level=e['level'], crossing=e['crossing'], points=points))
        return dict(nodes=[[round(v, 2) for v in self.nodes[k]] + [names.setdefault(label[k], len(names))] for k in used], edges=edges), number
