"""Verify the pond source at 09d97f4 and its shared web renderer variant."""
import hashlib


# The constructors/helpers now accept just the context fields they use.
# Restore only that single type annotation for the original whole-file digest.
CONTEXT = {
    'actors/enemyView': "Pick<RenderContext, 'assets'>",
    'actors/silks': "Pick<RenderContext, 'scene' | 'env'>",
    'vfx/arcs': "Pick<RenderContext, 'scene'>",
    'vfx/phantoms': "Pick<RenderContext, 'scene' | 'assets'>",
    'vfx/strokes': "Pick<RenderContext, 'scene'>",
}

# The open world can call the last part of Clear.update without the pond's
# local enemy simulation. Pin the entire helper boundary, including the call.
# The calculation itself must still match the pond source byte for byte.
GROUND = """    this.ground(dt, root, player, telegraphs);
  }

  /** The open world has the same attack geometry but no local enemy simulation. */
  ground(dt: number, root: Vector3, player: { x: number; z: number; threatId: number }, telegraphs: readonly TelegraphState[]): void {
    this.root.copy(root);
    const danger = """

# Only the open world opts in. Reconstruct the reviewed layer before checking
# both its original whole-file digest and the independent shader digest below.
ORDER = """      aboveEffects = false,
    ) {
      batch.mesh.renderOrder = aboveEffects ? ORDER.glint + 1 : ORDER.telegraph;
"""

# Only the open world asks for wind beneath its warnings. Taking out these three
# places must give the reviewed file again, byte for byte.
LOW = [
    ("  /** `low`: for wind close to the ground, which lies beneath the warnings and is not mirrored. */\n", ''),
    (', low = false) {', ') {'),
    ('order: low ? ORDER.stroke : ORDER.arc,\n      reflect: !low,', 'order: ORDER.arc,\n      reflect: true,'),
]

