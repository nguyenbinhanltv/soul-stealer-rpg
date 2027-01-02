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
        ("import { Air } from './air';\n", ''),
        ("import { SeasonLight } from './season';\n", ''),
        ("import { KeptShadow } from './keptShadow';\n", ''),
        ('  /** The light of the sky and the mist of the season, for the scenery that has them. */\n'
         '  readonly season?: SeasonLight;\n'
         '  /** The gusts that bend whatever grows there. */\n  readonly air?: Air;\n'
         '  /** The shadow of its set, for the scenery that keeps one. */\n  readonly kept?: KeptShadow;\n', ''),
        ('  /** `open`: nothing there mirrors the sky, as the map of the Tower does, so that share of its light is counted in. */\n'
         '  constructor(biome: BiomeId, open = false, scenery = flags.scenery) {', '  constructor(biome: BiomeId) {'),
        ('    if (!scenery) return;\n    this.season = new SeasonLight(biome, open);\n    this.air = new Air();\n'
         '    this.kept = new KeptShadow();\n'
         '    Object.assign(this.uniforms, this.season.uniforms, this.air.uniforms, this.kept.uniforms);\n', ''),
        ('    this.season?.turn(biome, omen);\n', ''),
        ('      const come = MathUtils.smoothstep(this.blend, 0.04, 0.86);\n'
         '      blendPalette(this.palette, this.before, this.after, come);\n      this.season?.blend(come);\n',
         '      blendPalette(this.palette, this.before, this.after, MathUtils.smoothstep(this.blend, 0.04, 0.86));\n'),
        ('    this.season?.update();\n', ''),
        ('    this.air?.update(u.uWind.value, dt * pace);\n', ''),
        ('    this.kept?.dispose();\n', ''),
    ],
    'stylized': [
        ("import { AIR_GLSL } from './air';\n", ''),
        ('/** The same for the scenery that has a wind of its own, see air.ts: it passes from one plant to the next, whichever way each is turned. */\n'
         'const VERTEX_AIR = /* glsl */ `\n#ifdef ST_WIND\n{\n  mat4 stPlace = modelMatrix;\n'
         '  #ifdef USE_INSTANCING\n  stPlace = stPlace * instanceMatrix;\n  #endif\n'
         '  float stBend = uv.x * uStWind * bendAt((stPlace * vec4(transformed, 1.0)).xz, uv.y * 6.2832);\n'
         '  // Back into the plant, which is turned and has a size of its own.\n'
         '  transformed += (vec4(uAir.z, 0.0, uAir.w, 0.0) * stPlace).xyz * (stBend / length(stPlace[0].xyz));\n'
         '  transformed.y -= 0.15 * stBend * length(uAir.zw);\n}\n#endif\n`;\n\n', ''),
        ('env.air ? `${VERTEX_PARS}\\n#ifdef ST_WIND\\n${AIR_GLSL}\\n#endif` : VERTEX_PARS', 'VERTEX_PARS'),
        ('env.air ? VERTEX_AIR : VERTEX_WIND', 'VERTEX_WIND'),
        ("import { dress, type Grain } from './grain';\n", ''),
        ('  /** What that grain is of. Told apart only with the scenery of `env.season`. */\n  grain?: Grain;\n', ''),
        ('detail = 0, grain, snow', 'detail = 0, snow'),
        ("  if (env.season && detail > 0 && grain) defines.ST_GRAIN = defines[`ST_${grain.toUpperCase()}`] = '';\n", ''),
        ('    if (env.season) dress(shader);\n', ''),
        ("${env.season ? ',sky' : ''}", ''),
    ],
    'actors/grove': [
        ('    const { air } = env;\n', ''),
        ('air ? { x: air.uniforms.uAir.value.z, z: air.uniforms.uAir.value.w } : env.uniforms.uWind.value', 'env.uniforms.uWind.value'),
        ('    // A grove gives way from one side to the other, as its gust runs through it.\n', ''),
        ('air ? LEANS * 1.4 * air.bendAt(x, z) : LEANS', 'LEANS'),
    ],
    'world/diorama': [
        ('DirectionalLight, Frustum, Group', 'DirectionalLight, Group'),
        ("import { grainOf } from '../grain';\n", ''),
        ("import { LAYER_KEPT } from '../keptShadow';\n", ''),
        ("import { rackOf } from './greatBell';\nimport { trunksOf } from './foliage';\n", ''),
        ('  const lens = new Matrix4();\n  const view = new Frustum();\n'
         '  const take = (template: MeshStandardMaterial, part: BufferGeometry) => {\n',
         "  const source = ctx.assets.instantiate('diorama');\n  source.updateMatrixWorld(true);\n  source.traverse((o) => {\n"
         "    // The water sheet has its own system.\n    if (!(o instanceof Mesh) || o.name.startsWith('water')) return;\n"
         '    const template = o.material as MeshStandardMaterial;\n'),
        ('    parts.push(part);\n  };\n'
         "  const source = ctx.assets.instantiate('diorama');\n  source.updateMatrixWorld(true);\n  source.traverse((o) => {\n"
         '    // The water sheet has its own system, and so has the grass where each season has its own.\n'
         "    if (!(o instanceof Mesh) || o.name.startsWith('water') || (env.air && o.name === 'grass')) return;\n", ''),
        ('    take(o.material as MeshStandardMaterial, part);\n', '    parts.push(part);\n'),
        ('  // What never moves and is of the same stone and wood goes along with it.\n  if (env.air)\n'
         '    for (const { material, shape } of [...trunksOf(ctx.assets), ...rackOf(ctx.assets)]) {\n'
         '      merged.push(shape);\n      take(material, shape);\n    }\n', ''),
        ('shadowCells(geometry, !!env.air)', 'shadowCells(geometry)'),
        ('shadowCells(low, !!env.air)', 'shadowCells(low)'),
        ("(_renderer, _object, _camera, light) => { if (ctx.quality.level !== 'high' && !light.layers.isEnabled(LAYER_KEPT))",
         "() => { if (ctx.quality.level !== 'high')"),
        (' else batch.whole();', ''),
        ('    env.kept?.hold(mesh);\n', ''),
        ('  // Where the shadow of the whole set is kept, there is nothing left for it to do.\n'
         '  const cache = light && !env.kept ? cacheDiorama(ctx,group,light) : undefined;\n',
         '  const cache = light && cacheDiorama(ctx,group,light);\n'),
        ("ctx.quality.level === 'high' || env.kept?.covers)", "ctx.quality.level === 'high')"),
        ('      if (env.air) {\n        const { camera } = ctx;\n        camera.updateMatrixWorld();\n'
         '        view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));\n'
         '        for (const batch of cells) batch.look(view);\n      }\n', ''),
        ("env: RenderContext['env'], grain = grainOf(template)) {", "env: RenderContext['env']) {"),
        ('grain, snow', 'snow'),
        ('      // Paving, rocks and banks are one body, so that they are one draw.\n'
         "      material = stageSurface(template, env, template.name === 'M_Stone' ? 'bank' : undefined);\n",
         '      material = stageSurface(template, env);\n'),
    ],
    'world/greatBell': [
        ('MathUtils, Matrix4, Mesh', 'MathUtils, Mesh'),
        ('type BufferGeometry, ', ''),
        ('type AssetLibrary, ', ''),
        ("import { grainOf } from '../grain';\n", ''),
        ('/** The stone and the wood of its rack, for whoever draws them along with others of their kind. */\n'
         'export function rackOf(assets: AssetLibrary): { material: MeshStandardMaterial; shape: BufferGeometry }[] {\n'
         '  const place = new Matrix4().makeRotationY(BELL_YAW).setPosition(TOLL.x, 0, TOLL.z);\n  return assets\n'
         "    .parts('bell', 'bell_rack')\n"
         '    .map((part) => ({ material: part.material as MeshStandardMaterial, shape: part.geometry }))\n'
         '    .filter(({ material }) => grainOf(material))\n'
         '    .map(({ material, shape }) => ({ material, shape: shape.clone().applyMatrix4(place) }));\n}\n\n', ''),
        ('  // With a wind of its own the scenery draws the rest of it, see `rackOf`.\n', ''),
        ('.filter((part) => !env.air || !grainOf(part.material as MeshStandardMaterial))', ''),
        ('    const source = part.material as MeshStandardMaterial;\n', ''),
        ('stylize(source.clone()', 'stylize((part.material as MeshStandardMaterial).clone()'),
        ('grain: grainOf(source), ', ''),
        ('    env.kept?.hold(mesh);\n', ''),
    ],
    'world/lanterns': [
        ('  type BufferGeometry,\n', ''),
        ('type AssetLibrary, ', ''),
        ("import { coarser, drawPlainly, farShadow, recedes, receding } from '../farShape';\n", ''),
        ('/** Metres within which the corners of its stone become one where little of it is seen. '
         'Around the flame they stay, or its window would lose the bars. */\n'
         'const COARSE = { stone: 0.08, window: 0.06 };\n'
         'export function plainerLantern(assets: AssetLibrary, stone: BufferGeometry) {\n'
         "  const flame = assets.parts('props', 'lantern_light')[0].geometry;\n  flame.computeBoundingBox();\n"
         '  return receding(stone, coarser(stone, COARSE.stone, flame.boundingBox!.clone().expandByScalar(COARSE.window)));\n}\n', ''),
        ('  // Its shadow and its picture in the water need less of it.\n'
         '  const plainer = env.air && plainerLantern(assets, stonePart.geometry);\n', ''),
        ('plainer?.shape ?? stonePart.geometry', 'stonePart.geometry'),
        ('  env.kept?.hold(stone);\n', ''),
        ('  if (plainer) {\n    recedes(stoneMaterial);\n    stone.customDepthMaterial = farShadow();\n'
         '    const { value: far } = env.season!.uniforms.uFar;\n'
         '    drawPlainly(stone, plainer.simple, (eye) => places.every((place) => place.position.distanceTo(eye) > far.y));\n  }\n\n', ''),
        ('      plainer?.shape.dispose();\n      stone.customDepthMaterial?.dispose();\n', ''),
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
         '        env.season.drawAt(ctx.quality.level);\n      }\n', ''),
        ('      if (fog instanceof Haze) fog.mist = env.season!.mist;\n', ''),
        ("import { lookAlong } from '../aim';\n", ''),
        ('HemisphereLight, Object3D }', 'HemisphereLight, Object3D, Vector3 }'),
        ('  // All of the set stands around the middle of the pond.\n  const { kept } = env;\n  let turned = env.turning;\n'
         '  let water = env.uniforms.uWaterLevel.value;\n'
         '  const keep = () => kept?.setLevel(ctx.quality.kept ? ctx.quality.level : null);\n'
         '  kept?.watch(ctx.renderer, scene);\n  keep();\n',
         '  const right = new Vector3();\n  const up = new Vector3();\n  const focus = new Vector3();\n'),
        # What stood here is in `aim.ts` now, which light.py holds to every byte.
        ('      const { x, z } = anchors.root;\n      lookAlong(key, x, z, palette.keyDirection, DISTANCE);\n',
         '      // Move the shadow frustum in whole texels, so edges do not crawl as it follows.\n'
         '      const direction = palette.keyDirection;\n      right.set(0, 1, 0).cross(direction).normalize();\n'
         '      up.copy(direction).cross(right);\n      const texel = (REACH * 2) / key.shadow.mapSize.x;\n'
         '      const snap = (v: number) => Math.round(v / texel) * texel;\n      const { x, z } = anchors.root;\n'
         '      focus.set(0, 0, 0);\n      focus.addScaledVector(right, snap(right.x * x + right.z * z));\n'
         '      focus.addScaledVector(up, snap(up.x * x + up.z * z));\n'
         '      focus.addScaledVector(direction, direction.x * x + direction.z * z);\n'
         '      target.position.copy(focus);\n      key.position.copy(focus).addScaledVector(direction, DISTANCE);\n'),
        ('      if (!kept) return;\n'
         '      // Leaves and flowers change places with the season, and what floats goes up and down with the water.\n'
         '      const level = env.uniforms.uWaterLevel.value;\n'
         '      if (env.turning || turned || Math.abs(level - water) > 0.01) {\n        kept.change();\n        water = level;\n      }\n'
         '      turned = env.turning;\n      kept.aim(0, 0, palette.keyDirection);\n    },\n'
         '    onContextRestored() {\n      kept?.watch(ctx.renderer, scene);\n', ''),
        ('      keep();\n', ''),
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

