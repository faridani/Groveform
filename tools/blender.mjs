import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const blender =
  process.env.BLENDER_PATH ||
  [
    join(
      process.env.LOCALAPPDATA || homedir(),
      'Programs',
      'Blender Foundation',
      'blender-5.3.1-windows-x64',
      'blender.exe',
    ),
    'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
    '/Applications/Blender.app/Contents/MacOS/Blender',
  ].find(existsSync) ||
  'blender'

const script = fileURLToPath(new URL('studio.py', import.meta.url))
export async function convert(file, ...options) {
  return promisify(execFile)(
    blender,
    [
      '--background',
      '--factory-startup',
      '--disable-autoexec',
      '--python-exit-code',
      '2',
      '--python',
      script,
      '--',
      file,
      ...options,
    ],
    { cwd: dirname(file), timeout: 300000, windowsHide: true, maxBuffer: 2 ** 23 },
  )
}
