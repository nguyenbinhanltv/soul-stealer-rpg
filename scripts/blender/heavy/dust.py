"""Dust that a blow throws, as a fluid. Started by build.mjs.

Many small jets, each with a speed, a direction and a moment of its own: one large one gives a smooth ball. And small things that fly and
draw dust behind them, which is what gives a blast its fingers.
"""
import json
import math
import os
import random
import shutil
import sys

import bpy

o = dict(jets=26, r=(0.05, 0.16), spread=0.17, cone=0.16, v=(18, 62), on=(1, 5), dens=(0.6, 1.8), vort=0.35, dissolve=70, seed=3, turb=0, cfl=4, steps=4, alpha=0, floor=False,
         up=(0.05, 0.5), ring=(0.15, 0.45), arms=2, sweep=2.2, patch=0.9, trails=0, tr=(0.03, 0.075), tv=(14, 34), tl=(9, 20), tc=0.42, ta=(22, 60), tring=0.25, arc=1.4, far=1.25, sweeps=6, long=1.7, clumps=0, twist=0.55, again=1)
o.update(json.loads(sys.argv[sys.argv.index('--') + 1]))
R = random.Random(o['seed'])
KIND = o['kind']
FPS = 60

shutil.rmtree(o['folder'], ignore_errors=True)
os.makedirs(o['folder'])
for thing in list(bpy.data.objects):
    bpy.data.objects.remove(thing)
scene = bpy.context.scene
scene.frame_start, scene.frame_end = 1, o['frames']
scene.render.fps = FPS


def domain():
    bpy.ops.mesh.primitive_cube_add(size=1, location=o['at'])
    box = bpy.context.object
    box.scale = o['size']
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    fluid = box.modifiers.new('fluid', 'FLUID')
    fluid.fluid_type = 'DOMAIN'
    d = fluid.domain_settings
    d.domain_type = 'GAS'
    d.resolution_max = o['res']
    d.cache_directory = o['folder']
    d.cache_type = 'ALL'
    d.cache_frame_start, d.cache_frame_end = 1, o['frames']
    d.cache_data_format = 'OPENVDB'
    # One that follows the dust cuts its front flat.
    d.use_adaptive_domain = False
    d.alpha, d.beta = o['alpha'], 0
    d.vorticity = o['vort']
    d.cfl_condition = o['cfl']
    d.use_adaptive_timesteps = True
    d.timesteps_max = o['steps']
    d.use_dissolve_smoke = d.use_dissolve_smoke_log = True
    d.dissolve_speed = o['dissolve']
    for side in ('front', 'back', 'left', 'right', 'top', 'bottom'):
        setattr(d, f'use_collision_border_{side}', side == 'bottom' and o['floor'])
    return box


def source(place, radius, subdivisions):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=radius, location=place)
    ball = bpy.context.object
    fluid = ball.modifiers.new('fluid', 'FLUID')
    fluid.fluid_type = 'FLOW'
    flow = fluid.flow_settings
    flow.flow_type = 'SMOKE'
    flow.flow_behavior = 'INFLOW'
    flow.use_absolute = True
    flow.use_initial_velocity = True
    return ball, flow


def open_between(flow, on, off):
    for frame, runs in ((max(0, on - 1), False), (on, True), (off, False)):
        flow.use_inflow = runs
        flow.keyframe_insert('use_inflow', frame=frame)


def jet(place, radius, velocity, on, off, density):
    _, flow = source(place, radius, 2)
    flow.density = density
    flow.velocity_coord = velocity
    flow.surface_distance = 0.3
    open_between(flow, on, off)


def trail(place, velocity, radius, drag, on, last, density):
    ball, flow = source(place, radius, 1)
    flow.surface_distance = 0.4
    flow.subframes = 3
    flow.velocity_factor = 0.35
    x, v, dt = list(place), list(velocity), 1 / FPS
    for n in range(last + 2):
        frame, left = on + n, 1 - n / max(1, last)
        ball.location = x
        ball.keyframe_insert('location', frame=frame)
        ball.scale = (0.35 + 0.65 * left,) * 3
        ball.keyframe_insert('scale', frame=frame)
        flow.density = density * max(0, left) ** 0.7
        flow.keyframe_insert('density', frame=frame)
        for i in range(3):
            x[i] += v[i] * dt
            v[i] *= math.exp(-drag * dt)
        v[2] -= 9.8 * dt
    open_between(flow, on, on + last)