# What the scenery of the web has been given since, piece by piece, each behind a switch of its own. None of it is on the desktop.
MAPS = {
    'environment': [
        ("import { paletteOf, type BiomePalette } from './palette';\n",
         "import { copyPalette, paletteOf, PALETTES, type BiomePalette } from './palette';\n"),
        ('/** Metres on which the light around a fight that is set apart from its surroundings goes out. */\n'
         'export const HUSH_FADES = 5;\n'
         '\n'
         '/** For shaders with the uniforms of the environment. */\n'
         'export const HUSH_GLSL = /* glsl */ `\n'
         'uniform vec4 uHush; // a fight: x, z, metres from there that stay as they are, and how much of the light is gone beyond\n'
         '/** What is left of the light of sun, moon and sky at a place. Lamps burn on. */\n'
         'float hushAt(vec2 p) { return 1.0 - uHush.w * smoothstep(0.0, 1.0, (length(p - uHush.xy) - uHush.z) * ${(1 / HUSH_FADES).toFixed(4)}); }\n'
         '`;\n'
         '\n',
         ''),
        ('  /** The moon or the sun as the pond shows it: where it stands, and its light. */\n'
         '  uDiscAt: IUniform<Vector4>;\n'
         '  uDiscLight: IUniform<Vector4>;\n',
         ''),
        ('    this.palette = paletteOf(biome, null);\n'
         '    this.before = paletteOf(biome, null);\n'
         '    this.after = paletteOf(biome, null);\n',
         '    this.palette = copyPalette(PALETTES[biome]);\n'
         '    this.before = copyPalette(PALETTES[biome]);\n'
         '    this.after = copyPalette(PALETTES[biome]);\n'),
        ("      // three's Vector4 begins with w = 1, and that would be night everywhere.\n"
         '      uHush: { value: new Vector4(0, 0, 0, 0) },\n'
         '      // The moon or the sun as the pond shows it, see `world/moonpath.ts`. Nothing of it while nobody says where it stands.\n'
         '      uDiscAt: { value: new Vector4(0, 1, 0, 1) },\n'
         '      uDiscLight: { value: new Vector4(0, 0, 0, 0) },\n',
         ''),
    ],
    'stylized': [
        ("import { HUSH_GLSL, LOCAL_LIGHTS, SEASON_GLSL, type Environment } from './environment';\n",
         "import { LOCAL_LIGHTS, SEASON_GLSL, type Environment } from './environment';\n"),
        ("import { terrainUniforms, type Terrain } from './terrain';\n",
         ''),
        ('  /** Level ground with turf and trails on it. Goes with the grain of earth. */\n'
         '  terrain?: Terrain;\n',
         ''),
        ('  /** What two fight on: it does not grow dark with what lies around them. */\n'
         '  stage?: boolean;\n',
         ''),
        ('${HUSH_GLSL}\n',
         ''),
        ('vec3 stLit = totalDiffuse + totalSpecular;\n'
         '#if !defined(ST_STAGE) && (!defined(ST_FX) || defined(ST_TURN))\n'
         '// Whoever fights stays in the light, wherever he stands.\n'
         'if (uHush.w > 0.0) stLit *= hushAt(vStWorld.xz);\n'
         '#endif\n'
         'stLit += diffuseColor.rgb * localLight(vStWorld, stNormal) * uStLamp;\n',
         'vec3 stLit = totalDiffuse + totalSpecular + diffuseColor.rgb * localLight(vStWorld, stNormal) * uStLamp;\n'),
        ('  const { rim = 0.5, lamp = 1, detail = 0, grain, terrain, snow = false, wet = false, wind = 0, fx = false, turns = false, softNormals = false, stage = false } = options;\n',
         '  const { rim = 0.5, lamp = 1, detail = 0, grain, snow = false, wet = false, wind = 0, fx = false, turns = false, softNormals = false } = options;\n'),
        ("  if (stage) defines.ST_STAGE = '';\n",
         ''),
        ('  if (terrain && defines.ST_EARTH !== undefined) {\n'
         "    defines.ST_TERRAIN = '';\n"
         "    if (terrain.fallen) defines.ST_FALLEN = '';\n"
         '  }\n',
         ''),
        ('      ...(terrain && terrainUniforms(terrain)),\n',
         ''),
    ],
    'palette': [
        ("import { flags } from '../flags';\n",
         ''),
        ("import { COOL } from './bed';\n",
         ''),
        ('/**\n'
         ' * Dusk in autumn: the low sun stays warm, and what it does not reach takes the blue of the sky away from it. With shade as orange as the\n'
         ' * light, stone, earth, leaves and figures were all one colour. `sun`: how much stronger it shines\n'
         ' * for that while no omen stands in the sky. Under the red one a warning has nothing to spare.\n'
         ' */\n'
         'const DUSK: Partial<Record<BiomeId, { sun: number; colors: Partial<Record<KeysOf<Color>, Color>> }>> = {\n'
         "  autumn: { sun: 1.15, colors: { key: c('#ffbd85'), hemiSky: c('#838ba9'), hemiGround: c('#151a27'), fog: c('#2b242d'), shadowTint: c('#05070f') } },\n"
         '};\n'
         '\n',
         ''),
        ('  const cool = flags.shallows && COOL[biome];\n'
         '  if (cool) {\n'
         '    palette.waterDeep.copy(cool.waterDeep);\n'
         '    palette.waterShallow.copy(cool.waterShallow);\n'
         '  }\n'
         '  const dusk = flags.dusk && DUSK[biome];\n'
         '  if (dusk) {\n'
         '    for (const [key, color] of Object.entries(dusk.colors) as [KeysOf<Color>, Color][]) palette[key].copy(color);\n'
         '    if (!omen) palette.keyIntensity *= dusk.sun;\n'
         '  }\n',
         ''),
    ],
    'world/lights': [
        ('/** How much of the dusk around a fight with a lord the haze takes on. Left as light as by day it would lie over the dark like milk. */\n'
         'const HUSHED = 0.85;\n',
         ''),
        ('      fog.color.copy(palette.fog).multiplyScalar((1 - CLOUDED.haze * heaven) * (1 - HUSHED * env.uniforms.uHush.value.w));\n',
         '      fog.color.copy(palette.fog).multiplyScalar(1 - CLOUDED.haze * heaven);\n'),
    ],
    'world/sky': [
        ("import { flags } from '../../flags';\n",
         ''),
        ("import { shineOn } from './moonpath';\n",
         ''),
        ('  #ifdef MOONPATH\n'
         '  // The pond draws the moon by itself. In its mirror only an eclipse is left, and the sky leaves no mark that anything stands there.\n'
         '  bool mirrored = cameraPosition.y < -1.0;\n'
         '  if (mirrored) disc *= uEclipse;\n'
         '  #endif\n',
         ''),
        ('  #ifdef MOONPATH\n'
         '  if (mirrored) gl_FragColor.a = 0.0;\n'
         '  #endif\n',
         ''),
        ('/** During play the disc hangs where the pond mirrors it into view: whoever stands in the middle sees it between two lanterns, over the edge of\n'
         ' * the stones and below the crowns of the trees; on the title it rests on the skyline. */\n'
         'const PLAY_DIRECTION = (flags.moonpath ? new Vector3(-0.245, 0.575, -0.785) : new Vector3(-0.2, 0.66, -0.75)).normalize();\n',
         '/** During play the disc hangs where the pond mirrors it into view; on the title it rests on the skyline. */\n'
         'const PLAY_DIRECTION = new Vector3(-0.2, 0.66, -0.75).normalize();\n'),
        ("    defines: flags.moonpath && ctx.env.season ? { MOONPATH: '' } : {},\n",
         ''),
        ('      shineOn(uniforms, palette, direction, material.uniforms.uDiscShape.value as Vector2, Math.max(clouds, closed));\n',
         ''),
    ],
}

