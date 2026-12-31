import { test } from "node:test";
import assert from "node:assert/strict";

import {
    generateQrMatrix,
    generateQrSvg,
    generateQrSvgDataUrl
} from "../src/modules/bookings/utils/qrCodeGenerator.js";

const EXPECTED_FINDER = [
    [true, true, true, true, true, true, true],
    [true, false, false, false, false, false, true],
    [true, false, true, true, true, false, true],
    [true, false, true, true, true, false, true],
    [true, false, true, true, true, false, true],
    [true, false, false, false, false, false, true],
    [true, true, true, true, true, true, true]
];

function assertFinderAt(matrix, startRow, startCol) {
    for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
            assert.equal(
                matrix[startRow + r][startCol + c],
                EXPECTED_FINDER[r][c],
                `Finder mismatch at (${startRow + r}, ${startCol + c})`
            );
        }
    }
}

test("generates a 21x21 Version 1 QR matrix for short input", () => {
    const matrix = generateQrMatrix("CG-DEMO-1001");

    assert.equal(matrix.length, 21);
    for (const row of matrix) {
        assert.equal(row.length, 21);
        for (const cell of row) {
            assert.equal(typeof cell, "boolean");
        }
    }
});

test("places valid 7x7 finder patterns, separators, timing patterns, and dark module", () => {
    const token = "CINEGO.CG-20260410-A1B2C3.0123456789abcdef01234567";
    const matrix = generateQrMatrix(token);
    const size = matrix.length;

    assert.ok(size >= 29 && (size - 17) % 4 === 0, "Expected valid ISO QR size");

    // Three 7x7 finder patterns
    assertFinderAt(matrix, 0, 0);
    assertFinderAt(matrix, 0, size - 7);
    assertFinderAt(matrix, size - 7, 0);

    // 1-module white separators around top-left finder
    for (let i = 0; i < 8; i += 1) {
        assert.equal(matrix[7][i], false);
        assert.equal(matrix[i][7], false);
    }

    // Timing patterns between finders on row 6 and col 6
    for (let i = 8; i < size - 8; i += 1) {
        assert.equal(matrix[6][i], i % 2 === 0);
        assert.equal(matrix[i][6], i % 2 === 0);
    }

    // Fixed dark module at (size - 8, 8)
    assert.equal(matrix[size - 8][8], true);
});

test("scales QR version cleanly up to Version 10 (57x57) for long payloads", () => {
    const longPayload = "A".repeat(200);
    const matrix = generateQrMatrix(longPayload);

    assert.equal(matrix.length, 57);
    assertFinderAt(matrix, 0, 0);
    assertFinderAt(matrix, 0, 50);
    assertFinderAt(matrix, 50, 0);
});

test("is deterministic for identical input and distinct for different inputs", () => {
    const tokenA = "CINEGO.CG-DEMO-1001.abcdef0123456789abcdef01";
    const tokenB = "CINEGO.CG-DEMO-1002.abcdef0123456789abcdef01";

    const first = generateQrMatrix(tokenA);
    const second = generateQrMatrix(tokenA);
    const different = generateQrMatrix(tokenB);

    assert.deepEqual(first, second);
    assert.notDeepEqual(first, different);
});

test("throws on invalid or oversized inputs", () => {
    assert.throws(() => generateQrMatrix(""), /non-empty string/i);
    assert.throws(() => generateQrMatrix(null), /non-empty string/i);
    assert.throws(() => generateQrMatrix(undefined), /non-empty string/i);
    assert.throws(() => generateQrMatrix(12345), /non-empty string/i);
    assert.throws(() => generateQrMatrix("X".repeat(250)), /exceeds maximum/i);
});

test("generates valid SVG markup and data URL with quiet zone", () => {
    const token = "CINEGO.CG-DEMO-1001.0123456789abcdef01234567";
    const matrix = generateQrMatrix(token);
    const expectedTotal = matrix.length + 8; // default quietZone = 4 on each side

    const svg = generateQrSvg(token);
    assert.ok(svg.startsWith("<svg "));
    assert.ok(svg.includes(`viewBox="0 0 ${expectedTotal} ${expectedTotal}"`));
    assert.ok(svg.includes('fill="#FFFFFF"'));
    assert.ok(svg.includes('fill="#000000"'));
    assert.ok(svg.includes("<path d="));

    const dataUrl = generateQrSvgDataUrl(token);
    assert.ok(dataUrl.startsWith("data:image/svg+xml;charset=utf-8,"));

    const decoded = decodeURIComponent(
        dataUrl.slice("data:image/svg+xml;charset=utf-8,".length)
    );
    assert.equal(decoded, svg);
});

test("rejects negative or non-integer quietZone option", () => {
    assert.throws(
        () => generateQrSvg("CG-DEMO-1001", { quietZone: -1 }),
        /quietZone/i
    );
    assert.throws(
        () => generateQrSvg("CG-DEMO-1001", { quietZone: 1.5 }),
        /quietZone/i
    );
});
