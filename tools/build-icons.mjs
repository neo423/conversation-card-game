/*
 * App icon generator — "對話心" (conversation heart).
 *
 * Produces every icon asset from one geometry definition:
 *
 *   assets/icons/app-icon.svg            vector master / modern favicon
 *   assets/icons/icon-192.png            manifest, purpose "any"
 *   assets/icons/icon-512.png            manifest, purpose "any"
 *   assets/icons/icon-maskable-512.png   manifest, purpose "maskable"
 *   assets/icons/apple-touch-icon.png    iOS home screen
 *   assets/icons/favicon.ico             16 / 32 / 48, one drawing each
 *
 * This is an offline authoring tool. It is not deployed, it is not imported
 * by production, and the artefacts it writes are committed to the repository.
 * It has no dependencies: rasterisation, PNG encoding and ICO packing are all
 * implemented here on top of `node:zlib`.
 *
 * Usage:  node tools/build-icons.mjs
 */

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------------ *
 * 1. Approved specification
 *
 * Colours and mark widths come from the approved App Icon reference. The
 * mark box is 320 x 280 on a 512 canvas, so the heart's height is
 * 280 / 320 = 0.875 of its width at every size.
 * ------------------------------------------------------------------ */

const PLATE_COLOR = "#0A2035";
const GLYPH_COLOR = "#C5A45E";

const MARK_ASPECT = 280 / 320;

/* Tier A full mark, B drops the tail, C is the bare heart silhouette. */
const TIER_FULL = "A";
const TIER_NO_TAIL = "B";
const TIER_SILHOUETTE = "C";

const PNG_OUTPUTS = [
  { file: "icon-512.png", size: 512, markWidth: 320, tier: TIER_FULL },
  { file: "icon-maskable-512.png", size: 512, markWidth: 264, tier: TIER_FULL },
  { file: "icon-192.png", size: 192, markWidth: 120, tier: TIER_FULL },
  { file: "apple-touch-icon.png", size: 180, markWidth: 112, tier: TIER_FULL },
];

const ICO_FRAMES = [
  { size: 48, markWidth: 34, tier: TIER_FULL },
  { size: 32, markWidth: 24, tier: TIER_NO_TAIL },
  { size: 16, markWidth: 13, tier: TIER_SILHOUETTE },
];

/* The vector master carries the icon-512 proportions. */
const MASTER = { size: 512, markWidth: 320, tier: TIER_FULL };

/* ------------------------------------------------------------------ *
 * 2. Geometry
 *
 * The heart is drawn in an arbitrary design space and then fitted to the
 * mark rectangle numerically, so the rendered silhouette always occupies
 * exactly the specified box no matter how the control points are tuned.
 *
 * The bubble is expressed directly in mark-box fractions (0..1 across, 0..1
 * down), so it keeps its proportion at every output size.
 * ------------------------------------------------------------------ */

/* Full, round-lobed heart with a pointed base. y runs downward. */
const HEART_DESIGN = [
  ["M", 0.5, 1.0],
  ["C", 0.4, 0.86, 0.0, 0.62, 0.0, 0.34],
  ["C", 0.0, 0.1, 0.22, -0.02, 0.38, 0.03],
  ["C", 0.45, 0.055, 0.485, 0.1, 0.5, 0.155],
  ["C", 0.515, 0.1, 0.55, 0.055, 0.62, 0.03],
  ["C", 0.78, -0.02, 1.0, 0.1, 1.0, 0.34],
  ["C", 1.0, 0.62, 0.6, 0.86, 0.5, 1.0],
  ["Z"],
];

const BUBBLE = {
  width: 0.575, // of mark width
  height: 0.4, // of mark height
  centerX: 0.5, // of mark width
  centerY: 0.405, // of mark height, body centre
  radius: 0.155, // of bubble width
  tailLeft: 0.25, // tail base start, of bubble width
  tailRight: 0.49, // tail base end, of bubble width
  tailApexX: 0.16, // of bubble width
  tailDrop: 0.4, // below the body, of bubble height
};

/* ------------------------------------------------------------------ *
 * 3. Path primitives
 * ------------------------------------------------------------------ */

function cubicPoint(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;

  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
  ];
}