def clump(nth, wide):
    """A share of all of it, 0 to 1. What is thrown flies in a few bunches with nothing in between, and never like the teeth of a comb."""
    k = nth % o['clumps']
    return (k + 0.5 + 0.38 * math.sin(k * 5.1 + o['seed'])) / o['clumps'] + R.gauss(0, wide / o['clumps'])


def trails():
    for i in range(o['trails']):
        a, q = R.uniform(0, math.tau), math.sqrt(R.random())
        r, speed, on, last = R.uniform(*o['tr']), R.uniform(*o['tv']), R.randint(1, 3), R.randint(*o['tl'])
        drag, density = R.uniform(4, 8), R.uniform(1, 2.6)
        if KIND == 'strike':
            t = q * o['tc']
            trail((0, 0.15 * q * math.cos(a), 0.15 * q * math.sin(a)), (speed * math.cos(t) * (1 - 0.35 * q), speed * math.sin(t) * math.cos(a), speed * math.sin(t) * math.sin(a) + 0.6), r, drag, on, last, density)
        elif KIND == 'whirl':
            g = R.random()
            a = math.tau * (i % o['arms']) / o['arms'] + g * o['sweep']
            far, up = 0.4 + 0.8 * g, R.uniform(0.02, 0.4)
            trail((far * math.cos(a), far * math.sin(a), 0.15 + 0.7 * g), (speed * (-math.sin(a) + 0.5 * math.cos(a)), speed * (math.cos(a) + 0.5 * math.sin(a)), speed * up), r, drag, 1 + int(9 * g), last, density)
        elif KIND == 'sweep':
            g = min(1, max(0, clump(i, 0.22)))
            a, goes = o['arc'] * (2 * g - 1), 0.75 * R.random() ** 2 - 0.12
            far, last = o['far'] * R.uniform(0.9, 1.06), round(last * R.uniform(0.4, 1.1))
            trail((far * math.cos(a), far * math.sin(a), R.uniform(-0.05, 0.05)), (speed * (math.cos(a) * goes - math.sin(a)), speed * (math.sin(a) * goes + math.cos(a)), R.gauss(0, 0.6)), r, drag, 1 + round(o['sweeps'] * g), last, density)
        elif KIND == 'column':
            a, far = R.uniform(0, math.tau), o['patch'] * R.uniform(0.6, 1.1)
            up = speed * R.uniform(0.6, 1)
            trail((far * math.cos(a), far * math.sin(a), 0.1), (-math.sin(a) * speed * o['twist'], math.cos(a) * speed * o['twist'], up), r, drag, R.randint(1, 10), last, density)
        elif KIND in ('slam', 'erupt'):
            a = math.tau * (clump(i, 0.2) if o['clumps'] else (i + R.uniform(-0.4, 0.4)) / o['trails'])
            speed *= R.uniform(0.35, 1) if o['clumps'] else 1
            t, far = math.radians(R.uniform(*o['ta'])), o['tring']
            trail((far * math.cos(a), far * math.sin(a), 0.05), (speed * math.cos(t) * math.cos(a), speed * math.cos(t) * math.sin(a), speed * math.sin(t)), r, drag, on, last, density)


