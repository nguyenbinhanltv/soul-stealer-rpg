"""Import only the validated one-shot WAVs into the disposable editor project."""
import json
import os
from pathlib import Path

import unreal as u


def main():
    folder = Path(os.environ['HK_UE5_STAGE']).resolve()
    project = Path(u.Paths.convert_relative_path_to_full(u.Paths.get_project_file_path())).resolve()
    if project != folder / 'PondProbe.uproject' or not folder.name.startswith('import-'):
        raise RuntimeError('unexpected project')
    bank = json.loads((folder / 'recipe.json').read_text(encoding='utf-8'))['bank']
    if bank not in ('PondEffects', 'PondSpringSounds'):
        raise RuntimeError('unknown effect bank')
    if (folder / 'Content' / bank).exists():
        raise RuntimeError('nonempty destination')
    sounds = json.loads((folder / 'Wave/Cues.json').read_text(encoding='utf-8'))['effects']
    tasks = {}
    for key in sounds:
        task = u.AssetImportTask()
        path = folder / 'Wave' / ('HK_' + key + '.wav')
        for name, value in dict(filename=str(path), destination_path='/Game/' + bank, automated=True,
                                 replace_existing=False, save=False, async_=False).items():
            task.set_editor_property(name, value)
        tasks[key] = task
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks(list(tasks.values()))
    names = {}
    for key, task in tasks.items():
        results = task.get_objects()
        if len(results) != 1 or not isinstance(results[0], u.SoundWave):
            raise RuntimeError(key + ': expected one sound wave')
        wave = results[0]
        wave.set_editor_property('looping', False)
        wave.set_sound_asset_compression_type(u.SoundAssetCompressionType.PCM)
        if wave.get_sound_asset_compression_type() != u.SoundAssetCompressionType.PCM:
            raise RuntimeError(key + ': PCM required')
        if abs(wave.get_editor_property('duration') * 44100 - sounds[key]['count']) > 0.5:
            raise RuntimeError(key + ': duration')
        if not u.EditorAssetLibrary.save_loaded_asset(wave, False):
            raise RuntimeError(key + ': save')
        names[key] = wave.get_path_name()
    (folder / 'sounds.json').write_text(json.dumps(names), encoding='utf-8')


main()
