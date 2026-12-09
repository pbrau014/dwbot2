# DWBOT third-party notices — 0.1.14 compliance review

**Publisher display name:** dwbot
**Microsoft Store product:** https://apps.microsoft.com/detail/9NSSNWPV16DV (9NSSNWPV16DV)
**Store package identity:** dwbot.dwbot
**Status:** INCOMPLETE — not approved for production redistribution. A dedicated public source-release destination has been selected, but the release and complete corresponding-source materials have not yet been published or verified.

DWBOT includes separately licensed third-party software. The DWBOT project license does not replace the licenses or copyrights of these components. Preserve the original notices distributed with each runtime and dependency. The files under `licenses/` provide additional license texts; the runtime payload retains its original component license files.

## Windows image-processing stack

The historical verified Windows application stage includes Sharp 0.35.5 and @img/sharp-win32-x64 0.35.5 (Apache-2.0 and LGPL-3.0-or-later for the native package). The Sharp libvips 1.3.4 Windows build recipe selects the libvips 8.18.7 static-web Windows archive. This recipe is evidence of intended upstream provenance; exact native binary correspondence still requires verification.

The upstream native notice is preserved verbatim in `licenses/SHARP-LIBVIPS-UPSTREAM-NOTICES.md`. The libvips license is in `licenses/LIBVIPS-LICENSE.txt`. GPL and LGPL texts and MPL 1.1 are in `licenses/`.

| Component | Version | Upstream license identification |
|---|---|---|
| aom | 3.15.1 | BSD-2-Clause and AOM Patent License 1.0 |
| libarchive | 3.8.9 | BSD-2-Clause |
| cairo | 1.18.6 | MPL-1.1 |
| cgif | 0.5.4 | MIT |
| libexif | 0.6.26 | LGPLv3 |
| expat | 2.8.5 | MIT |
| libffi | 3.8.0 | MIT |
| fontconfig | 2.18.3 | fontconfig license |
| freetype | 2.14.3 | FreeType License |
| fribidi | 1.0.17 | LGPLv3 |
| glib | 2.90.0 | LGPLv3 |
| harfbuzz | 14.5.0 | MIT |
| libheif | 1.23.5 | LGPLv3 |
| highway | 1.4.0 | Apache-2.0 OR BSD-3-Clause; specific file under CC0-1.0 |
| libimagequant | 2.4.1 | BSD-2-Clause, upstream fork |
| lcms | 2.19.1 | MIT |
| mozjpeg | 0826579 | zlib, IJG and BSD-3-Clause |
| pango | 1.58.2 | LGPLv3 |
| pixman | 0.46.4 | MIT |
| libpng | 1.6.58 | libpng license |
| proxy-libintl | 0.5 | LGPLv3 |
| librsvg | 2.63.2 | LGPLv3 |
| libtiff | 4.7.2 | libtiff license |
| libultrahdr | 2.0.2 | MIT |
| libvips | 8.18.7 | LGPLv3 |
| libwebp | 1.6.0 | BSD-3-Clause |
| libxml2 | 2.15.4 | MIT |
| zlib-ng | 2.3.3 | zlib-ng license |

The exact copyright notices, additional transitive dependencies and applicable license versions must be reconciled against the final staged binary set. This table does not replace those notices.

## Other bundled runtimes and dependencies

The historical application stage includes Node.js 26.13.1, CPython 3.15.2, Construct 2.10.70, lxml 6.1.3, PyCryptodome 4.4.0, wows-replay-parser 0.1.4, @img/colour 1.1.0, detect-libc 2.1.2 and semver 7.8.5. Preserve the original Node.js and Python runtime licenses and each installed package's original license notices. Versions must be reconciled again after any runtime security update.

The lxml wheel notices identify GNU libiconv under LGPL 2.1. The lxml 6.1.3 upstream wheel workflow specifies libiconv 1.18, libxml2 2.14.6, libxslt 1.1.43 and zlib 1.3.2. Those build inputs are not yet independently reconciled with the actual wheel binaries. This is a distinct corresponding-source and relinking review item.

## Corresponding source and modification rights

Original upstream sources and build materials are identified in `third-party/source-materials/provenance.json`. The repository currently preserves selected exact upstream build recipes and patches, not a complete corresponding-source archive. Source archives, distribution-specific copyright notices, relevant transitive source inputs, and materials needed to rebuild or relink the covered libraries must be collected and verified before production redistribution. **Planned corresponding-source release:** https://github.com/pbrau014/dwbot2/releases/tag/third-party-source-0.1.14 (not yet available; not an operative source offer). Production redistribution remains blocked until complete, verified source and applicable rebuilding/relinking materials are available at no charge.

**Source and licensing questions:** [dwbot.support@gmail.com](mailto:dwbot.support@gmail.com).

