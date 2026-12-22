// The pure half of install-from-packs.mjs: which tarball is which package, and package.json pointed at them.
// Kept apart so a test can hold it without packing anything.

/** `onderling-chat-agent-0.3.3.tgz` → `@onderling/chat-agent` (pnpm pack's file name for a scoped package). */
export function packNames(files, dir) {
  const byName = {};
  for (const f of files) {
    const m = /^onderling-(.+?)-(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.tgz$/.exec(f);
    if (!m) continue;
    const name = `@onderling/${m[1]}`;
    if (byName[name]) throw new Error(`two packs for ${name}: ${byName[name]} and ${f}`);
    byName[name] = `file:${dir}/${f}`;
  }
  return byName;
}

/**
 * package.json with every @onderling/* dependency on its pack, and every @onderling/* package (also the ones
 * only another pack depends on) overridden to its pack, so npm never asks the registry for one. A direct
 * dependency without a pack is refused: the install would otherwise fetch an old published version unseen.
 */
export function pointAtPacks(pkg, byName) {
  const out = structuredClone(pkg);
  const missing = [];
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const name of Object.keys(out[field] ?? {})) {
      if (!name.startsWith('@onderling/')) continue;
      if (byName[name]) out[field][name] = byName[name];
      else missing.push(name);
    }
  }
  if (missing.length) throw new Error(`no pack for ${missing.join(', ')}: is the checkout's packages/ complete?`);
  out.overrides = { ...(out.overrides ?? {}), ...byName };
  return out;
}