# What the web has of its own in the light: the scenery of the season, which is
# there only while its flag is on, and the format of the map of shadows. Undone
# place by place, every file must be the one the desktop was made from.
SCENERY = {
    'environment': [
        ("import { flags } from '../flags';\n", ''),
        ("import { SeasonLight } from './season';\n", ''),
        ('  /** The light of the sky and the mist of the season, for the scenery that has them. */\n'
         '  readonly season?: SeasonLight;\n', ''),
        ('  /** `open`: nothing there mirrors the sky, as the map of the Tower does, so that share of its light is counted in. */\n'
         '  constructor(biome: BiomeId, open = false, scenery = flags.scenery) {', '  constructor(biome: BiomeId) {'),
        ('    if (!scenery) return;\n    this.season = new SeasonLight(biome, open);\n'
         '    Object.assign(this.uniforms, this.season.uniforms);\n', ''),
        ('    this.season?.turn(biome, omen);\n', ''),
        ('      const come = MathUtils.smoothstep(this.blend, 0.04, 0.86);\n'
         '      blendPalette(this.palette, this.before, this.after, come);\n      this.season?.blend(come);\n',
         '      blendPalette(this.palette, this.before, this.after, MathUtils.smoothstep(this.blend, 0.04, 0.86));\n'),
        ('    this.season?.update();\n', ''),
    ],
    'stylized': [
        ("import { dress, type Grain } from './grain';\n", ''),
        ('  /** What that grain is of. Told apart only with the scenery of `env.season`. */\n  grain?: Grain;\n', ''),
        ('detail = 0, grain, snow', 'detail = 0, snow'),
        ("  if (env.season && detail > 0 && grain) defines.ST_GRAIN = defines[`ST_${grain.toUpperCase()}`] = '';\n", ''),
        ('    if (env.season) dress(shader);\n', ''),
        ("${env.season ? ',sky' : ''}", ''),
    ],
    'world/diorama': [
        ("import type { Grain } from '../grain';\n", ''),
        ("const GRAIN: Record<string, Grain> = { M_Stone: 'stone', M_Wood: 'wood' };\n"
         '/** What a part of a model is made of, by the name of its material. Bronze and leaves have no grain. */\n'
         'export const grainOf = (template: { name: string }): Grain | undefined => GRAIN[template.name];\n', ''),
        ("env: RenderContext['env'], grain = grainOf(template)) {", "env: RenderContext['env']) {"),
        ('grain, snow', 'snow'),
        ('      // Paving, rocks and banks are one body, so that they are one draw.\n'
         "      material = stageSurface(template, env, template.name === 'M_Stone' ? 'bank' : undefined);\n",
         '      material = stageSurface(template, env);\n'),
    ],
    'world/greatBell': [
        ("import { grainOf } from './diorama';\n", ''),
        ('    const source = part.material as MeshStandardMaterial;\n', ''),
        ('stylize(source.clone()', 'stylize((part.material as MeshStandardMaterial).clone()'),
        ('grain: grainOf(source), ', ''),
    ],
    'world/lanterns': [
        ('export const REACH', 'const REACH'),
        ('/** Mostly steady, with an occasional gutter, each flame on its own clock. */\nexport const flicker = (t: number) =>\n'
         '  0.9 + 0.07 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.9 + 1.3) - 0.22 * Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 1.13) - 0.72);\n', ''),
        ("    grain: 'stone',\n", ''),
        ('      for (let i = 0; i < count; i++) {\n        // The gust',
         '      for (let i = 0; i < count; i++) {\n        // Mostly steady, with an occasional gutter, each flame on its own clock.\n'
         '        const t = frame.time * 1.7 + i * 13.7;\n'
         '        const flicker = 0.9 + 0.07 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.9 + 1.3)'
         ' - 0.22 * Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 1.13) - 0.72);\n        // The gust'),
        ('flicker(frame.time * 1.7 + i * 13.7) *', 'flicker *'),
    ],
    'world/lights': [
        ("import { Haze } from '../haze';\nimport { shadowTarget } from '../targets';\n", ''),
        ('export const HAZE_DISTANCE', 'const HAZE_DISTANCE'),
        ('  /** The mirror is drawn first and reads the map, so the card has to have it by then, though there is nothing in it yet. */\n'
         '  const mapped = (size: number) => {\n    key.shadow.mapSize.setScalar(size);\n    const map = shadowTarget(size);\n'
         '    ctx.renderer.initRenderTarget(map);\n    key.shadow.map = map;\n  };\n  mapped(ctx.quality.shadowSize);\n',
         '  key.shadow.mapSize.setScalar(ctx.quality.shadowSize);\n'),
        ('env.season ? new Haze() : new FogExp2', 'new FogExp2'),
        ('      if (env.season) {\n        env.season.power = 1 - CLOUDED.fill * heaven + GLARE.fill * glare;\n'
         "        env.season.uniforms.uFine.value = ctx.quality.level === 'low' ? 0 : 1;\n      }\n", ''),
        ('      if (fog instanceof Haze) fog.mist = env.season!.mist;\n', ''),
        ('      key.shadow.map?.dispose();\n      mapped(quality.shadowSize);\n',
         '      key.shadow.mapSize.setScalar(quality.shadowSize);\n      key.shadow.map?.dispose();\n      key.shadow.map = null;\n'),
    ],
}

