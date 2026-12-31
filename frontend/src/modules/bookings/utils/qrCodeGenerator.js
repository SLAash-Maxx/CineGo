/**
 * Pure-JS, zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, EC Level M, Versions 1-10).
 * Generates real, scannable QR code matrices and SVG data URLs offline.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisField() {
    let value = 1;
    for (let i = 0; i < 255; i += 1) {
        GF_EXP[i] = value;
        GF_LOG[value] = i;
        value <<= 1;
        if (value & 0x100) {
            value ^= 0x11d;
        }
    }
    for (let i = 255; i < 512; i += 1) {
        GF_EXP[i] = GF_EXP[i - 255];
    }
})();

function gfMultiply(a, b) {
    if (a === 0 || b === 0) {
        return 0;
    }
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getGeneratorPolynomial(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i += 1) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j += 1) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMultiply(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function computeReedSolomon(data, ecCount) {
    const generator = getGeneratorPolynomial(ecCount);
    const remainder = new Uint8Array(ecCount);

    for (let i = 0; i < data.length; i += 1) {
        const factor = data[i] ^ remainder[0];
        for (let j = 0; j < ecCount - 1; j += 1) {
            remainder[j] = remainder[j + 1] ^ gfMultiply(generator[j + 1], factor);
        }
        remainder[ecCount - 1] = gfMultiply(generator[ecCount], factor);
    }

    return remainder;
}

/**
 * ISO/IEC 18004 Table 7 & Table 9 specifications for Error Correction Level M (Versions 1-10).
 * blocks: array of [blockCount, dataCodewordsPerBlock]
 */
const VERSION_SPECS_M = [
    { version: 1, capacity: 14, totalData: 16, ecPerBlock: 10, blocks: [[1, 16]], alignment: [] },
    { version: 2, capacity: 26, totalData: 28, ecPerBlock: 16, blocks: [[1, 28]], alignment: [6, 18] },
    { version: 3, capacity: 42, totalData: 44, ecPerBlock: 26, blocks: [[1, 44]], alignment: [6, 22] },
    { version: 4, capacity: 62, totalData: 64, ecPerBlock: 18, blocks: [[2, 32]], alignment: [6, 26] },
    { version: 5, capacity: 84, totalData: 86, ecPerBlock: 24, blocks: [[2, 43]], alignment: [6, 30] },
    { version: 6, capacity: 106, totalData: 108, ecPerBlock: 16, blocks: [[4, 27]], alignment: [6, 34] },
    { version: 7, capacity: 122, totalData: 124, ecPerBlock: 18, blocks: [[4, 31]], alignment: [6, 22, 38] },
    { version: 8, capacity: 152, totalData: 154, ecPerBlock: 22, blocks: [[2, 38], [2, 39]], alignment: [6, 24, 42] },
    { version: 9, capacity: 180, totalData: 182, ecPerBlock: 22, blocks: [[3, 36], [2, 37]], alignment: [6, 26, 46] },
    { version: 10, capacity: 213, totalData: 216, ecPerBlock: 26, blocks: [[4, 43], [1, 44]], alignment: [6, 28, 50] }
];

const MAX_BYTE_CAPACITY = VERSION_SPECS_M[VERSION_SPECS_M.length - 1].capacity;

// EC Level M indicator is 00 (2 bits).
const EC_LEVEL_M_BITS = 0b00;

function selectVersionSpec(byteLength) {
    const spec = VERSION_SPECS_M.find((entry) => byteLength <= entry.capacity);
    if (!spec) {
        throw new Error(
            `QR payload exceeds maximum supported length of ${MAX_BYTE_CAPACITY} bytes.`
        );
    }
    return spec;
}

function appendBits(bits, value, length) {
    for (let i = length - 1; i >= 0; i -= 1) {
        bits.push((value >>> i) & 1);
    }
}

function encodeDataCodewords(bytes, spec) {
    const bits = [];

    // Mode indicator: Byte mode (0100)
    appendBits(bits, 0b0100, 4);

    // Character count indicator: 8 bits for V1-V9, 16 bits for V10+
    const countBits = spec.version >= 10 ? 16 : 8;
    appendBits(bits, bytes.length, countBits);

    // Data bytes
    for (let i = 0; i < bytes.length; i += 1) {
        appendBits(bits, bytes[i], 8);
    }

    const totalDataBits = spec.totalData * 8;

    // Terminator (up to 4 zero bits)
    const terminatorLength = Math.min(4, totalDataBits - bits.length);
    appendBits(bits, 0, terminatorLength);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) {
        bits.push(0);
    }

    const codewords = new Uint8Array(spec.totalData);
    const byteCount = bits.length / 8;
    for (let i = 0; i < byteCount; i += 1) {
        let byte = 0;
        for (let b = 0; b < 8; b += 1) {
            byte = (byte << 1) | bits[i * 8 + b];
        }
        codewords[i] = byte;
    }

    // Pad codewords alternating 0xEC and 0x11
    const padBytes = [0xec, 0x11];
    let padIndex = 0;
    for (let i = byteCount; i < spec.totalData; i += 1) {
        codewords[i] = padBytes[padIndex];
        padIndex ^= 1;
    }

    return codewords;
}