/* Flattens a segment list into a closed polygon. */
function flatten(segments, steps = 96) {
  const points = [];
  let current = [0, 0];
  let start = [0, 0];

  for (const segment of segments) {
    const [command] = segment;

    if (command === "M") {
      current = [segment[1], segment[2]];
      start = current;
      points.push(current);
    } else if (command === "L") {
      current = [segment[1], segment[2]];
      points.push(current);
    } else if (command === "C") {
      const p1 = [segment[1], segment[2]];
      const p2 = [segment[3], segment[4]];
      const p3 = [segment[5], segment[6]];

      for (let i = 1; i <= steps; i += 1) {
        points.push(cubicPoint(current, p1, p2, p3, i / steps));
      }

      current = p3;
    } else if (command === "Z") {
      current = start;
    }
  }

  return points;
}

function boundsOf(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }

  return { minX, minY, maxX, maxY };
}

/* Maps a segment list so its flattened bounds land exactly on `rect`. */
function fitSegments(segments, rect) {
  const bounds = boundsOf(flatten(segments, 160));
  const scaleX = rect.width / (bounds.maxX - bounds.minX);
  const scaleY = rect.height / (bounds.maxY - bounds.minY);
  const mapX = (x) => rect.x + (x - bounds.minX) * scaleX;
  const mapY = (y) => rect.y + (y - bounds.minY) * scaleY;

  return segments.map((segment) => {
    const [command, ...values] = segment;
    const mapped = [];

    for (let i = 0; i < values.length; i += 2) {
      mapped.push(mapX(values[i]), mapY(values[i + 1]));
    }

    return [command, ...mapped];
  });
}

/* Rounded speech bubble, optionally with its tail, in canvas units. */
function bubbleSegments(rect, withTail) {
  const width = BUBBLE.width * rect.width;
  const height = BUBBLE.height * rect.height;
  const cx = rect.x + BUBBLE.centerX * rect.width;
  const cy = rect.y + BUBBLE.centerY * rect.height;
  const left = cx - width / 2;
  const right = cx + width / 2;
  const top = cy - height / 2;
  const bottom = cy + height / 2;
  const r = Math.min(BUBBLE.radius * width, width / 2, height / 2);
  /* Circular-arc approximation constant for a cubic Bezier. */
  const k = r * 0.5523;

  const segments = [["M", left + r, top]];

  segments.push(["L", right - r, top]);
  segments.push(["C", right - r + k, top, right, top + r - k, right, top + r]);
  segments.push(["L", right, bottom - r]);
  segments.push([
    "C", right, bottom - r + k, right - r + k, bottom, right - r, bottom,
  ]);

  if (withTail) {
    const tailRight = left + BUBBLE.tailRight * width;
    const tailLeft = left + BUBBLE.tailLeft * width;
    const apexX = left + BUBBLE.tailApexX * width;
    const apexY = bottom + BUBBLE.tailDrop * height;

    /*
     * A straight-sided wedge, as in the approved reference. Only the tip is
     * eased, so the tail stays legible instead of tapering into a sliver.
     */
    const soften = width * 0.04;

    segments.push(["L", tailRight, bottom]);
    segments.push(["L", apexX + soften * 1.5, apexY - soften * 0.9]);
    segments.push([
      "C",
      apexX + soften * 0.7, apexY - soften * 0.35,
      apexX + soften * 0.3, apexY - soften * 0.12,
      apexX, apexY,
    ]);
    segments.push(["L", tailLeft, bottom]);
  }

  segments.push(["L", left + r, bottom]);
  segments.push([
    "C", left + r - k, bottom, left, bottom - r + k, left, bottom - r,
  ]);
  segments.push(["L", left, top + r]);
  segments.push(["C", left, top + r - k, left + r - k, top, left + r, top]);
  segments.push(["Z"]);

  return segments;
}

/* The mark rectangle for a given canvas and mark width, optically centred. */
function markRect(size, markWidth) {
  const width = markWidth;
  const height = markWidth * MARK_ASPECT;

  return {
    x: (size - width) / 2,
    y: (size - height) / 2,
    width,
    height,
  };
}

/* Returns the outline polygons for one drawing. */
function buildShapes({ size, markWidth, tier }) {
  const rect = markRect(size, markWidth);
  const heart = fitSegments(HEART_DESIGN, rect);
  const shapes = { heart, bubble: null, rect };

  if (tier !== TIER_SILHOUETTE) {
    shapes.bubble = bubbleSegments(rect, tier === TIER_FULL);
  }

  return shapes;
}

