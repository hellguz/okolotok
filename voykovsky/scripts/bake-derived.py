"""Everything that follows bake-place.py, in its order: signs and letters, parked cars, ways of cars, soil, downpipes, water, ways of people, heaps of snow, traffic and the plate of the loading screen.
Usage: python scripts/bake-derived.py <folder of the place> [--packages folder with the font packages] [--fonts folder] [--plans folder for maps to check]
Each heavy step waits for a slot of scripts/run-heavy.mjs. The first step that fails stops the rest."""
import argparse, os, subprocess, sys, time
from pathlib import Path

here = Path(__file__).resolve().parent

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('place'); parser.add_argument('--packages'); parser.add_argument('--fonts'); parser.add_argument('--plans')
    options = parser.parse_args()
    place = Path(options.place).resolve()
    data = place / 'public/data'
    if not (data / 'area.json').exists(): raise FileNotFoundError(f'{data} has no area.json, run scripts/place/bake-place.py first')
    plans = Path(options.plans).resolve() if options.plans else None
    if plans: plans.mkdir(parents=True, exist_ok=True)
    fonts = [str(Path(folder).resolve()) for folder in (options.fonts or here.parent / 'data/fonts', options.packages) if folder]
    of_place = ['--place', str(place)]
    # traffic asks for the crossings of people, which come later; without them it can already say which parked cars close a way
    (data / 'walk-network.json').write_text('{"nodes":[],"ways":[],"ends":[],"crossings":[]}')
    run(place, [bake('bake-signs.py', *of_place, *fonts)])
    run(place, [bake('bake-parked-cars.py', *of_place)])
    run(place, [bake('bake-car-ways.py', *of_place)])
    run(place, [bake('bake-traffic.py', *of_place, '--nudge')])
    # the net and the drawn tracks both follow the parked cars; the tracks rewrite surface-kinds.png, which soil and water read
    run(place, [bake('bake-car-ways.py', *of_place), bake('bake-car-ways.py', *of_place, '--tracks'), ['node', here / 'find-downpipes.mjs']])
    run(place, [bake('bake-soil.py', data), bake('bake-water.py', data)])
    run(place, [bake('bake-walks.py', *of_place, *plan(plans, 'walks')), bake('bake-plate.py', data)])
    run(place, [bake('bake-heap-lines.py', *of_place, *plan(plans, 'heaps'))])
    run(place, [bake('bake-traffic.py', *of_place, '--ways', data / 'car-ways.json', *plan(plans, 'traffic'))])

def bake(script, *arguments): return [sys.executable, '-X', 'utf8', here / script, *arguments]

def plan(folder, name): return ['--plan', folder / f'{name}.png'] if folder else []

def run(place, commands):
    """Independent steps at the same time"""
    began = time.time()
    environment = {**os.environ, 'place': str(place)}
    running = [subprocess.Popen(['node', str(here / 'run-heavy.mjs'), *map(str, command)], env=environment, cwd=here.parent, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8') for command in commands]
    failed = []
    for command, process in zip(commands, running):
        name = next(Path(part).name for part in map(str, command) if part.endswith(('.py', '.mjs')))
        output = process.communicate()[0].strip().splitlines()
        print(f'{name}, {time.time() - began:.0f} s:', *[line[:300] for line in output[-20 if process.returncode else -3:]], sep='\n  ', flush=True)
        if process.returncode: failed.append(name)
    if failed: sys.exit(f'failed: {", ".join(failed)}')

if __name__ == '__main__': main()