# Huyền Nguyệt, the skill on Q. The desktop keeps the rules from before it, in which
# nobody ever does it, so none of these places would be reached there.
MOON = {
    'actors/player': [
        ("import { skills } from '../../world/crafts/sword';\n", ''),
        ("  if (player.action === 'moon') return 'slash_2';\n  return player.action as Clip;\n", '  return player.action;\n'),
        ('/** Huyền Nguyệt is the second cut up to where it has landed, and slower. */\nconst CUTS = skills.moon.part!;\n\n', ''),
        ("    act.part = player.action === 'moon' ? [CUTS.from, CUTS.to] : undefined;\n", ''),
        ("'issen', 'moon', 'hurt']", "'issen', 'hurt']"),
    ],
}
# The fist fighter and the master of seals of the Tower. The desktop has the swordsman
# alone, who is never offered the two gifts of either and strikes with none of their skills.
CALLINGS = {
    'emblems': [
        ("  aftershock: 'M4.500 10.500A9 9 0 0 1 19.500 10.500M8 12.500A5 5 0 0 1 16 12.500M2.500 17H8L10 14.500L13 20.500L15 17H21.500',\n"
         "  twinforce: 'M5 9.500A7.500 7.500 0 0 1 18.500 8M18.800 4V8.300H14.500M19 14.500A7.500 7.500 0 0 1 5.500 16M5.200 20V15.700H9.500M12 10A2 2 0 1 0 12 14A2 2 0 1 0 12 10Z',\n"
         "  gather: 'M12 2.500V8.500M9.500 6L12 8.500L14.500 6M12 21.500V15.500M9.500 18L12 15.500L14.500 18M2.500 12H8.500M6 9.500L8.500 12L6 14.500M21.500 12H15.500M18 9.500L15.500 12L18 14.500',\n"
         "  eye: 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3ZM6 12C8 9 10 8 12 8C14 8 16 9 18 12C16 15 14 16 12 16C10 16 8 15 6 12ZM12 10.500A1.500 1.500 0 1 0 12 13.500A1.500 1.500 0 1 0 12 10.500Z',\n", ''),
    ],
    'palette': [
        ("  aftershock: c('#6fd6e8'),\n  twinforce: c('#a8c8ff'),\n  gather: c('#74e0b4'),\n  eye: c('#bfe6cf'),\n", ''),
    ],
    'vfx/lotuses': [
        ("import { CALLINGS } from '../../game/callings';\nimport { CALLING_ORDER, OATH_ORDER, OFFER }", 'import { BLESSING_ORDER, OATH_ORDER, OFFER }'),
        ('/** What any calling can be offered, those of the swordsman first. */\n', ''),
        ('[...new Set<GiftId>([...CALLING_ORDER.flatMap((id) => CALLINGS[id].gifts), ...OATH_ORDER])]', '[...BLESSING_ORDER, ...OATH_ORDER]'),
        # Nobody swears there before he sets out.
        ('(sim.oath || sim.vows.length) && sim.phase', 'sim.oath && sim.phase'),
    ],
    'vfx/numbers': [
        ('import type { DamageSource, GameEvent }', 'import type { GameEvent }'),
        ('/** What he strikes himself, unlike what flies for him. */\n'
         "const HANDS: ReadonlySet<DamageSource> = new Set<DamageSource>(['katana', 'halfmoon', 'turned', 'parry', 'issen', "
         "'crescent', 'rumble', 'burst', 'quake', 'chain', 'star', 'grand', 'unseal']);\n", ''),
        ('HANDS.has(e.source)', "e.source === 'katana' || e.source === 'turned' || e.source === 'parry' "
         "|| e.source === 'issen' || e.source === 'crescent'"),
    ],
}
# The web has six new figures to be, a man and a woman of each calling, some of whom wear no
# scarf. The desktop keeps the ronin.
FIGURES = {
    'actors/player': [
        ('/** The swordsman: his body in the pose of the moment, his scarf, the selves he leaves behind, and the light of the souls in him. */\n',
         '/** The ronin: his body in the pose of the moment, his scarf, the selves he leaves behind, and the light of the souls in him. */\n'),
        ("import { learnsLate, type Figure } from '../figures';\n",
         ''),
        ("import { gauzeOf, HAT, outfitOf, scarfOf, veil } from './outfit';\n",
         "import { HAT, Outfit } from './outfit';\n"),
        ('export function createPlayer(ctx: RenderContext, shape: Shape, figure: Figure): SceneSystem {\n',
         'export function createPlayer(ctx: RenderContext, shape: Shape): SceneSystem {\n'),
        ('  const motion = new RoninMotion(body, assets.clips(figure));\n',
         "  const motion = new RoninMotion(body, assets.clips('ronin'));\n"),
        ('  const outfit = outfitOf(ctx, body, figure, SCARF_TINT);\n'
         '  const scarf = scarfOf(outfit)?.scarf;\n'
         '  const gauze = gauzeOf(ctx, figure, RONIN_RIMS);\n'
         '  const thin = gauze && veil(body, gauze);\n'
         '  const ghosts = new Afterimages(body, shape, assets.parts(figure, HAT), SOUL_GHOSTS);\n',
         '  const outfit = new Outfit(ctx, body, SCARF_TINT);\n'
         '  const { scarf } = outfit;\n'
         "  const ghosts = new Afterimages(body, shape, assets.parts('ronin', HAT), SOUL_GHOSTS);\n"),
        ('  scene.add(model, ghosts.group);\n'
         '  if (scarf) {\n'
         '    scarf.mesh.renderOrder = RONIN_ORDER;\n'
         '    scene.add(scarf.mesh);\n'
         '  }\n',
         '  scarf.mesh.renderOrder = RONIN_ORDER;\n'
         '  scene.add(model, scarf.mesh, ghosts.group);\n'),
        ("  /** How he stands and goes between his moves. The ronin's clips for that come after the title, and only if they are to be seen. */\n",
         '  /** How he stands and goes between his moves. His clips for that come after the title, and only if they are to be seen. */\n'),
        ("    if (learnsLate(figure)) motion.learn(kitOf(shape.bones().model, [...assets.clips(figure), ...assets.clips('bearing')], tower));\n",
         "    motion.learn(kitOf(shape.bones().model, [...assets.clips('ronin'), ...assets.clips('bearing')], tower));\n"),
        ("      if (!bearing && flags.clips && (!learnsLate(figure) || assets.has?.('bearing'))) learn();\n",
         "      if (!bearing && flags.clips && assets.has?.('bearing')) learn();\n"),
        ("      if (thin) thin.visible = ctx.quality.level !== 'low';\n",
         ''),
        ('      body.fx.flash.value = Math.max(flash * flash * FLASH, soft * 0.06);\n',
         '      body.fx.flash.value = scarf.fx.flash.value = Math.max(flash * flash * FLASH, soft * 0.06);\n'),
        ('      if (scarf) {\n'
         '        scarf.fx.flash.value = body.fx.flash.value;\n'
         '        scarf.fx.aura.value.copy(SOUL_COLOR).multiplyScalar(glow * 0.5);\n'
         '      }\n',
         '      scarf.fx.aura.value.copy(SOUL_COLOR).multiplyScalar(glow * 0.5);\n'),
        ('      gauze?.geometry.dispose();\n'
         '      gauze?.material.dispose();\n',
         ''),
    ],
}
# What came last is taken out first.
WEB = {name: [change for layer in (MAPS, FIGURES, CALLINGS, MOON, BEARING, SCENERY) for change in layer.get(name, [])]
       for name in {**MAPS, **FIGURES, **CALLINGS, **MOON, **BEARING, **SCENERY}}

