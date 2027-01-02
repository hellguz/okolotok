"""What solved photo cameras show about the ground: own kerbs, spots without trees, wall tops (data/reference/ground-marks.json)"""
import json

def load_marks(marks_file):
    """Outlines whose kerbs are built from facade-details.json, and spots where photos show that no tree stands"""
    with open(marks_file, encoding='utf8') as f: listed = json.load(f)
    return [k['points'] for k in listed['ownKerbs']], [t['at'] for t in listed['noTrees']]

def load_tops(marks_file, ground_at):
    """World heights of wall tops that solved cameras show"""
    with open(marks_file, encoding='utf8') as f: return {t['building']: t['y'] + ground_shift(t, ground_at) for t in json.load(f).get('tops', [])}

def load_lifts(lift_file):
    """One height offset per house for its whole measured front (data/reference/facade-lift.json)"""
    with open(lift_file, encoding='utf8') as f: return {int(i): by for i, by in json.load(f)['offsets'].items()}

def lift_design(design, by):
    """Moves the measured wall tops and raised feet of a house and of its parts"""
    for part in (design, *design.get('parts', [])):
        for key in ('top', 'foot'):
            if key in part: part[key] = round(part[key] + by, 2)

def ground_shift(item, ground_at):
    """Heights from photos hang on the ground they were measured from: `ground` names a spot and its height then, and what follows moves with the terrain there"""
    if 'ground' not in item: return 0
    return round(ground_at(*item['ground']['at']) - item['ground']['y'], 2)