/* ------------------------------------------------------------------ *
 * 4. Rasteriser
 *
 * Scanline coverage with 8x vertical supersampling and analytic horizontal
 * coverage. Gold is painted where a sample is inside the heart and outside
 * the bubble, so the negative space needs no winding-rule bookkeeping.
 * ------------------------------------------------------------------ */

const SUPERSAMPLE = 8;

/* Sorted [x0, x1) spans where the scanline at `y` is inside the polygon. */
function spansAt(polygon, y) {
  const crossings = [];

  for (let i = 0; i < polygon.length; i += 1) {
    const [x0, y0] = polygon[i];
    const [x1, y1] = polygon[(i + 1) % polygon.length];

    if (y0 === y1) {
      continue;
    }

    const lower = Math.min(y0, y1);
    const upper = Math.max(y0, y1);

    if (y < lower || y >= upper) {
      continue;
    }

    crossings.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
  }

  crossings.sort((a, b) => a - b);

  const spans = [];

  for (let i = 0; i + 1 < crossings.length; i += 2) {
    spans.push([crossings[i], crossings[i + 1]]);
  }

  return spans;
}

/* a minus b, both sorted, non-overlapping span lists. */
function subtractSpans(a, b) {
  const result = [];

  for (const [start, end] of a) {
    let cursor = start;

    for (const [holeStart, holeEnd] of b) {
      if (holeEnd <= cursor || holeStart >= end) {
        continue;
      }

      if (holeStart > cursor) {
        result.push([cursor, Math.min(holeStart, end)]);
      }

      cursor = Math.max(cursor, holeEnd);

      if (cursor >= end) {
        break;
      }
    }

    if (cursor < end) {
      result.push([cursor, end]);
    }
  }

  return result;
}

function addSpanCoverage(row, span, width) {
  const [start, end] = span;
  const from = Math.max(0, start);
  const to = Math.min(width, end);

  if (to <= from) {
    return;
  }

  const firstPixel = Math.floor(from);
  const lastPixel = Math.min(width - 1, Math.ceil(to) - 1);

  for (let x = firstPixel; x <= lastPixel; x += 1) {
    const covered = Math.min(to, x + 1) - Math.max(from, x);

    if (covered > 0) {
      row[x] += covered;
    }
  }
}

function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/* Renders one drawing to an opaque RGB pixel buffer. */
function render(spec) {
  const { size } = spec;
  const { heart, bubble } = buildShapes(spec);
  const heartPolygon = flatten(heart);
  const bubblePolygon = bubble ? flatten(bubble) : null;
  const plate = parseHex(PLATE_COLOR);
  const glyph = parseHex(GLYPH_COLOR);
  const pixels = Buffer.alloc(size * size * 3);
  const row = new Float64Array(size);

  for (let y = 0; y < size; y += 1) {
    row.fill(0);

    for (let s = 0; s < SUPERSAMPLE; s += 1) {
      const sampleY = y + (s + 0.5) / SUPERSAMPLE;
      const heartSpans = spansAt(heartPolygon, sampleY);
      const goldSpans = bubblePolygon
        ? subtractSpans(heartSpans, spansAt(bubblePolygon, sampleY))
        : heartSpans;

      for (const span of goldSpans) {
        addSpanCoverage(row, span, size);
      }
    }

    for (let x = 0; x < size; x += 1) {
      const alpha = Math.min(1, row[x] / SUPERSAMPLE);
      const offset = (y * size + x) * 3;

      for (let channel = 0; channel < 3; channel += 1) {
        pixels[offset + channel] = Math.round(
          plate[channel] + (glyph[channel] - plate[channel]) * alpha,
        );
      }
    }
  }

  return pixels;
}

/* ------------------------------------------------------------------ *
 * 5. PNG encoder — colour type 2 (truecolour), so the file cannot carry
 *    an alpha channel and the icon is opaque by construction.
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);

  for (let n = 0; n < 256; n += 1) {
    let c = n;

    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }

    table[n] = c;
  }

  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;

  for (const byte of buffer) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }

  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);

  length.writeUInt32BE(data.length);

  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4);

  crc.writeUInt32BE(crc32(body));

  return Buffer.concat([length, body, crc]);
}

function encodePng(pixels, size) {
  const header = Buffer.alloc(13);

  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: truecolour RGB
  header[10] = 0; // deflate
  header[11] = 0; // adaptive filtering
  header[12] = 0; // no interlace

  const stride = size * 3;
  const raw = Buffer.alloc((stride + 1) * size);

  for (let y = 0; y < size; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ *
 * 6. ICO packer — 32-bit BGRA DIB frames, the most widely supported form.
 * ------------------------------------------------------------------ */

