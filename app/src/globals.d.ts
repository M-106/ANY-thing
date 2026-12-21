// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Build-time constants (vite.config.ts `define`).

/** Short hash of the dictionary parts in public/dict; empty when the dictionary was not built. */
declare const __DICT_VERSION__: string;
/** Dictionary parts (common words first) and their size in bytes. */
declare const __DICT_PARTS__: Record<string, { file: string; bytes: number }[]>;
/** Address of the free ANY-thing AI server (anything-ai.json); empty when not set up. */
declare const __AI_URL__: string;
/** Version of the picture tool files in ocr/ (empty: not part of this build). */
declare const __OCR_VERSION__: string;