# The lords of the open world also strike along an arc, and nobody in the pond
# does. The desktop is given these files without it, see `without_lords`.
LORDS = {
    'vfx/bolts': [("({ uniforms }: Pick<Kit, 'uniforms'>)", '({ uniforms }: Kit)')],
    'vfx/clear': [
        ('import type { SimState } from', 'import type { SimState, TelegraphState } from'),
        ("import type { Sign } from './telegraphs';\n", ''),
        ('x, z }: Sign, at:', 'x, z }: TelegraphState, at:'),
        ("  if (shape === 'band') {\n    const round = Math.min(halfAngle, Math.atan2(aside, ahead));\n"
         '    return Math.hypot(aside - radius * Math.sin(round), ahead - radius * Math.cos(round)) < width / 2 + ROOM;\n  }\n', ''),
        ('telegraphs: readonly Sign[]', 'telegraphs: readonly TelegraphState[]'),
    ],
    'vfx/telegraphs': [
        ('/** The lords of the open world also strike along an arc, which nobody in the Tower does. '
         'Its radius is that of the middle line. */\n'
         "export type Sign = Omit<TelegraphState, 'shape'> & { shape: TelegraphState['shape'] | 'band' };\n", ''),
        ('line: 2, band: 3 }', 'line: 2 }'),
        ('  bool line = aPlace.w > 1.5 && aPlace.w < 2.5;\n'
         '  float out_ = aSize.x + (aPlace.w > 2.5 ? aSize.z * 0.5 : 0.0);\n', '  bool line = aPlace.w > 1.5;\n'),
        ('vec2(out_ + ', 'vec2(aSize.x + '),
        ('/** Distance to the middle line of an arc that opens forward. */\nfloat arc(vec2 p, float half_, float r) {\n'
         '  vec2 edge = vec2(sin(half_), cos(half_));\n  p.x = abs(p.x);\n'
         '  return edge.y * p.x > edge.x * p.y ? length(p - edge * r) : abs(length(p) - r);\n}\n', ''),
        ('  } else if (vShape > 2.5) {\n    // The fill grows out of the middle line and reaches both rims at once.\n'
         '    front = arc(vAt, vSize.y, r);\n    d = front - vSize.z * 0.5;\n    front -= vSize.z * 0.5 * fill;\n', ''),
        ('(0.6 * (vShape > 2.5 ? vSize.z : r))', '(0.6 * r)'),
        ('(t: Sign): View', '(t: TelegraphState): View'),
        ('list: readonly Sign[]', 'list: readonly TelegraphState[]'),
    ],
}