The public corresponding-source release, its actual downloadable archive assets and their SHA-256 digests must be verified before release. The URL alone is not evidence of compliance. The canonical stage also includes exact copies of the distributed Node.js and CPython license files under `licenses/NODEJS-LICENSE.txt` and `licenses/PYTHON-LICENSE.txt`; the build rejects a mismatch against the original runtime license files.

DWBOT must not impose restrictions inconsistent with applicable open-source licenses, including the rights to modify covered libraries and reverse engineer the combined work for debugging such modifications where required. A suitable replacement or relinking path and any required installation information must be established for each distribution, including the Store-signed MSIX. The MSIX signature does not itself establish license compliance.

## Rebuilding and replacement requirements

The source ledger records the exact Sharp/libvips build recipe and upstream patches. The librsvg 2.63.2 Cargo lock records 357 registry sources with SHA-256 checksums; the collection job is configured to cover every registry entry, including development and target-specific packages. This is a conservative source inventory, not evidence that all those packages are linked into the Windows DLL. The release archive lock, build feature selection, native inputs and actual binary correspondence still require review.

For LGPL-covered components in the native image stack, preserve the exact source, patches, build configuration and materials necessary to rebuild the linked libraries and the Sharp addon against modified compatible libraries. For lxml, reconcile the actual wheel linkage and supply the applicable source and relinking materials, including application source or object code where required. Retain the original copyright and license notices, including the applicable GPL and LGPL texts; a dependency name or generic license label is not a substitute for its notices.

The applicable terms must permit user modifications and debugging of those modifications as required by LGPLv2.1 section 6 and LGPLv3 section 4. Under LGPLv3 section 4(e), installation information is required where the conditions in GPLv3 section 6 apply. Review the actual distribution and applicable obligations. For signed MSIX, do not modify the installed protected package directory or claim a modified package retains the Store signature. Verify a lawful, usable replacement or relinking and execution path for each distribution before release. An unpackaged build is a candidate, not a demonstrated MSIX compliance solution.

License texts: https://www.gnu.org/licenses/lgpl-3.0.html and https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html. The current materials are incomplete and do not constitute a completed legal review.

## Retained exact upstream rebuilding inputs

The following additional files are preserved byte-for-byte at the upstream revisions in the source ledger:

- Sharp 0.35.5: `third-party/source-materials/sharp-0.35.5/src/binding.gyp` and `package.json` (upstream build configuration and native addon linking).
- lxml 6.1.3: `third-party/source-materials/lxml-6.1.3/setup.py` and `setupinfo.py` (extension build and native library configuration).
- libvips 8.18.7: `third-party/source-materials/build-win64-mxe-8.18.7/build/vips.mk` (upstream build recipe, used together with the retained container, plugins and patches).
- librsvg 2.63.2: `licenses/LIBRSVG-COPYING.LIB.txt` (original LGPL 2.1 license text from the locked upstream revision; retain applicable later-version terms where elected).

The collection at revision `0c7ccfc049cb16992ac439a1e251fbdb89662a81` verified all 357 Cargo registry archives and 30 of 32 native recipe archives. Fontconfig and libimagequant remain unavailable as verified pinned archives. The Rust artifact is partial source material, not a complete corresponding-source distribution. These build files do not replace the complete application and dependency source trees, native object materials where necessary, original per-component notices, or evidence of successful rebuilding, relinking and installation. All remain subject to the final distribution-specific acceptance review.

## Exact libimagequant fork materials

The copyright notices of the locked Lovell BSD-2-Clause libimagequant 2.4.1 fork are preserved in `licenses/LIBIMAGEQUANT-COPYRIGHT.txt`, with its original Meson configuration in `third-party/source-materials/libimagequant-2.4.1/meson.build`. Both correspond to upstream commit `9c6eca0f62c9fe63650c1f15e527bc94b280f4d2`. These exact files supplement, but do not substitute for, the original pinned source archive or final binary-to-source correspondence. The latest verified collection still contains only 30 of 32 native archives; complete corresponding-source and relinking acceptance remain outstanding.

## Additional release-tag license texts

Original release-tag license files are preserved under `licenses/`: `HARFBUZZ-COPYING.txt` (14.5.0), `LIBHEIF-COPYING.txt` (1.23.5), `LIBEXIF-COPYING.txt` (0.6.26), and `HIGHWAY-LICENSE.txt` (1.4.0). The exact tag commit and Git blob identities are recorded in the provenance ledger. HarfBuzz identifies additional subdirectory licenses; libheif distinguishes the library from sample applications and wrappers. Highway's original license text identifies dual licensing and an additional CC0 file. The retained libexif text is LGPL 2.1; applicable later-version election and individual source notices must be reconciled with the final binary. These top-level files do not establish complete per-file notice coverage or binary correspondence.