function buildInterleavedBitStream(dataCodewords, spec) {
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    let maxDataLen = 0;

    for (const [blockCount, dataLen] of spec.blocks) {
        if (dataLen > maxDataLen) {
            maxDataLen = dataLen;
        }
        for (let i = 0; i < blockCount; i += 1) {
            const block = dataCodewords.slice(offset, offset + dataLen);
            offset += dataLen;
            dataBlocks.push(block);
            ecBlocks.push(computeReedSolomon(block, spec.ecPerBlock));
        }
    }

    const interleaved = [];

    for (let col = 0; col < maxDataLen; col += 1) {
        for (let b = 0; b < dataBlocks.length; b += 1) {
            if (col < dataBlocks[b].length) {
                interleaved.push(dataBlocks[b][col]);
            }
        }
    }

    for (let col = 0; col < spec.ecPerBlock; col += 1) {
        for (let b = 0; b < ecBlocks.length; b += 1) {
            interleaved.push(ecBlocks[b][col]);
        }
    }

    const bitStream = [];
    for (let i = 0; i < interleaved.length; i += 1) {
        appendBits(bitStream, interleaved[i], 8);
    }

    return bitStream;
}

function createEmptyGrid(size, fillValue = false) {
    return Array.from({ length: size }, () => new Array(size).fill(fillValue));
}

function setFunctionModule(modules, isFunction, row, col, dark) {
    modules[row][col] = dark;
    isFunction[row][col] = true;
}

function drawFinderPattern(modules, isFunction, startRow, startCol) {
    const size = modules.length;
    for (let dr = -1; dr <= 7; dr += 1) {
        for (let dc = -1; dc <= 7; dc += 1) {
            const r = startRow + dr;
            const c = startCol + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) {
                continue;
            }
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            const dark = inOuter && (onBorder || inCenter);
            setFunctionModule(modules, isFunction, r, c, dark);
        }
    }
}

function drawAlignmentPattern(modules, isFunction, centerRow, centerCol) {
    for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            const dark = dist !== 1;
            setFunctionModule(modules, isFunction, centerRow + dr, centerCol + dc, dark);
        }
    }
}

