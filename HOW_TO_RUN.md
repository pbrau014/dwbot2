# DWBOT portable package

1. Extract the complete ZIP to a folder you control. Do not run DWBOT from inside the ZIP.
2. Open the extracted `app` folder and double-click `run-dwbot.cmd`.
3. DWBOT stores local records under `%LOCALAPPDATA%\DWBOT\data` by default. Keep backups of records you need.

If DWBOT warns that it is running from a temporary folder, choose **No**, extract the complete ZIP to a permanent folder, and launch it there. Choose **Yes** only if you understand Windows may clear the temporary copy. The warning does not remove Windows security metadata from downloaded files.

## Verify the distribution before opening it

Use the official [DWBOT GitHub Releases page](https://github.com/pbrau014/dwbot2/releases) for approved public releases. Compare the ZIP's SHA-256 against the independently published value using Windows PowerShell:

```powershell
Get-FileHash -LiteralPath 'C:\path\to\DWBOT-Portable.zip' -Algorithm SHA256
```

A ZIP checksum verifies integrity against a trusted published digest; it is not an Authenticode publisher signature. The archive contains BUILD_INFO.json, PORTABLE-MANIFEST.json and app/application-stage-manifest.json. These identify the build revision, package kind and qualification status. A preview or candidate marked productionQualified: false or productionRelease: false is not an approved public release.

## Windows security notices

- Unsigned previews contain no production publisher signature and are intended only for controlled review.
- Locally self-signed development packages may include dev-signing.cer. This public certificate is not an approved public publisher identity. Do not import a development certificate into Root or Trusted People to run DWBOT.
- Externally signed review candidates preserve existing upstream signatures and use reconciled signatures on approved first-party scripts. They are not automatically qualified for public distribution.
- A valid signature does not establish acceptance by Windows Defender, SmartScreen or Smart App Control. Do not disable security controls or bypass organizational policies. If Windows blocks the software, contact the maintainer for an approved compatible distribution.

DWBOT's [code signing policy](https://github.com/pbrau014/dwbot2/blob/main/CODE_SIGNING_POLICY.md) describes the release authorization requirements. The current 0.1.14 previews have not completed trusted production signing or clean-machine Windows 11 Smart App Control enforcement acceptance.

## Licenses, source and removal

The application is licensed under Apache-2.0; bundled libraries retain their individual licenses. The app folder contains the component notices and corresponding-source record. See the release's source downloads and license information before redistribution.

Close DWBOT before removing the extracted portable application folder. Removing program files does not delete local tournament records, backups, participant Reader records or browser storage. Keep any required backups and use the application or the documented Windows data removal options before deleting those records. See PRIVACY.md for data locations and privacy information.
