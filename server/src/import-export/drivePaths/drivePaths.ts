const DRIVE_LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

/** A path on a lettered drive, `E:\Movies` or the root `E:\`. */
const ON_A_DRIVE = /^[a-z]:[\\/]/i;

/**
 * Where a folder may be once Windows gives its drive another letter: the same
 * path under every other one. None for a network path, which has no letter,
 * and none off Windows.
 */
export function drivePaths(
  path: string,
  platform: NodeJS.Platform = process.platform
): string[] {
  if (platform !== 'win32' || !ON_A_DRIVE.test(path)) {
    return [];
  }
  const own = path[0].toUpperCase();
  return DRIVE_LETTERS.filter((letter) => letter !== own).map(
    (letter) => letter + path.slice(1)
  );
}
