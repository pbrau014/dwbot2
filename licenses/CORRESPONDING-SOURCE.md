# Native library corresponding-source record — DWBOT 0.1.14

## Scope and status

This record identifies the native image-processing dependencies in the Windows x64 application-stage artifact built by workflow 30 (commit fb257914af6f4244a11053b9606822f5fac42c37). It does not certify that all corresponding source, patches, build inputs, and required notices are available. Public distribution remains blocked until that evidence is complete. The standalone Participant Reader does not bundle Sharp or these native image libraries.

DWBOT is licensed under Apache-2.0. The upstream libraries retain their own licenses. This project imposes no additional restriction on the exercise of the applicable LGPL rights, including replacing a library with a compatible modified version, or reverse engineering to debug such modifications. Windows or organization security policies may affect execution of modified binaries; no bypass or disabling of security controls is required or recommended. The applicable license conditions must be met for the actual combined work, including any required materials to rebuild or relink it.

## Identified upstream inputs

- [Sharp 0.35.5 source](https://github.com/lovell/sharp/tree/v0.35.5) and [release](https://github.com/lovell/sharp/releases/tag/v0.35.5).
- [Sharp/libvips packaging 1.3.4](https://github.com/lovell/sharp-libvips/tree/v1.3.4), including [Windows packaging script](https://github.com/lovell/sharp-libvips/blob/v1.3.4/build/win.sh) and the upstream notices retained alongside this record.
- [libvips 8.18.7 Windows build recipes and patches](https://github.com/libvips/build-win64-mxe/tree/ef19ca09af2453d127453d677c849ccb37cf5694), release tag v8.18.7.
- [Windows x64 web static-dependency development archive](https://github.com/libvips/build-win64-mxe/releases/download/v8.18.7/vips-dev-x64-web-8.18.7-static.zip), SHA-256 a736af61d3b46499760efa606e469cb14e060445b1f6fd36a1fa2e75009e1197, as reported by the upstream GitHub release. This is a binary development archive, not a corresponding-source archive.
- [Windows build container inputs](https://github.com/libvips/build-win64-mxe/blob/ef19ca09af2453d127453d677c849ccb37cf5694/container/base.Dockerfile), identifying the MXE branch llvm-mingw-20260924. The exact MXE commit and container digest used for the published binaries still need to be established; a branch name is not an immutable build pin.

The Sharp Windows packaging script selects the static-dependency development archive, meaning that replacing the outer DLL alone does not establish compliance for all libraries combined inside it.

## Recorded dependency versions

Source: the installed @img/sharp-win32-x64 package's versions.json, retained in the reviewed stage. License designations follow the upstream THIRD-PARTY-NOTICES.md; version evidence alone does not establish exact source identity.

| Component | Version | Upstream license designation |
|---|---|---|
| aom | 3.15.1 | BSD-2-Clause + AOM patent license |
| libarchive | 3.8.9 | BSD-2-Clause |
| cairo | 1.18.6 | MPL-1.1 |
| cgif | 0.5.4 | MIT |
| libexif | 0.6.26 | LGPL-3.0 |
| expat | 2.8.5 | MIT |
| libffi | 3.8.0 | MIT |
| fontconfig | 2.18.3 | Fontconfig BSD-like license |
| freetype | 2.14.3 | FreeType license |
| fribidi | 1.0.17 | LGPL-3.0 |
| glib | 2.90.0 | LGPL-3.0 |
| harfbuzz | 14.5.0 | MIT |
| libheif | 1.23.5 | LGPL-3.0 |
| highway | 1.4.0 | BSD-3-Clause |
| libimagequant | 2.4.1 | BSD-2-Clause |
| lcms | 2.19.1 | MIT |
| mozjpeg | 0826579 | zlib, IJG, BSD-3-Clause |
| pango | 1.58.2 | LGPL-3.0 |
| pixman | 0.46.4 | MIT |
| libpng | 1.6.58 | libpng license |
| proxy-libintl | 0.5 | LGPL-3.0 |
| librsvg | 2.63.2 | LGPL-3.0 |
| libtiff | 4.7.2 | libtiff BSD-like license |
| libultrahdr | 2.0.2 | MIT |
| libvips | 8.18.7 | LGPL-3.0 |
| libwebp | 1.6.0 | New BSD |
| libxml2 | 2.15.4 | MIT |
| zlib-ng | 2.3.3 | zlib |

Upstream also lists libnsgif in its notice; no distinct libnsgif version is present in the reviewed versions.json. Its actual source inclusion and license notice must be checked against the native build.

## Release obligation

Before releasing an installer or portable archive containing these binaries, the release owner must verify the exact matching source and full upstream copyright notices, including any source for static dependencies, patches, generated build inputs and required rebuilding/relinking material. Provide equivalent no-charge access to applicable corresponding source from the download location under the relevant license terms, verify downloads and preserve the source availability for the legally required period. Merely linking to upstream home pages or publishing the above version list is not sufficient to certify compliance.

The included GPL-3.0, LGPL-3.0 and MPL-1.1 texts supplement, but do not replace, the original upstream license files and specific copyright notices. They are copied without editing from the SPDX license-list-data v3.27.0 text collection. Applicable licenses remain those of the individual components.