# How the ronin bears himself between his moves is seen on the web only, and there
# only while the flag `clips` is on. Without it he turns as the desktop has him turn.
BEARING = {
    'actors/player': [
        ("import { flags } from '../../flags';\n", ''),
        ("import { Bearing, ROUND } from './bearing';\n", ''),
        ("import { kitOf } from './figureMotion';\nimport { tower } from './manners';\n", ''),
        ('  /** How he stands and goes between his moves. His clips for that come after the title, and only if they are to be seen. */\n'
         '  let bearing: Bearing | undefined;\n  const learn = () => {\n'
         "    motion.learn(kitOf(shape.bones().model, [...assets.clips('ronin'), ...assets.clips('bearing')], tower));\n"
         '    bearing = new Bearing({ turns: true, sprints: false });\n  };\n'
         '  /** Metres to whoever is nearest of those who are after him. */\n'
         '  const foe = ({ enemies, player: { x, z } }: Readonly<SimState>) =>\n'
         '    enemies.reduce((least, enemy) => (enemy.hp > 0 ? Math.min(least, Math.hypot(enemy.x - x, enemy.z - z)) : least), Infinity);\n', ''),
        ('    if (bearing) {\n      act.gait = bearing.gait;\n'
         "      if (act.clip === 'run') act.clip = bearing.gait;\n      if (act.clip === 'idle') act.clip = bearing.clip;\n"
         "      if (act.clip === 'turn_l' || act.clip === 'turn_r') Object.assign(act, { progress: bearing.progress, duration: ROUND.seconds, again: bearing.begins });\n"
         '    }\n', ''),
        ("      if (!bearing && flags.clips && assets.has?.('bearing')) learn();\n      if (bearing) {\n"
         "        const busy = sim.phase !== 'playing' || (player.action !== 'idle' && player.action !== 'run') || lift.aloft;\n"
         "        const fights = sim.phase === 'playing' && ['slash', 'cast', 'guard', 'parry', 'issen', 'hurt'].includes(player.action);\n"
         "        bearing.update(dt, { busy, fights, foe: foe(sim), safe: sim.phase !== 'playing', speed: Math.hypot(player.vx, player.vz) });\n"
         '        facing = bearing.face(dt, facing, player.facing);\n      } else facing = dampAngle(', '      facing = dampAngle('),
    ],
}
WEB = {**SCENERY, **BEARING}

# The world extracts two drawing layers. Pin the complete new files AND the GLSL
# consumed by UE from 09d97f4. The moving mote shader belongs only to the web,
# and so do the glints drawn in ink: who does not ask for them gets the old shader.
LAYERS = {
    # Only the formats of its buffers and when they are made have changed on the web.
    'post': ('25a6750623dc789b2b985fecccb5f17834815775b3c53f507bf8688d4cce81c4',
             ('FINAL',), '3e2b5dc16074d0b6b8bb3cad25a4cf48affa04b464f13ea1fbe006b9270946e1'),
    'vfx/glints': ('4d80d91dc4aa204081a36454cf30cfdcb285ab7e7fbffa20f36b53fd3b61ee42',
                   ('VERTEX', 'FRAGMENT'), '12631b536f74cd3246da65a4a2fee5a1581463ceabaaa20e64dcddef2392603a'),
    'vfx/telegraphs': ('a0190460b4bf53350cd0cebb9192ef350d62d645536689da0b34aa0c8364db99',
                       ('FRAGMENT',), '36ca7bebf3567b10ebe6ee60785a93f7cc324f6e5db06d68ef402f175ae90f82'),
    'world/weather': ('124c10728cf047e4ff88f49167f72340d90d9edeb63d857f54cd94d0be749534',
                      ('ROTATE', 'FALLING', 'FLOATING'), '591406dd1484766df8fda57173bd98c58167f9f1dcebdb76003c6a9dcf93eeb2'),
}


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def undone(text, changes):
    for new, old in changes:
        if text.count(new) != 1:
            return text
        text = text.replace(new, old, 1)
    return text


def matches(name, text, original):
    current = digest(text)
    if current == original:
        return True
    if name == 'vfx/arcs' and all(text.count(new) == 1 for new, _ in LOW):
        for new, old in LOW:
            text = text.replace(new, old, 1)
    if name in WEB:
        return digest(undone(text, WEB[name])) == original
    if name in CONTEXT:
        return digest(text.replace('ctx: ' + CONTEXT[name], 'ctx: RenderContext', 1)) == original
    if name == 'vfx/clear' and GROUND in text:
        start = '    for (const foe of this.foes) foe.seen = false;'
        pond = text.replace(GROUND, '    const danger = ', 1).replace(start, '    this.root.copy(root);\n' + start, 1)
        return digest(pond) == original
    if name not in LAYERS:
        return False
    shared, names, shader = LAYERS[name]
    if current != shared and name == 'vfx/telegraphs' and ORDER in text:
        current = digest(text.replace(ORDER, '    ) {\n', 1))
    if current != shared:
        return False
    blocks = [text.split('const ' + key + ' = /* glsl */ `', 1)[1].split('`', 1)[0] for key in names]
    return digest('\0'.join(blocks)) == shader
