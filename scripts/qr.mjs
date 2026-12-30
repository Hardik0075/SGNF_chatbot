// Minimal QR code encoder (no dependencies): byte mode, error correction level M,
// versions 1–10, best of the 8 masks by the standard penalty rules. Returns an SVG string.

const EC_M = [ // [ecCodewordsPerBlock, group1Blocks, group1DataCw, group2Blocks, group2DataCw] for versions 1..10
    null,
    [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
    [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]
];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// GF(256) arithmetic for Reed–Solomon
const EXP = new Array(512), LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rsRemainder(data, ecLen) {
    let gen = [1];
    for (let i = 0; i < ecLen; i++) {
        const next = new Array(gen.length + 1).fill(0);
        gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
        gen = next;
    }
    const rem = new Array(ecLen).fill(0);
    for (const d of data) {
        const factor = d ^ rem.shift();
        rem.push(0);
        for (let j = 0; j < ecLen; j++) rem[j] ^= mul(gen[j + 1], factor);
    }
    return rem;
}

function encodeData(bytes, version) {
    const [ec, b1, d1, b2, d2] = EC_M[version];
    const capacity = b1 * d1 + b2 * d2;
    const bits = [];
    const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(0b0100, 4);
    put(bytes.length, version < 10 ? 8 : 16);
    bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, capacity * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);
    // Split into blocks, add EC, interleave
    const blocks = []; let k = 0;
    for (let i = 0; i < b1; i++) { blocks.push(data.slice(k, k + d1)); k += d1; }
    for (let i = 0; i < b2; i++) { blocks.push(data.slice(k, k + d2)); k += d2; }
    const ecBlocks = blocks.map(b => rsRemainder(b, ec));
    const out = [];
    for (let i = 0; i < Math.max(d1, d2); i++) blocks.forEach(b => { if (i < b.length) out.push(b[i]); });
    for (let i = 0; i < ec; i++) ecBlocks.forEach(b => out.push(b[i]));
    return out;
}

function buildMatrix(version, codewords, mask) {
    const n = version * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(null));
    const fn = Array.from({ length: n }, () => new Array(n).fill(false));
    const set = (r, c, v) => { m[r][c] = v; fn[r][c] = true; };
    const finder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
            const rr = r0 + r, cc = c0 + c;
            if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
            const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
            set(rr, cc, on);
        }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
    for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const al = ALIGN[version];
    const last = al.length - 1;
    al.forEach((r, i) => al.forEach((c, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; // finder corners
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }));
    set(n - 8, 8, true); // dark module
    // Reserve format areas
    for (let i = 0; i < 9; i++) { if (!fn[8][i]) set(8, i, false); if (!fn[i][8]) set(i, 8, false); }
    for (let i = 0; i < 8; i++) { set(8, n - 1 - i, false); set(n - 1 - i, 8, false); }
    // Version info (v7+)
    if (version >= 7) {
        let rem = version; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
        const bits = (version << 12) | rem;
        for (let i = 0; i < 18; i++) {
            const bit = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), b = Math.floor(i / 3);
            set(a, b, bit); set(b, a, bit);
        }
    }
    // Data placement
    const maskFn = [
        (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
        (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
        (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0
    ][mask];
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let right = n - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < n; vert++) {
            for (let j = 0; j < 2; j++) {
                const c = right - j;
                const upward = ((right + 1) & 2) === 0;
                const r = upward ? n - 1 - vert : vert;
                if (fn[r][c]) continue;
                let bit = false;
                if (bitIdx < totalBits) bit = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) === 1;
                bitIdx++;
                m[r][c] = maskFn(r, c) ? !bit : bit;
            }
        }
    }
    // Format info: EC level M = 00
    let data = (0b00 << 3) | mask, rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fmt = ((data << 10) | rem) ^ 0x5412;
    const fb = (i) => ((fmt >>> i) & 1) === 1;
    // m[row][col]; placement follows the spec (first copy around the top-left finder, second split top-right / bottom-left)
    for (let i = 0; i <= 5; i++) m[i][8] = fb(i);
    m[7][8] = fb(6); m[8][8] = fb(7); m[8][7] = fb(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = fb(i);
    for (let i = 0; i < 8; i++) m[8][n - 1 - i] = fb(i);
    for (let i = 8; i < 15; i++) m[n - 15 + i][8] = fb(i);
    m[n - 8][8] = true;
    return m;
}

function penalty(m) {
    const n = m.length; let p = 0;
    const line = (get) => {
        for (let i = 0; i < n; i++) {
            let run = 1;
            for (let j = 1; j < n; j++) {
                if (get(i, j) === get(i, j - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1;
            }
            for (let j = 0; j + 10 < n; j++) {
                const s = Array.from({ length: 11 }, (_, k) => (get(i, j + k) ? 1 : 0)).join('');
                if (s === '10111010000' || s === '00001011101') p += 40;
            }
        }
    };
    line((i, j) => m[i][j]); line((i, j) => m[j][i]);
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
        const v = m[r][c]; if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3;
    }
    const dark = m.flat().filter(Boolean).length;
    p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    return p;
}

export function qrMatrix(text) {
    const bytes = [...Buffer.from(String(text), 'utf8')];
    let version = 1;
    for (; version <= 10; version++) {
        const [, b1, d1, b2, d2] = EC_M[version];
        const capBits = (b1 * d1 + b2 * d2) * 8;
        if (4 + (version < 10 ? 8 : 16) + bytes.length * 8 <= capBits) break;
    }
    if (version > 10) throw new Error('QR text too long: ' + text.length);
    const cw = encodeData(bytes, version);
    let best = null, bestP = Infinity;
    for (let mask = 0; mask < 8; mask++) {
        const mtx = buildMatrix(version, cw, mask);
        const p = penalty(mtx);
        if (p < bestP) { bestP = p; best = mtx; }
    }
    return best;
}

export function qrSVG(text, { color = '#16301f', background = '#ffffff', quiet = 4, title = '' } = {}) {
    const m = qrMatrix(text);
    const n = m.length, size = n + quiet * 2;
    let d = '';
    m.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + quiet} ${r + quiet}h1v1h-1z`; }));
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img"${title ? ` aria-label="${esc(title)}"` : ''}>${title ? `<title>${esc(title)}</title>` : ''}<rect width="${size}" height="${size}" fill="${background}"/><path fill="${color}" d="${d}"/></svg>\n`;
}
