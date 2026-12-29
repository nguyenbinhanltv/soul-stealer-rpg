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

# The world extracts two drawing layers. Pin the complete new files AND the GLSL
# consumed by UE from 09d97f4. The moving mote shader belongs only to the web,
# and so do the glints drawn in ink: who does not ask for them gets the old shader.
LAYERS = {
    'vfx/glints': ('4d80d91dc4aa204081a36454cf30cfdcb285ab7e7fbffa20f36b53fd3b61ee42',
                   ('VERTEX', 'FRAGMENT'), '12631b536f74cd3246da65a4a2fee5a1581463ceabaaa20e64dcddef2392603a'),
    'vfx/telegraphs': ('a0190460b4bf53350cd0cebb9192ef350d62d645536689da0b34aa0c8364db99',
                       ('FRAGMENT',), '36ca7bebf3567b10ebe6ee60785a93f7cc324f6e5db06d68ef402f175ae90f82'),
    'world/weather': ('124c10728cf047e4ff88f49167f72340d90d9edeb63d857f54cd94d0be749534',
                      ('ROTATE', 'FALLING', 'FLOATING'), '591406dd1484766df8fda57173bd98c58167f9f1dcebdb76003c6a9dcf93eeb2'),
}


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def matches(name, text, original):
    current = digest(text)
    if current == original:
        return True
    if name == 'vfx/arcs' and all(text.count(new) == 1 for new, _ in LOW):
        for new, old in LOW:
            text = text.replace(new, old, 1)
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