# One's own blows and skills in the open world are drawn in layers, see src/render/vfx/hands.ts, and the picture
# gives way under the great ones, see worldLens.ts. Nothing of that is compiled where nobody asks for it, and the
# pond does not. The desktop is given these files without it, byte for byte.
DEPTH = {
    'post': [
        ('  Vector3,\n',
         ''),
        ('#ifdef SLIPS\n'
         'uniform vec4 uSlip; // centre, reach in screen heights, strength\n'
         'uniform vec3 uWay;  // which way it is slit, or a dent if the last of them is 0\n'
         '#endif\n',
         ''),
        ('  #ifdef SLIPS\n'
         '  if (uSlip.w != 0.0) {\n'
         '    vec2 wide = vec2(uTexel.y / uTexel.x, 1.0);\n'
         '    vec2 away = (vUv - uSlip.xy) * wide;\n'
         '    if (uWay.z > 0.5) {\n'
         '      // Both sides of a slit slip along it, the less the farther off they are.\n'
         '      float side = dot(away, vec2(-uWay.y, uWay.x));\n'
         '      float along = dot(away, uWay.xy) / uSlip.z;\n'
         '      at += uWay.xy / wide * sign(side) * uSlip.w * exp(-abs(side) * 6.0 - along * along * 1.5);\n'
         '    } else at -= away / wide * uSlip.w * exp(-dot(away, away) / (uSlip.z * uSlip.z));\n'
         '  }\n'
         '  #endif\n',
         ''),
        ('  #ifdef SLIPS\n'
         '  // It only bends what is there. A veil of light over the field would hide the blow it comes from.\n'
         '  c *= 1.0 + 0.22 * crest;\n'
         '  #else\n',
         ''),
        ('  c += vec3(0.16, 0.42, 0.5) * crest * 0.35;\n'
         '  #endif\n',
         '  c += vec3(0.16, 0.42, 0.5) * crest * 0.35;\n'),
        ('/** Where the picture gives way: see `uSlip` and `uWay`. */\n'
         'export type Slip = { readonly place: Vector4; readonly way: Vector3 };\n'
         '\n',
         ''),
        ('  /** Counts only where `slips` is on. */\n'
         '  readonly slip: Slip = { place: new Vector4(), way: new Vector3() };\n',
         ''),
        ('      uSlip: { value: this.slip.place },\n'
         '      uWay: { value: this.slip.way },\n',
         ''),
        ('    });\n'
         '    this.applyDefines();\n',
         '    });\n'
         '    this.applyBloomDefine();\n'),
        ('      this.applyDefines();\n',
         '      this.applyBloomDefine();\n'),
        ('  private applyDefines(): void {\n'
         "    this.final.defines = { ...(this.bloom && { BLOOM: '' }), ...(this.slipping && { SLIPS: '' }) };\n",
         '  private applyBloomDefine(): void {\n'
         "    this.final.defines = this.bloom ? { BLOOM: '' } : {};\n"),
        ('  }\n'
         '  private slipping = false;\n'
         '  /** Whether the picture can give way at all. Without it nothing of that is even compiled. */\n'
         '  set slips(on: boolean) {\n'
         '    if (on === this.slipping) return;\n'
         '    this.slipping = on;\n'
         '    this.applyDefines();\n',
         ''),
    ],
    'vfx/arcs': [
        ("import type { Depth } from './depth';\n"
         "import { FOES_GLSL, HAND, STROKES_GLSL, type Hand } from './hands';\n",
         ''),
        ('  /** What it is made of, see hands.ts. Without depth all of them are sheets. */\n'
         '  hand: Hand;\n',
         ''),
        ('attribute float aHand;\n'
         'varying float vHand;\n',
         ''),
        ('  vHand = aHand;\n',
         ''),
        ('varying float vHand;\n'
         '#ifdef DEEP\n'
         '${STROKES_GLSL}\n'
         '#endif\n'
         '${FOES_GLSL}\n',
         ''),
        ('  if (vHand > 2.5) {\n'
         '    byFoes(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);\n'
         '    return;\n'
         '  }\n',
         ''),
        ('#ifdef DEEP\n'
         '  if (vHand > 0.5) {\n'
         '    if (vHand > 1.5) bristles(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);\n'
         '    else threads(vLook.w, vStroke.x, across, age, vLook.z, seed, vStroke.w, vLook.y, vTint);\n'
         '    return;\n'
         '  }\n'
         '#endif\n',
         ''),
        ('const LAYOUT = { aPlace: 4, aSweep: 4, aShape: 4, aTime: 4, aTint: 3, aHand: 1 };\n',
         'const LAYOUT = { aPlace: 4, aSweep: 4, aShape: 4, aTime: 4, aTint: 3 };\n'),
        ('    reach: 1, gather: 0, width: 0.5, thick: 0.1, sweep: 0.1, fade: 0.2, power: 1, tint: new Color(), seed: 0, hand: HAND.sheet,\n',
         '    reach: 1, gather: 0, width: 0.5, thick: 0.1, sweep: 0.1, fade: 0.2, power: 1, tint: new Color(), seed: 0,\n'),
        ("  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, low = false, depth?: Depth) {\n"
         "    const material = effectMaterial('arcs', { uNoise: uniforms.uNoise }, VERTEX, FRAGMENT);\n",
         "  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, low = false) {\n"),
        ('      material: depth?.wears(material) ?? material,\n',
         "      material: effectMaterial('arcs', { uNoise: uniforms.uNoise }, VERTEX, FRAGMENT),\n"),
        ('    arc.hand = HAND.sheet;\n',
         ''),
        ('      data[i++] = arc.hand;\n',
         ''),
    ],
    'vfx/glints': [
        ("import type { Depth } from './depth';\n"
         "import { BUNDLES, BUNDLES_GLSL } from './hands';\n",
         ''),
        ("import { BRUSH_GLSL, effectMaterial, ORDER, WET_GLSL } from './shading';\n",
         "import { BRUSH_GLSL, effectMaterial, ORDER } from './shading';\n"),
        (' *\n'
         ' * and what has depth, see hands.ts: sheaf, dry, burst and bloom, and with the flag `shine` flower, pillar, dart and forked\n',
         ''),
        ('const KIND = { loop: -2, drum: -1, star: 0, halo: 1, ring: 2, comet: 3, cut: 4, brushed: 5, ...BUNDLES } as const;\n',
         'const KIND = { loop: -2, drum: -1, star: 0, halo: 1, ring: 2, comet: 3, cut: 4, brushed: 5 } as const;\n'),
        ('\n'
         '/** Ink takes no light from its power: it covers as much as it is told to, and is still there when the light is spent. */\n',
         '\n'
         '/** Wet ink, darker than anything it is written on, so it reads on snow and on wet stone alike. */\n'
         "export const WET = new Color('#10191a');\n"
         'export const WET_GLSL = `vec3(${WET.toArray().map((v) => v.toFixed(4)).join()})`;\n'
         '\n'
         '/** Ink takes no light from its power: it covers as much as it is told to, and is still there when the light is spent. */\n'),
        ('#ifdef DEEP\n'
         '${BUNDLES_GLSL}\n'
         '#endif\n',
         ''),
        ('#ifdef DEEP\n'
         '  if (vKind > 5.5) {\n'
         '    if (vKind > 9.5) dart();\n'
         '    else if (vKind > 8.5) forked();\n'
         '    else if (vKind > 7.5) pillar();\n'
         '    else if (vKind > 6.5) dragged();\n'
         '    else sheaf();\n'
         '    return;\n'
         '  }\n'
         '  if (vKind < -2.5) {\n'
         '    if (vKind < -4.5) flower();\n'
         '    else if (vKind < -3.5) bloom();\n'
         '    else burst();\n'
         '    return;\n'
         '  }\n'
         '#endif\n',
         ''),
        ('  /** `inked`: the kinds that are drawn in ink are wanted as well. `depth`: and those that need it. */\n'
         "  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, inked = false, depth?: Depth) {\n"
         "    const material = effectMaterial('glints', { uNoise: uniforms.uNoise }, VERTEX, inked ? INKED : FRAGMENT);\n",
         '  /** `inked`: the kinds that are drawn in ink are wanted as well. */\n'
         "  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, inked = false) {\n"),
        ('      material: depth?.wears(material) ?? material,\n',
         "      material: effectMaterial('glints', { uNoise: uniforms.uNoise }, VERTEX, inked ? INKED : FRAGMENT),\n"),
        ('      // Both of these come and go by themselves.\n'
         '      else if (g.kind === KIND.burst || g.kind === KIND.bloom) power = g.power;\n'
         '      else if (g.kind === KIND.flower) {\n'
         '        power = g.power;\n'
         '        head = g.line;\n'
         '      }\n',
         ''),
        ('        power = g.kind === KIND.pillar || g.kind === KIND.forked ? g.power : g.power * (1 - smooth(0.55, 1, t));\n',
         '        power = g.power * (1 - smooth(0.55, 1, t));\n'),
        ('  private readonly pool = new Pool<Glint>(144, () => ({\n',
         '  private readonly pool = new Pool<Glint>(72, () => ({\n'),
    ],
    'vfx/shading': [
        ('/** Wet ink, darker than anything it is written on, so it reads on snow and on wet stone alike. */\n'
         "export const WET = new Color('#10191a');\n"
         'export const WET_GLSL = `vec3(${WET.toArray().map((v) => v.toFixed(4)).join()})`;\n',
         ''),
    ],
}

# The world extracts two drawing layers. Pin the complete new files AND the GLSL
# consumed by UE from 09d97f4. The moving mote shader belongs only to the web,
# and so do the glints drawn in ink: who does not ask for them gets the old shader.
LAYERS = {
    # Only the formats of its buffers and when they are made have changed on the web, and that the scenery darkens the corners first.
    'post': ('01fb428d785b804e82cff8c0d188059bc20088b7f5ab2b59cf9880a9f5a95a4a',
             ('FINAL',), '3e2b5dc16074d0b6b8bb3cad25a4cf48affa04b464f13ea1fbe006b9270946e1'),
    'vfx/glints': ('9ff0c7b53338b501bec15766ac6b3b2e74c2b47e1d2a6cadcf35cf7aac166aad',
                   ('VERTEX', 'FRAGMENT'), '12631b536f74cd3246da65a4a2fee5a1581463ceabaaa20e64dcddef2392603a'),
    'vfx/telegraphs': ('a0190460b4bf53350cd0cebb9192ef350d62d645536689da0b34aa0c8364db99',
                       ('FRAGMENT',), '36ca7bebf3567b10ebe6ee60785a93f7cc324f6e5db06d68ef402f175ae90f82'),
    'world/weather': ('53eeed4442ef9fc3727edc816b2cfc9a0e1a1a234e997bcae840b93869dcb2b3',
                      ('ROTATE', 'FALLING', 'FLOATING'), '591406dd1484766df8fda57173bd98c58167f9f1dcebdb76003c6a9dcf93eeb2'),
}


