import { assertNoUnresolvedInputs, renderMsixIdentity } from './msix-identity.mjs';

export const MSIX_LAUNCH_CONTRACT = Object.freeze({
  administrator: Object.freeze({ id: 'DWBOT', executable: 'DWBOT.exe', entrypoint: 'src/runtime/start.js', assets: 'Assets\\Administrator' }),
  reader: Object.freeze({ id: 'ParticipantReader', executable: 'DWBOTParticipantReader.exe', entrypoint: 'src/runtime/participant-viewer.js', assets: 'Assets\\ParticipantReader' }),
  startupTaskId: 'DWBOTStartupTask',
});

const LOGO_DIMENSIONS = Object.freeze([
  Object.freeze(['Square44x44Logo.png', 44, 44]),
  Object.freeze(['Square150x150Logo.png', 150, 150]),
  Object.freeze(['Wide310x150Logo.png', 310, 150]),
]);
export const MSIX_REQUIRED_ASSETS = Object.freeze([
  Object.freeze({ path: 'Assets/StoreLogo.png', width: 50, height: 50 }),
  ...[MSIX_LAUNCH_CONTRACT.administrator, MSIX_LAUNCH_CONTRACT.reader].flatMap(app =>
    LOGO_DIMENSIONS.map(([filename, width, height]) => Object.freeze({ path: `${app.assets.replaceAll('\\', '/')}/${filename}`, width, height }))),
]);

function renderApplication(app, { displayName, description, startup = false }) {
  const startupLines = startup ? [
    '      <Extensions>',
    `        <desktop:Extension Category="windows.startupTask" Executable="${app.executable}" EntryPoint="Windows.FullTrustApplication">`,
    `          <desktop:StartupTask TaskId="${MSIX_LAUNCH_CONTRACT.startupTaskId}" Enabled="false" DisplayName="${displayName}" />`,
    '        </desktop:Extension>',
    '      </Extensions>',
  ] : [];
  return [
    `    <Application Id="${app.id}" Executable="${app.executable}" EntryPoint="Windows.FullTrustApplication">`,
    `      <uap:VisualElements DisplayName="${displayName}" Description="${description}" BackgroundColor="transparent" Square150x150Logo="${app.assets}\\Square150x150Logo.png" Square44x44Logo="${app.assets}\\Square44x44Logo.png">`,
    `        <uap:DefaultTile Wide310x150Logo="${app.assets}\\Wide310x150Logo.png" />`,
    '      </uap:VisualElements>',
    ...startupLines,
    '    </Application>',
  ];
}

// Development packages are for disposable Windows VMs only. A distinct package
// identity is not a guarantee of isolation from existing unpackaged user data.
// Production needs the restricted capability for cross-format data continuity;
// Windows 11 honors the narrow exclusions over the Windows 10 fallback.
export function renderMsixManifest({ mode, env = process.env, applicationVersion } = {}) {
  const rendered = renderMsixIdentity({ mode, env, applicationVersion });
  const production = mode === 'prod';
  const name = production ? 'DWBOT' : 'DWBOT Development';
  const readerName = production ? 'DWBOT Participant Reader' : 'DWBOT Participant Reader Development';
  const storage = production ? [
    '    <desktop6:FileSystemWriteVirtualization>disabled</desktop6:FileSystemWriteVirtualization>',
    '    <virtualization:FileSystemWriteVirtualization>',
    '      <virtualization:ExcludedDirectories>',
    '        <virtualization:ExcludedDirectory>$(KnownFolder:LocalAppData)\\DWBOT</virtualization:ExcludedDirectory>',
    '        <virtualization:ExcludedDirectory>$(KnownFolder:LocalAppData)\\dwbot2</virtualization:ExcludedDirectory>',
    '      </virtualization:ExcludedDirectories>',
    '    </virtualization:FileSystemWriteVirtualization>',
  ] : [];
  const manifest = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"',
    '         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"',
    '         xmlns:desktop="http://schemas.microsoft.com/appx/manifest/desktop/windows10"',
    '         xmlns:desktop6="http://schemas.microsoft.com/appx/manifest/desktop/windows10/6"',
    '         xmlns:virtualization="http://schemas.microsoft.com/appx/manifest/virtualization/windows10"',
    '         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"',
    '         IgnorableNamespaces="uap desktop desktop6 virtualization rescap">',
    `  ${rendered.identityXml}`,
    '  <Properties>',
    `    <DisplayName>${name}</DisplayName>`,
    `    ${rendered.publisherDisplayNameXml}`,
    '    <Logo>Assets\\StoreLogo.png</Logo>',
    ...storage,
    '  </Properties>',
    '  <Dependencies>',
    '    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.18362.0" MaxVersionTested="10.0.22000.0" />',
    '  </Dependencies>',
    '  <Resources>',
    '    <Resource Language="en-us" />',
    '  </Resources>',
    '  <Applications>',
    ...renderApplication(MSIX_LAUNCH_CONTRACT.administrator, { displayName: name, description: 'DWBOT tournament administration', startup: true }),
    ...renderApplication(MSIX_LAUNCH_CONTRACT.reader, { displayName: readerName, description: 'DWBOT read-only participant interface' }),
    '  </Applications>',
    '  <Capabilities>',
    '    <rescap:Capability Name="runFullTrust" />',
    ...(production ? ['    <rescap:Capability Name="unvirtualizedResources" />'] : []),
    '  </Capabilities>',
    '</Package>',
    '',
  ].join('\n');
  if (production) assertNoUnresolvedInputs(manifest, 'AppxManifest.xml');
  return Object.freeze({ ...rendered, manifest });
}
