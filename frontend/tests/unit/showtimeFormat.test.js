import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    expandDateRange,
    formatFriendlyDateLabel,
    formatShowtimeDate,
    formatShowtimeTime,
    getSriLankaDateKey,
    shiftLocalDateTimeByDays,
    sriLankaInputToIso,
    toLocalDateTimeInput
} from "../../src/modules/showtimes/components/showtimeFormat.js";

describe("Showtime Date & Time Formatting Utilities", () => {
    it("formats valid dates and returns em-dash fallback for invalid values", () => {
        assert.notEqual(formatShowtimeDate("2030-01-15T05:00:00.000Z"), "—");
        assert.notEqual(formatShowtimeTime("2030-01-15T05:00:00.000Z"), "—");
        assert.equal(formatShowtimeDate("not-a-date"), "—");
        assert.equal(formatShowtimeTime(null), "—");
    });

    it("converts UTC timestamps to Sri Lanka date keys and datetime-local inputs", () => {
        // 2030-01-15T19:00:00Z is 2030-01-16 00:30 in Asia/Colombo (+05:30)
        assert.equal(getSriLankaDateKey("2030-01-15T19:00:00.000Z"), "2030-01-16");
        assert.equal(toLocalDateTimeInput("2030-01-15T19:00:00.000Z"), "2030-01-16T00:30");
        assert.equal(getSriLankaDateKey(""), "");
        assert.equal(toLocalDateTimeInput("invalid"), "");
    });

    it("converts Sri Lanka datetime-local inputs (with or without seconds) to UTC ISO strings", () => {
        assert.equal(sriLankaInputToIso("2030-01-16T00:30"), "2030-01-15T19:00:00.000Z");
        assert.equal(sriLankaInputToIso("2030-01-16T00:30:00"), "2030-01-15T19:00:00.000Z");
        assert.equal(sriLankaInputToIso(""), "");
        assert.throws(() => sriLankaInputToIso("2030-02-30T10:00"), /valid Sri Lankan date/);
        assert.throws(() => sriLankaInputToIso("invalid"), /valid Sri Lankan date/);
    });

    it("shifts Sri Lanka local datetimes by days across month boundaries", () => {
        assert.equal(shiftLocalDateTimeByDays("2030-01-31T18:30", 1), "2030-02-01T18:30");
        assert.equal(shiftLocalDateTimeByDays("2030-01-31T18:30:00", 2), "2030-02-02T18:30");
        assert.equal(shiftLocalDateTimeByDays("bad-input", 1), "");
    });

    it("expands valid date ranges, respects maxDays cap, and rejects impossible dates", () => {
        assert.deepEqual(
            expandDateRange("2030-03-01", "2030-03-03"),
            ["2030-03-01", "2030-03-02", "2030-03-03"]
        );
        assert.deepEqual(expandDateRange("2030-03-01", ""), ["2030-03-01"]);
        assert.deepEqual(expandDateRange("2030-03-05", "2030-03-01"), []);
        assert.deepEqual(expandDateRange("2030-02-30", "2030-03-02"), []);
        assert.equal(expandDateRange("2030-03-01", "2030-03-30", 5).length, 5);
    });

    it("returns friendly labels for empty, today, and future date keys", () => {
        assert.equal(formatFriendlyDateLabel(""), "All Dates");
        const todayKey = getSriLankaDateKey(new Date());
        assert.equal(formatFriendlyDateLabel(todayKey), "Today");
    });
});
