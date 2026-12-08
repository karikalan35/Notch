// Gives Aether.exe its own icon and version details (electron-builder would need Wine to do this on Linux or macOS).
const fs = require('fs');
const path = require('path');

exports.default = async function (context) {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = require('resedit');
  const exePath = path.join(context.appOutDir, context.packager.appInfo.productFilename + '.exe');
  const icoPath = path.join(context.packager.projectDir, 'build', 'icon.ico');
  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath));
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
  const group = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group ? group.id : 1, group ? group.lang : 1033, iconFile.icons.map(i => i.data));

  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const lang = vi.getAllLanguagesForStringValues()[0] || { lang: 1033, codepage: 1200 };
    const v = context.packager.appInfo.version;
    vi.setStringValues(lang, { ProductName: 'Aether', FileDescription: 'Aether, a notch for your desktop', CompanyName: 'Aether', LegalCopyright: 'Aether', OriginalFilename: 'Aether.exe', InternalName: 'Aether', FileVersion: v, ProductVersion: v });
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  \u2022 Aether.exe icon and version details set');
};