# A blow that has met a wind-up is told of by the sign itself, which only the web does. Undone, the reviewed file comes back.
FOILS = {
    'vfx/telegraphs': [
        ("import { Foils } from '../../engine/foils';\n"
         "import { flags } from '../../flags';\n", ''),
        ('/** A blow has stopped him: the line springs apart. Or it has not: the sign flares up once more. */\n'
         'const BREAK = 0.28;\n'
         'const FLARE = 0.3;\n', ''),
        ('attribute vec4 aState;  // fill, snap (below 0: broken off), presence (above 1: it flares), seconds alive\n', 'attribute vec4 aState;  // fill, snap, presence, seconds alive\n'),
        ('uniform vec3 uOwn;\n', ''),
        ('  float flare = max(0.0, vState.z - 1.0);\n'
         '  light += (uTint + kindle(uTint) * 0.9) * (rim * 2.0 + inner * 0.45) * flare;\n'
         '  cover = max(cover, (rim + inner * 0.5) * flare);\n'
         '  if (snap < 0.0) {\n'
         '    // His blow has broken it off: the line parts into splinters in his own colour, which grow short and thin as they fly out.\n'
         '    float age = -snap;\n'
         '    float along = (vShape > 1.5 && vShape < 2.5 ? vAt.y + vAt.x : atan(vAt.x, vAt.y) * r) * 1.45 + seed * 5.0;\n'
         '    float middle = abs(fract(along) - 0.5) * 2.0;\n'
         '    float uneven = fract(sin(floor(along) * 12.9898 + seed * 78.233) * 43758.5453);\n'
         '    float taper = saturate(1.0 - middle / (1.0 - 0.55 * age));\n'
         '    float out_ = d + 0.04 - age * (0.10 + 0.20 * uneven) - (fract(along) - 0.5) * 0.16 * age;\n'
         '    float thin = (0.075 - 0.035 * age) * sqrt(taper);\n'
         '    float shown = (1.0 - smoothstep(thin - px, thin + px, abs(out_))) * step(0.01, taper) * (1.0 - age * age);\n'
         '    float hot = (1.0 - age) * (1.0 - age);\n'
         '    light = (uOwn * 0.9 + vec3(0.55) * hot) * shown;\n'
         '    cover = shown * 0.9;\n'
         '  }\n'
         '  if (vPattern > 0.5 && snap == 0.0) {\n', '  if (vPattern > 0.5 && snap <= 0.0) {\n'),
        ('  owner: number;\n'
         '  /** Whether a blow has just broken it off, and when one last failed to. */\n'
         '  foiled: boolean;\n'
         '  struck: number;\n', ''),
        ('  const foils = new Foils();\n', ''),
        ('    onEvent(event, sim) {\n', '    onEvent(event) {\n'),
        ('      const foil = flags.foils ? foils.read(event, sim.enemies) : null;\n'
         "      if (foil && event.type === 'hit') layer.struck(event.enemyId, foil === 'foiled', clock.now);\n", ''),
        ('      if (flags.foils) foils.look(sim.enemies);\n', ''),
        ("    material: effectMaterial('telegraphs', { uNoise: noise, uSnow: snow, uTint: { value: COLORS.hostile }, uOwn: { value: COLORS.soul } }, VERTEX, FRAGMENT),\n", "    material: effectMaterial('telegraphs', { uNoise: noise, uSnow: snow, uTint: { value: COLORS.hostile } }, VERTEX, FRAGMENT),\n"),
        ('  const views: View[] = Array.from({ length: MAX_SHOWN }, () => ({ pattern: 0, id: 0, owner: 0, foiled: false, struck: -1, seen: false, left: 0, ended: -1, landed: false, time: 0, fill: 0, shape: 0, x: 0, z: 0, facing: 0, radius: 1, halfAngle: 1, width: 1 }));\n', '  const views: View[] = Array.from({ length: MAX_SHOWN }, () => ({ pattern: 0, id: 0, seen: false, left: 0, ended: -1, landed: false, time: 0, fill: 0, shape: 0, x: 0, z: 0, facing: 0, radius: 1, halfAngle: 1, width: 1 }));\n'),
        ('      free.owner = t.ownerId;\n'
         '      free.foiled = false;\n'
         '      free.struck = -1;\n', ''),
        ('    mesh: batch.mesh,\n', ''),
        ('    },\n'
         '    /** A blow has met whoever strikes here, and has broken his attack off, or has not. */\n'
         '    struck(owner: number, foiled: boolean, now: number) {\n'
         '      for (const view of views) {\n'
         '        if (!view.id || view.owner !== owner) continue;\n'
         '        view.foiled = foiled;\n'
         '        view.struck = now;\n'
         '      }\n', ''),
        ('          const broken = view.foiled && !view.landed;\n'
         '          if (since >= (view.landed ? SNAP : broken ? BREAK : CANCEL)) {\n', '          if (since >= (view.landed ? SNAP : CANCEL)) {\n'),
        ('          } else if (broken) {\n'
         '            presence = 1;\n'
         '            snap = -Math.max(0.001, since / BREAK);\n', ''),
        ('        } else if (view.struck >= 0 && !view.foiled && now - view.struck < FLARE) presence += (1 - (now - view.struck) / FLARE) ** 2;\n', '        }\n'),
    ],
}

