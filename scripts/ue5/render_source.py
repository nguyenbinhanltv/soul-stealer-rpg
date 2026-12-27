"""Verify the pond source at 09d97f4 and its shared web renderer variant."""
import hashlib


# The constructors/helpers now accept just the context fields they use.
# Restore only that single type annotation for the original whole-file digest.
CONTEXT = {
    'actors/enemyView': "Pick<RenderContext, 'assets'>",
    'actors/silks': "Pick<RenderContext, 'scene' | 'env'>",
    'vfx/glints': "Pick<RenderContext, 'scene'>",
    'vfx/arcs': "Pick<RenderContext, 'scene'>",
}

# The world extracts two drawing layers. Pin the complete new files AND the GLSL
# consumed by UE from 09d97f4. The moving mote shader belongs only to the web.
LAYERS = {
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
    if name in CONTEXT:
        return digest(text.replace('ctx: ' + CONTEXT[name], 'ctx: RenderContext', 1)) == original
    if name not in LAYERS:
        return False
    shared, names, shader = LAYERS[name]
    if current != shared:
        return False
    blocks = [text.split('const ' + key + ' = /* glsl */ `', 1)[1].split('`', 1)[0] for key in names]
    return digest('\0'.join(blocks)) == shader
