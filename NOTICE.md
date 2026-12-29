# Third-Party Notices

This project redistributes the third-party components listed below.

These components are **not** covered by [LICENSE.md](LICENSE.md). They remain
the property of their respective owners and are governed by their own licences.
Kuanyu Studio, the copyright holder of the first-party work in this repository, **does
not own** any of them and makes no claim to their copyright, trademarks or
licence terms.

---

## GSAP 3.12.5

| | |
| --- | --- |
| Component | GSAP (GreenSock Animation Platform) |
| Version | 3.12.5 |
| Copyright | Copyright (c) 2008-2023, GreenSock. All rights reserved. |
| Licence | GreenSock standard "no charge" licence — <https://gsap.com/standard-license> |
| Licensing overview | <https://gsap.com/licensing/> |
| Redistributed file | `assets/vendor/gsap/gsap.min.js` |
| Preserved licence notice | `assets/vendor/gsap/LICENSE.txt` |
| Provenance record | `assets/vendor/gsap/SOURCE.txt` |

GSAP is vendored locally and loaded as the project's animation runtime. The
minified file is redistributed **unmodified**, exactly as published in the
official `gsap@3.12.5` npm package.

`assets/vendor/gsap/LICENSE.txt` preserves the licence notice distributed in
that package. `assets/vendor/gsap/SOURCE.txt` records the package source, the
retrieval date, the npm integrity hash, the archive SHA-256 and the vendored
runtime SHA-256, so the redistributed file can be verified against upstream.
Both files must be kept alongside the runtime and must ship with any deployment
of this project.

The linked GreenSock licence contains the governing terms for GSAP. If those
terms conflict with anything in [LICENSE.md](LICENSE.md), the GreenSock terms
govern GSAP.

---

## Typefaces

No font files are redistributed. Typefaces are referenced by family name in
`styles/tokens.css` and are requested from the reader's operating system, with a
generic fallback when the named family is unavailable. No rights in any typeface
are claimed.

## Other dependencies

There are none. The project has no build step, no runtime package dependencies
and no third-party services; every other file in the repository is first-party
work covered by [LICENSE.md](LICENSE.md). Development tooling is limited to the
Node.js standard library test runner.

---

*First-party licence terms: see [LICENSE.md](LICENSE.md).*