# With the flag `savage` the foes of the Tower wear hair, hide, scales and ink, see src/render/actors/hides.ts, and their
# strokes have looks of their own, see FOES_GLSL in hands.ts. The desktop has none of it yet and is given these files without.
SAVAGE = {
    'palette': [
        ('/** Hostile, so they are warm: the gold of a shield, an ember about to burst, the rose at the hem of a shadow. A shade of ink has a mask of bone. */\n',
         '/** Hostile, so all of them are warm: the gold of a shield, an ember about to burst, the rose at the hem of a shadow. */\n'),
        ("shade: flags.savage ? c('#cfc2a0') : c('#ff2a78') };", "shade: c('#ff2a78') };"),
        ("/** What burns on a foe while it does nothing to anybody: old bronze, so dull that nobody takes it for the yellow of a warning either. */\nexport const REST_COLOR = c('#b58a58');\n",
         ''),
    ],
    'actors/weld': [
        ("import { hides, mark } from './hides';\n", ''),
        ('      mark(surface, color, to, material.name, rims, RIM, glows ? paint : undefined, i);\n', ''),
        ('    hides(shader, material);\n', ''),
    ],
    'actors/enemyView': [
        ('/** With the flag `shine`, how much is left of the white on the body itself: as little as in the open world. What was struck, and by what, is to be seen. */\n'
         'const PALES = 1 / 6;\n', ''),
        ('(flags.shine ? PALES : 1) * this.character.flash', 'this.character.flash'),
        ("import { dressed, kindle } from './hides';\n"
         "import { flags } from '../../flags';\n",
         "import { dressed } from './hides';\n"),
        ('  /** How much of its body grows pale before a blow where it is dark. Stone must stay dark, or it turns to clay; paper is light already. */\n'
         '  kindles: number;\n',
         ''),
        ('  husk: { glow: 2.4, alarm: 7, heat: 1.2, kindles: 1, flash: 0.3, burnsFrom: 0.2 },\n'
         '  wisp: { glow: 2.2, alarm: 6, heat: 1, kindles: 0.5, flash: 0.3, burnsFrom: 0.15 },\n'
         '  kasa: { glow: 1.9, alarm: 5, heat: 1.1, kindles: 0.7, flash: 0.28, burnsFrom: 0.3 },\n'
         '  toad: { glow: 1.9, alarm: 3.2, heat: 0.9, kindles: 1, flash: 0.24, burnsFrom: 0.5 },\n'
         '  spider: { glow: 1.7, alarm: 4.5, heat: 0.9, kindles: 1, flash: 0.24, burnsFrom: 0.45 },\n'
         '  mada: { glow: 2.6, alarm: 6, heat: 0.7, kindles: 0.8, flash: 0.26, burnsFrom: 0.35 },\n'
         '  brute: { glow: 2.2, alarm: 6.5, heat: 0.9, kindles: 0, flash: 0.2, burnsFrom: 0.35 },\n'
         '  warden: { glow: 2.6, alarm: 6.5, heat: 0.5, kindles: 0.25, flash: 0.1, burnsFrom: 0.5 },\n',
         '  husk: { glow: 2.4, alarm: 7, heat: 1.2, flash: 0.3, burnsFrom: 0.2 },\n'
         '  wisp: { glow: 2.2, alarm: 6, heat: 1, flash: 0.3, burnsFrom: 0.15 },\n'
         '  kasa: { glow: 1.9, alarm: 5, heat: 1.1, flash: 0.28, burnsFrom: 0.3 },\n'
         '  toad: { glow: 1.9, alarm: 3.2, heat: 0.9, flash: 0.24, burnsFrom: 0.5 },\n'
         '  spider: { glow: 1.7, alarm: 4.5, heat: 0.9, flash: 0.24, burnsFrom: 0.45 },\n'
         '  mada: { glow: 2.6, alarm: 6, heat: 0.7, flash: 0.26, burnsFrom: 0.35 },\n'
         '  brute: { glow: 2.2, alarm: 6.5, heat: 0.9, flash: 0.2, burnsFrom: 0.35 },\n'
         '  warden: { glow: 2.6, alarm: 6.5, heat: 0.5, flash: 0.1, burnsFrom: 0.5 },\n'),
        ('/** How light the floor is in each season beside that of summer: moss and brown leaves swallow light, snow gives it back. */\n'
         'const FLOOR: Record<BiomeId, number> = { spring: 0.75, summer: 1, autumn: 0.65, winter: 1.3 };\n'
         '/** Light of the floor at which foes light up in full before a blow, and at which not at all: spring, autumn, rain and eclipse, and a day on summer stone or on snow. */\n'
         'const GLOOM = { full: 2.35, none: 2.5 };\n'
         '/** What the red moon leaves of that light: it is as strong as another, but so red that stone looks darker under it. */\n'
         'const REDDENED = 0.85;\n'
         '/** The same for the light that lets them turn to bone instead of straw: rain at its brightest, and a clear day in autumn. */\n'
         'const DAY = { from: 1.6, full: 2.2 };\n',
         ''),
        ('import type { AttackId, BiomeId, EnemyAnim,', 'import type { AttackId, EnemyAnim,'),
        ("import { Surfacing } from './surfacing';\n", ''),
        ('  /** Only water ghosts come up from below. */\n  private readonly surfacing: Surfacing | null;\n', ''),
        ("    this.surfacing = flags.savage && kind === 'mada' ? new Surfacing(this.model) : null;\n", ''),
        ('    this.surfacing?.reset();\n', ''),
        ('        this.surfacing?.before();\n', ''),
        ('        this.surfacing?.after(enemy, progress, this.deferred);\n', ''),
        ('  /** How far it is lit by what it is about to do. */\n'
         '  private kindled = 0;\n',
         ''),
        ('  /** From the soles to the crown, as the model has it. */\n'
         '  private readonly tall: number;\n',
         ''),
        ('    private readonly ctx: RenderContext,\n', '    ctx: RenderContext,\n'),
        ('    this.tall = this.body.mesh.geometry.boundingBox!.max.y;\n', ''),
        ('    this.alarm = this.ward = this.kindled = 0;\n', '    this.alarm = this.ward = 0;\n'),
        ('    if (flags.savage) {\n'
         '      // At once, so that one sees who it will be, and out as soon as the blow has fallen.\n'
         "      const lit = anim === 'windup' ? MathUtils.smoothstep(progress, 0, 0.35) : anim === 'attack' ? 1 - MathUtils.smoothstep(progress, 0.35, 0.8) : 0;\n"
         '      this.kindled += (lit - this.kindled) * (1 - Math.exp(-16 * dt));\n'
         '      // A dark body on pale stone is the clearest there is: there the pale one lost every vote, and on brown floors it won nearly all.\n'
         '      const { biome, omen, palette } = this.ctx.env;\n'
         '      const light = palette.keyIntensity * FLOOR[biome];\n'
         '      // What comes up from below has the red of its own circle behind it, not the stone.\n'
         "      const gloom = this.surfacing ? 1 : 1 - MathUtils.smoothstep(light * (omen === 'blood' ? REDDENED : 1), GLOOM.full, GLOOM.none);\n"
         '      kindle(this.body.mesh.material, this.kindled * character.kindles * gloom, this.tall, MathUtils.smoothstep(light, DAY.from, DAY.full));\n'
         '    }\n',
         ''),
        ("import { dressed } from './hides';\n", ''),
        ("dressed(kind, familyOf(kind) === 'pierce' ? { ...RIMS, M_Cloth: PAPER } : RIMS));",
         "familyOf(kind) === 'pierce' ? { ...RIMS, M_Cloth: PAPER } : RIMS);"),
    ],
    # What foes throw flies in a stroke of ink.
    'vfx/telegraphs': [
        ('/**\n'
         ' * Red on stone is as light as the stone, and in black and white it was gone. An even line of bone runs along the edge, with a brush of ink\n'
         ' * outside it that swells and thins, so that the edge can be seen without its colour.\n'
         ' */\n'
         'const EDGED = /* glsl */ `\n'
         '  float bone = inside * smoothstep(-0.062 - px, -0.046 + px, d);\n'
         '  light = mix(light, vec3(0.98, 0.90, 0.74), bone);\n'
         '  cover = mix(cover, 1.0, bone);\n'
         '  float drawn = mix(0.035, 0.135, swell);\n'
         '  float ink_ = (1.0 - inside) * (1.0 - smoothstep(drawn - px, drawn + px, d));\n'
         '  light *= 1.0 - ink_;\n'
         '  cover = max(cover, ink_ * 0.9);\n'
         '`;\n'
         '\n',
         ''),
        ("${flags.savage ? EDGED : ''}\n", ''),
    ],
    'vfx/bolts': [
        ("import { flags } from '../../flags';\n"
         "import type { GameEvent, ReturnedState } from '../../game/types';\n"
         "import type { Shard } from '../../game/workshops/types';\n",
         "import type { GameEvent, ReturnedState } from '../../game/types';\n"),
        ('/** A plate out of the kiln flies as a burning sherd: metres of its radius and above the floor, and the ticks that it has to fly. */\n'
         'const SHERD = { radius: 0.25, high: 0.5, flies: 154 };\n',
         ''),
        ('  const put = (x: number, y: number, z: number, radius: number, vx: number, vz: number, seed: number, age: number, grown: number, his: 0 | 1) => {\n'
         '    const { data } = batch;\n'
         '    let i = batch.next();\n'
         '    data[i++] = x;\n'
         '    data[i++] = y;\n'
         '    data[i++] = z;\n'
         '    data[i++] = radius;\n'
         '    data[i++] = vx;\n'
         '    data[i++] = 0;\n'
         '    data[i++] = vz;\n'
         '    data[i++] = seed;\n'
         '    data[i++] = age;\n'
         '    data[i++] = grown;\n'
         '    data[i++] = his;\n'
         '  };\n'
         '\n'
         '  const sherd = ({ group, life, vx, vz, x, z }: Readonly<Shard>, alpha: number) => {\n'
         '    const age = (SHERD.flies - life + alpha) / 60, [sx, sz] = [x - vx * (1 - alpha), z - vz * (1 - alpha)];\n'
         '    put(sx, SHERD.high, sz, SHERD.radius, vx, vz, hash(group * 7 + Math.round(vx * 40)), age, smooth(0, 0.1, age), 0);\n'
         '    marks.glow(sx, sz, SHERD.radius * 3, COLORS.hostile, 0.42, 0.16);\n'
         '  };\n'
         '\n'
         '  const draw = (bolt: Readonly<ReturnedState>, alpha: number, his: 0 | 1) => {\n'
         '    const { x, y, z } = seenAt(bolt, alpha, his === 1, ctx.giant, at);\n'
         "    const back = bolt.kind === 'skull' ? BEHIND / Math.hypot(bolt.vx, bolt.vz) : 0;\n"
         '    const grown = smooth(0, 0.14, bolt.age);\n'
         '    // What he sends back sets off at its full size.\n'
         '    put(x - bolt.vx * back, y, z - bolt.vz * back, bolt.radius * (his ? 1.25 : 0.4 + 0.6 * grown), bolt.vx, bolt.vz, hash(bolt.id), bolt.age, grown, his);\n',
         '  const draw = (bolt: Readonly<ReturnedState>, alpha: number, his: 0 | 1) => {\n'
         '    const { x, y, z } = seenAt(bolt, alpha, his === 1, ctx.giant, at);\n'
         "    const back = bolt.kind === 'skull' ? BEHIND / Math.hypot(bolt.vx, bolt.vz) : 0;\n"
         '    const grown = smooth(0, 0.14, bolt.age);\n'
         '    const { data } = batch;\n'
         '    let i = batch.next();\n'
         '    data[i++] = x - bolt.vx * back;\n'
         '    data[i++] = y;\n'
         '    data[i++] = z - bolt.vz * back;\n'
         '    // What he sends back sets off at its full size.\n'
         '    data[i++] = bolt.radius * (his ? 1.25 : 0.4 + 0.6 * grown);\n'
         '    data[i++] = bolt.vx;\n'
         '    data[i++] = 0;\n'
         '    data[i++] = bolt.vz;\n'
         '    data[i++] = hash(bolt.id);\n'
         '    data[i++] = bolt.age;\n'
         '    data[i++] = grown;\n'
         '    data[i++] = his;\n'),
        ('      if (flags.savage && sim.workshop) for (const plate of sim.workshop.shards) sherd(plate, frame.foeAlpha);\n',
         ''),
        ("import { REST_COLOR } from '../palette';\n",
         ''),
        ('attribute vec3 aLook;   // seconds alive, size of the flame, 1 on its way back, and below 0 how much it is at rest\n',
         'attribute vec3 aLook;   // seconds alive, size of the flame, 1 on its way back\n'),
        ('varying float vRest;\nvoid main() {\n',
         'void main() {\n'),
        ('  vHis = max(aLook.z, 0.0);\n  vRest = max(-aLook.z, 0.0);\n  float tail = max(5.2 * seen, 2.2) * aLook.y * (1.0 + 1.1 * vHis);\n',
         '  float tail = max(5.2 * seen, 2.2) * aLook.y * (1.0 + 1.1 * aLook.z);\n  vHis = aLook.z;\n'),
        ('varying float vRest;\nuniform vec3 uTint;\n',
         'uniform vec3 uTint;\n'),
        ('uniform vec3 uRest;\n',
         ''),
        ('  vec3 c = mix(mix(mix(uDeep, uRest * 0.16, vRest), uHisDeep, vHis), mix(mix(uTint, uRest * 0.6, vRest), uHis, vHis) * 1.15, smoothstep(-0.05, 0.35, heat));\n  c = mix(c, mix(mix(vec3(1.0, 0.24, 0.045) * 1.7, uRest * 1.1, vRest), kindle(uHis) * 1.3, vHis), smoothstep(0.35, 0.95, heat) * (0.55 + 0.45 * lick));\n  c += mix(mix(vec3(1.0, 0.62, 0.22), vec3(0.5, 0.42, 0.3), vRest), vec3(0.75, 0.95, 1.0), vHis) * core * 2.8;\n',
         '  vec3 c = mix(mix(uDeep, uHisDeep, vHis), mix(uTint, uHis, vHis) * 1.15, smoothstep(-0.05, 0.35, heat));\n  c = mix(c, mix(vec3(1.0, 0.24, 0.045) * 1.7, kindle(uHis) * 1.3, vHis), smoothstep(0.35, 0.95, heat) * (0.55 + 0.45 * lick));\n  c += mix(vec3(1.0, 0.62, 0.22), vec3(0.75, 0.95, 1.0), vHis) * core * 2.8;\n'),
        ("  effectMaterial('bolts', { uNoise: uniforms.uNoise, uTint: { value: COLORS.hostile }, uDeep: { value: EMBER_DEEP }, uRest: { value: REST_COLOR }, uHis: { value: COLORS.soul }, uHisDeep: { value: SOUL_DEEP } }, VERTEX, FRAGMENT);\n",
         "  effectMaterial('bolts', { uNoise: uniforms.uNoise, uTint: { value: COLORS.hostile }, uDeep: { value: EMBER_DEEP }, uHis: { value: COLORS.soul }, uHisDeep: { value: SOUL_DEEP } }, VERTEX, FRAGMENT);\n"),
        ('  vAt = vec2(position.x * 2.3, position.y > 0.0 ? position.y * 2.0 : position.y * tail);\n',
         '  vAt = vec2(position.x * 1.9, position.y > 0.0 ? position.y * 1.7 : position.y * tail);\n'),
        ("/** In units of the bolt's radius: a hot ball at the origin, its flame streaming towards -y in a stroke of ink, which sets it off from any floor. */\n",
         "/** In units of the bolt's radius: a hot ball at the origin, its flame streaming towards -y. */\n"),
        ('  float heat = (1.0 - f * f) - smoothstep(0.0, mix(0.72, 1.0, vHis), far) * (1.15 - lick * 1.25) - (1.0 - lick) * 0.42;\n',
         '  float heat = (1.0 - f * f) - smoothstep(0.0, 1.0, far) * (1.15 - lick * 1.25) - (1.0 - lick) * 0.42;\n'),
        ('  // The hairs of the brush part towards the end of the stroke.\n'
         '  float hair = spread(texture2D(uNoise, vec2(vAt.x * 0.42 + seed * 5.0, vAt.y * 0.035 + time * 0.6)).r);\n'
         '  float wide = l / mix(1.95, 0.55, pow(far, 0.7));\n'
         '  float ink = smoothstep(1.0, 0.82, wide + (1.0 - hair) * smoothstep(0.1, 0.9, far) * 1.1) * (1.0 - smoothstep(0.8, 1.0, far)) * (1.0 - vHis);\n'
         '  if (max(shape, ink) <= 0.0) discard;\n',
         '  if (shape <= 0.0) discard;\n'),
        ('  paint(c * shape * vPower, max(shape * (0.80 + 0.18 * core), ink * 0.9) * vPower);\n', '  paint(c * shape * vPower, shape * (0.80 + 0.18 * core) * vPower);\n'),
    ],
    # A blow that wipes its own warning away as it goes is drawn over it, see rakes.ts.
    'vfx/shading': [
        ('  /** Ink over ground that was in danger and is no longer: a blow has gone over it. */\n  spent: 1.5,\n',
         ''),
    ],
    'vfx/strokes': [
        ("  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, brush: Brush, order: number = ORDER.stroke, most = MOST) {\n    super(ctx, uniforms, { name: 'strokes', order, most, uniforms: { uBrush: brush.uniform, uSnow: uniforms.uSnow, uNow: uniforms.uNow }, fragment: fragment(brush) });\n",
         "  constructor(ctx: Pick<RenderContext, 'scene'>, uniforms: Record<string, IUniform>, brush: Brush) {\n    super(ctx, uniforms, { name: 'strokes', order: ORDER.stroke, most: MOST, uniforms: { uBrush: brush.uniform, uSnow: uniforms.uSnow, uNow: uniforms.uNow }, fragment: fragment(brush) });\n"),
    ],
    # The crags of a stone brute glow in the colour of a warning, see slabs.ts.
    'vfx/growths': [
        ('shape: BufferGeometry, heat?: Color);', 'shape: BufferGeometry);'),
        ('shape?: BufferGeometry, heat = HEAT[kind]) {', 'shape?: BufferGeometry) {'),
        ('uHeat: { value: heat }', 'uHeat: { value: HEAT[kind] }'),
    ],
}


# With the flag `limelight` whoever is played stands in more light than the ground, see src/render/actors/limelight.ts.
# The desktop draws the swordsman as he was before.
LIMELIGHT = {
    'actors/weld': [
        ("import { limelight } from './limelight';\n", ''),
        ('    limelight(shader, material);\n', ''),
    ],
    'actors/player': [
        ("import { limelit } from './limelight';\n", ''),
        ('new Body(ctx, shape, limelit)', 'new Body(ctx, shape)'),
    ],
}


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def undone(text, changes):
    for new, old in changes:
        if text.count(new) != 1:
            return text
        text = text.replace(new, old, 1)
    return text


def without_lords(name, text):
    """The file as the pond has it, without the layers of the open world, the arc of its lords, what the foes of the Tower wear and the light on whoever is played."""
    for layer in (LIMELIGHT, SAVAGE, FOILS, DEPTH, LORDS):
        text = undone(text, layer.get(name, []))
    return text


def matches(name, text, original):
    text = without_lords(name, text)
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