def jets():
    for i in range(o['jets']):
        r, speed, on = R.uniform(*o['r']), R.uniform(*o['v']), R.randint(*o['on'])
        off, density = on + R.randint(2, 4), R.uniform(*o['dens'])
        a, q = R.uniform(0, math.tau), math.sqrt(R.random()) * o['spread']
        if KIND == 'strike':
            # Along +X. The middle is quicker than the rim.
            c = q / o['spread']
            speed = o['v'][1] - (o['v'][1] - o['v'][0]) * (0.75 * c + 0.25 * R.random())
            t, b = R.gauss(0, o['cone']), R.uniform(0, math.tau)
            jet((R.uniform(-0.15, 0.15), q * math.cos(a), q * math.sin(a)), r, (speed, speed * (t * math.cos(b) + 0.12 * c * math.cos(a)), speed * (t * math.sin(b) + 0.12 * c * math.sin(a))), on, off, density)
        elif KIND == 'slam':
            # Outwards over the floor, some of it thrown up.
            a = math.tau * (i / o['jets'] + R.uniform(-0.4, 0.4) / o['jets'])
            up, far = R.uniform(*o['up']), R.uniform(*o['ring'])
            jet((far * math.cos(a), far * math.sin(a), r * 0.6), r, (speed * math.cos(a), speed * math.sin(a), speed * up), on, off, density)
        elif KIND == 'whirl':
            # Thrown off a body that turns: arms, and no ring.
            g = R.random()
            a = math.tau * (i % o['arms']) / o['arms'] + g * o['sweep'] + R.uniform(-0.12, 0.12)
            far, on = 0.35 + 0.9 * g, 1 + int(g * 9)
            jet((far * math.cos(a), far * math.sin(a), 0.15 + 0.9 * g + R.uniform(-0.1, 0.1)), r, (speed * (-math.sin(a) + 0.45 * math.cos(a)), speed * (math.cos(a) + 0.45 * math.sin(a)), speed * 0.1), on, on + 3, density)
        elif KIND == 'erupt':
            # The ground thrown up out of a patch, the middle higher than the rim, and it falls back.
            far = math.sqrt(R.random()) * o['patch']
            c = far / o['patch']
            speed = o['v'][1] * (1 - 0.65 * c) * R.uniform(0.6, 1)
            lean = speed * (0.10 + 0.3 * c)
            jet((far * math.cos(a), far * math.sin(a), r), r, (lean * math.cos(a) + R.gauss(0, 1), lean * math.sin(a) + R.gauss(0, 1), speed), on, off, density)
        elif KIND == 'sweep':
            # Ink off a brush that comes round: it goes the way of the brush, and a little outwards.
            g = i / o['jets']
            a, goes = o['arc'] * (2 * g - 1) + R.gauss(0, 0.03), R.uniform(0.1, 0.5)
            far, on = o['far'] * R.uniform(0.92, 1.04), 1 + round(o['sweeps'] * g)
            thin = r * (0.45 + 0.75 * math.sin(math.pi * min(1, g * 1.15)))
            jet((far * math.cos(a), far * math.sin(a), R.uniform(-0.04, 0.04)), thin, (speed * (math.cos(a) * goes - math.sin(a)), speed * (math.sin(a) * goes + math.cos(a)), 0), on, on + 2, density)
        elif KIND == 'mist':
            # It wells up out of a groove all along it, here more of it and there less, and each place of it opens again and again.
            x = o['long'] * ((i + R.uniform(0.2, 0.8)) / o['jets'] - 0.5)
            for _ in range(o['again']):
                jet((x, R.gauss(0, 0.03), r * 0.7), r * R.uniform(0.8, 1.2), (R.gauss(0, 0.25), R.gauss(0, 0.2), speed * R.uniform(0.6, 1.2)), on, on + R.randint(8, 16), density)
                on += R.randint(14, 24)
        elif KIND == 'column':
            # What was held down goes up, and turns as it goes.
            far = math.sqrt(R.uniform(0.15, 1)) * o['patch']
            jet((far * math.cos(a), far * math.sin(a), r), r, (-math.sin(a) * speed * o['twist'], math.cos(a) * speed * o['twist'], speed * (1.15 - 0.5 * far / o['patch'])), on, off, density)
        elif KIND == 'breath':
            jet((R.uniform(-0.02, 0.02), R.gauss(0, 0.012), R.gauss(0, 0.012)), r, (speed, R.gauss(0, 0.2), R.gauss(0, 0.2)), on, on + R.randint(4, 9), density)


box = domain()
trails()
jets()
if o['turb']:
    bpy.ops.object.effector_add(type='TURBULENCE', location=o['at'])
    field = bpy.context.object.field
    field.strength, field.size, field.noise = o['turb'], 0.35, 1
bpy.context.view_layer.objects.active = box
box.select_set(True)
bpy.ops.fluid.bake_data()
with open(os.path.join(o['folder'], 'done.json'), 'w') as done:
    json.dump(o, done)