function dibFrame(pixels, size) {
  const header = Buffer.alloc(40);

  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // XOR image plus AND mask
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16); // BI_RGB

  const xor = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    const sourceRow = size - 1 - y; // DIB rows run bottom-up

    for (let x = 0; x < size; x += 1) {
      const from = (sourceRow * size + x) * 3;
      const to = (y * size + x) * 4;

      xor[to] = pixels[from + 2];
      xor[to + 1] = pixels[from + 1];
      xor[to + 2] = pixels[from];
      xor[to + 3] = 255;
    }
  }

  header.writeUInt32LE(xor.length, 20);

  const maskStride = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskStride * size); // all zero: fully opaque

  return Buffer.concat([header, xor, mask]);
}

function encodeIco(frames) {
  const directory = Buffer.alloc(6 + frames.length * 16);

  directory.writeUInt16LE(0, 0);
  directory.writeUInt16LE(1, 2); // type: icon
  directory.writeUInt16LE(frames.length, 4);

  let offset = directory.length;
  const bodies = [];

  frames.forEach((frame, index) => {
    const body = dibFrame(frame.pixels, frame.size);
    const entry = 6 + index * 16;

    directory[entry] = frame.size === 256 ? 0 : frame.size;
    directory[entry + 1] = frame.size === 256 ? 0 : frame.size;
    directory[entry + 2] = 0; // palette size
    directory[entry + 3] = 0;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(body.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);

    offset += body.length;
    bodies.push(body);
  });

  return Buffer.concat([directory, ...bodies]);
}

/* ------------------------------------------------------------------ *
 * 7. SVG master
 * ------------------------------------------------------------------ */

function round(value) {
  return Number(value.toFixed(2));
}

function toPathData(segments) {
  return segments
    .map((segment) => {
      const [command, ...values] = segment;

      return command === "Z"
        ? "Z"
        : `${command}${values.map(round).join(" ")}`;
    })
    .join(" ")
    .replace(/([0-9])([A-Z])/g, "$1 $2");
}

function buildSvg() {
  const { heart, bubble } = buildShapes(MASTER);
  const data = `${toPathData(heart)} ${toPathData(bubble)}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MASTER.size} ${MASTER.size}" width="${MASTER.size}" height="${MASTER.size}" role="img" aria-label="對話心">
  <title>對話心</title>
  <rect width="${MASTER.size}" height="${MASTER.size}" fill="${PLATE_COLOR}"/>
  <path fill="${GLYPH_COLOR}" fill-rule="evenodd" d="${data}"/>
</svg>
`;
}

/* ------------------------------------------------------------------ *
 * 8. Main
 * ------------------------------------------------------------------ */

const here = path.dirname(fileURLToPath(import.meta.url));
const iconsDir = path.join(here, "..", "assets", "icons");

mkdirSync(iconsDir, { recursive: true });

const written = [];

writeFileSync(path.join(iconsDir, "app-icon.svg"), buildSvg());
written.push(["app-icon.svg", "vector master"]);

for (const spec of PNG_OUTPUTS) {
  const png = encodePng(render(spec), spec.size);

  writeFileSync(path.join(iconsDir, spec.file), png);
  written.push([
    spec.file,
    `${spec.size}x${spec.size}, mark ${spec.markWidth}px, tier ${spec.tier}, ${png.length} bytes`,
  ]);
}

const icoFrames = ICO_FRAMES.map((spec) => ({
  size: spec.size,
  pixels: render(spec),
}));
const ico = encodeIco(icoFrames);

writeFileSync(path.join(iconsDir, "favicon.ico"), ico);
written.push([
  "favicon.ico",
  `${ICO_FRAMES.map((f) => `${f.size}(tier ${f.tier})`).join(", ")}, ${ico.length} bytes`,
]);

for (const [file, detail] of written) {
  process.stdout.write(`${file.padEnd(26)} ${detail}\n`);
}
