"""Corrects the parked cars where solved photos show them (data/reference/photo-cars.json), without changing the rest"""
import json, math, os, sys

def apply_photo_cars(cars, reference):
    file = os.path.join(reference, 'photo-cars.json')
    if not os.path.exists(file): return cars
    with open(file, encoding='utf8') as f: listed = json.load(f)['places']
    for place in listed:
        cars = [c for c in cars if c[:2] not in [seen['car'][:2] for seen in place['cars']] and not any(distance(c, *line) < place['width'] / 2 for line in zip(place['clear'], place['clear'][1:]))]
        cars += [c['car'] for c in place['cars']]
    return cars

def distance(car, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = min(max(((car[0] - a[0]) * dx + (car[1] - a[1]) * dz) / (dx * dx + dz * dz), 0), 1)
    return math.hypot(car[0] - a[0] - t * dx, car[1] - a[1] - t * dz)

if __name__ == '__main__':
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    target = os.path.join(root, 'public/data/parked-cars.json')
    with open(target) as f: saved = json.load(f)
    before = len(saved['cars'])
    saved['cars'] = apply_photo_cars(saved['cars'], os.path.join(root, 'data/reference'))
    with open(target, 'w') as f: json.dump(saved, f, separators=(',', ':'))
    print(before, 'cars before,', len(saved['cars']), 'after')