function computeVersionInfoBits(version) {
    let rem = version;
    for (let i = 0; i < 12; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    return (version << 12) | rem;
}

function drawVersionInfo(modules, isFunction, version) {
    if (version < 7) {
        return;
    }
    const size = modules.length;
    const bits = computeVersionInfoBits(version);
    for (let i = 0; i < 18; i += 1) {
        const dark = ((bits >>> i) & 1) === 1;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunctionModule(modules, isFunction, a, b, dark);
        setFunctionModule(modules, isFunction, b, a, dark);
    }
}

function computeFormatBits(maskPattern) {
    const data = (EC_LEVEL_M_BITS << 3) | maskPattern;
    let rem = data;
    for (let i = 0; i < 10; i += 1) {
        rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
}

function drawFormatBits(modules, isFunction, maskPattern) {
    const size = modules.length;
    const bits = computeFormatBits(maskPattern);

    // Bit 14 (MSB) to bit 0 (LSB)
    const getBit = (index) => ((bits >>> (14 - index)) & 1) === 1;

    // Copy 1: around top-left finder
    for (let i = 0; i <= 5; i += 1) {
        setFunctionModule(modules, isFunction, 8, i, getBit(i));
    }
    setFunctionModule(modules, isFunction, 8, 7, getBit(6));
    setFunctionModule(modules, isFunction, 8, 8, getBit(7));
    setFunctionModule(modules, isFunction, 7, 8, getBit(8));
    for (let i = 9; i < 15; i += 1) {
        setFunctionModule(modules, isFunction, 14 - i, 8, getBit(i));
    }

    // Copy 2: bottom-left and top-right
    for (let i = 0; i < 7; i += 1) {
        setFunctionModule(modules, isFunction, size - 1 - i, 8, getBit(i));
    }
    for (let i = 7; i < 15; i += 1) {
        setFunctionModule(modules, isFunction, 8, size - 15 + i, getBit(i));
    }

    // Dark module (always dark)
    setFunctionModule(modules, isFunction, size - 8, 8, true);
}

function drawFunctionPatterns(modules, isFunction, spec) {
    const size = modules.length;

    // Timing patterns
    for (let i = 0; i < size; i += 1) {
        const dark = i % 2 === 0;
        setFunctionModule(modules, isFunction, 6, i, dark);
        setFunctionModule(modules, isFunction, i, 6, dark);
    }

    // Three 7x7 finder patterns with 1-module separators
    drawFinderPattern(modules, isFunction, 0, 0);
    drawFinderPattern(modules, isFunction, 0, size - 7);
    drawFinderPattern(modules, isFunction, size - 7, 0);

    // Alignment patterns
    const coords = spec.alignment;
    const lastIdx = coords.length - 1;
    for (let i = 0; i < coords.length; i += 1) {
        for (let j = 0; j < coords.length; j += 1) {
            const overlapsFinder =
                (i === 0 && j === 0) ||
                (i === 0 && j === lastIdx) ||
                (i === lastIdx && j === 0);
            if (!overlapsFinder) {
                drawAlignmentPattern(modules, isFunction, coords[i], coords[j]);
            }
        }
    }

    // Reserve format information areas (placeholder mask 0)
    drawFormatBits(modules, isFunction, 0);

    // Version information for V7+
    drawVersionInfo(modules, isFunction, spec.version);
}

function placeDataBits(modules, isFunction, bitStream) {
    const size = modules.length;
    let bitIndex = 0;
    let upward = true;

    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
        if (rightCol === 6) {
            rightCol = 5;
        }
        for (let step = 0; step < size; step += 1) {
            const row = upward ? size - 1 - step : step;
            for (let offset = 0; offset < 2; offset += 1) {
                const col = rightCol - offset;
                if (!isFunction[row][col]) {
                    const dark = bitIndex < bitStream.length ? bitStream[bitIndex] === 1 : false;
                    modules[row][col] = dark;
                    bitIndex += 1;
                }
            }
        }
        upward = !upward;
    }
}

function shouldMask(maskPattern, row, col) {
    switch (maskPattern) {
        case 0:
            return (row + col) % 2 === 0;
        case 1:
            return row % 2 === 0;
        case 2:
            return col % 3 === 0;
        case 3:
            return (row + col) % 3 === 0;
        case 4:
            return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
        case 5:
            return ((row * col) % 2) + ((row * col) % 3) === 0;
        case 6:
            return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
        case 7:
            return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
        default:
            return false;
    }
}

function applyMask(baseModules, isFunction, maskPattern) {
    const size = baseModules.length;
    const masked = createEmptyGrid(size, false);
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            const invert = !isFunction[r][c] && shouldMask(maskPattern, r, c);
            masked[r][c] = invert ? !baseModules[r][c] : baseModules[r][c];
        }
    }
    drawFormatBits(masked, isFunction, maskPattern);
    return masked;
}

function computePenaltyScore(modules) {
    const size = modules.length;
    let penalty = 0;

    // Rule 1: 5+ consecutive same-color modules in rows and columns
    for (let r = 0; r < size; r += 1) {
        let runColor = modules[r][0];
        let runLength = 1;
        for (let c = 1; c < size; c += 1) {
            if (modules[r][c] === runColor) {
                runLength += 1;
            } else {
                if (runLength >= 5) {
                    penalty += 3 + (runLength - 5);
                }
                runColor = modules[r][c];
                runLength = 1;
            }
        }
        if (runLength >= 5) {
            penalty += 3 + (runLength - 5);
        }
    }

    for (let c = 0; c < size; c += 1) {
        let runColor = modules[0][c];
        let runLength = 1;
        for (let r = 1; r < size; r += 1) {
            if (modules[r][c] === runColor) {
                runLength += 1;
            } else {
                if (runLength >= 5) {
                    penalty += 3 + (runLength - 5);
                }
                runColor = modules[r][c];
                runLength = 1;
            }
        }
        if (runLength >= 5) {
            penalty += 3 + (runLength - 5);
        }
    }

    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r += 1) {
        for (let c = 0; c < size - 1; c += 1) {
            const color = modules[r][c];
            if (
                color === modules[r][c + 1] &&
                color === modules[r + 1][c] &&
                color === modules[r + 1][c + 1]
            ) {
                penalty += 3;
            }
        }
    }

    // Rule 3: Finder-like 1:1:3:1:1 patterns with 4 light modules on either side
    const patternA = [true, false, true, true, true, false, true, false, false, false, false];
    const patternB = [false, false, false, false, true, false, true, true, true, false, true];

    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c <= size - 11; c += 1) {
            let matchA = true;
            let matchB = true;
            for (let k = 0; k < 11; k += 1) {
                if (modules[r][c + k] !== patternA[k]) matchA = false;
                if (modules[r][c + k] !== patternB[k]) matchB = false;
            }
            if (matchA || matchB) {
                penalty += 40;
            }
        }
    }

    for (let c = 0; c < size; c += 1) {
        for (let r = 0; r <= size - 11; r += 1) {
            let matchA = true;
            let matchB = true;
            for (let k = 0; k < 11; k += 1) {
                if (modules[r + k][c] !== patternA[k]) matchA = false;
                if (modules[r + k][c] !== patternB[k]) matchB = false;
            }
            if (matchA || matchB) {
                penalty += 40;
            }
        }
    }

    // Rule 4: Dark/light balance
    let darkCount = 0;
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            if (modules[r][c]) {
                darkCount += 1;
            }
        }
    }
    const total = size * size;
    const percent = (darkCount * 100) / total;
    const k = Math.floor(Math.abs(percent - 50) / 5);
    penalty += k * 10;

    return penalty;
}

/**
 * Generates a square boolean matrix (true = dark module, false = light module)
 * representing a spec-compliant ISO/IEC 18004 QR Code (Byte mode, EC Level M).
 *
 * @param {string} text - Non-empty UTF-8 string to encode.
 * @returns {boolean[][]} Square QR matrix of size (4 * version + 17).
 */
export function generateQrMatrix(text) {
    if (typeof text !== "string" || text.length === 0) {
        throw new Error("QR code input must be a non-empty string.");
    }

    const bytes = new TextEncoder().encode(text);
    const spec = selectVersionSpec(bytes.length);
    const size = spec.version * 4 + 17;

    const dataCodewords = encodeDataCodewords(bytes, spec);
    const bitStream = buildInterleavedBitStream(dataCodewords, spec);

    const baseModules = createEmptyGrid(size, false);
    const isFunction = createEmptyGrid(size, false);

    drawFunctionPatterns(baseModules, isFunction, spec);
    placeDataBits(baseModules, isFunction, bitStream);

    let bestMatrix = null;
    let bestPenalty = Infinity;

    for (let mask = 0; mask < 8; mask += 1) {
        const candidate = applyMask(baseModules, isFunction, mask);
        const penalty = computePenaltyScore(candidate);
        if (penalty < bestPenalty) {
            bestPenalty = penalty;
            bestMatrix = candidate;
        }
    }

    return bestMatrix;
}

/**
 * Generates a crisp SVG string for the given text, including a quiet zone.
 *
 * @param {string} text - Non-empty string to encode.
 * @param {object} [options]
 * @param {number} [options.quietZone=4] - Quiet zone width in modules.
 * @param {string} [options.darkColor="#000000"] - Foreground module fill.
 * @param {string} [options.lightColor="#FFFFFF"] - Background fill.
 * @returns {string} Standalone SVG markup.
 */
export function generateQrSvg(text, options = {}) {
    const {
        quietZone = 4,
        darkColor = "#000000",
        lightColor = "#FFFFFF"
    } = options;

    if (!Number.isInteger(quietZone) || quietZone < 0) {
        throw new Error("quietZone must be a non-negative integer.");
    }

    const matrix = generateQrMatrix(text);
    const moduleCount = matrix.length;
    const totalSize = moduleCount + quietZone * 2;

    const pathSegments = [];
    for (let r = 0; r < moduleCount; r += 1) {
        for (let c = 0; c < moduleCount; c += 1) {
            if (matrix[r][c]) {
                const x = c + quietZone;
                const y = r + quietZone;
                pathSegments.push(`M${x},${y}h1v1h-1z`);
            }
        }
    }

    return (
        `<svg xmlns="http://www.w3.org/2000/svg" ` +
        `viewBox="0 0 ${totalSize} ${totalSize}" ` +
        `width="${totalSize}" height="${totalSize}" ` +
        `shape-rendering="crispEdges" role="img">` +
        `<rect width="100%" height="100%" fill="${lightColor}"/>` +
        `<path d="${pathSegments.join("")}" fill="${darkColor}"/>` +
        `</svg>`
    );
}

/**
 * Generates a data URL (`data:image/svg+xml;charset=utf-8,...`) for the QR code SVG.
 *
 * @param {string} text - Non-empty string to encode.
 * @param {object} [options] - Optional SVG rendering options.
 * @returns {string} SVG data URL suitable for `<img src={...} />`.
 */
export function generateQrSvgDataUrl(text, options = {}) {
    const svg = generateQrSvg(text, options);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
