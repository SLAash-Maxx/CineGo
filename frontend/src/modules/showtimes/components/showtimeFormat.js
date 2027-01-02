const SL_TIMEZONE = "Asia/Colombo";

function parseSafeDate(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatShowtimeDate(value) {
    const date = parseSafeDate(value);
    if (!date) return "—";
    return new Intl.DateTimeFormat("en-LK", {
        dateStyle: "medium",
        timeZone: SL_TIMEZONE
    }).format(date);
}

export function formatShowtimeTime(value) {
    const date = parseSafeDate(value);
    if (!date) return "—";
    return new Intl.DateTimeFormat("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: SL_TIMEZONE
    }).format(date);
}

export function getSriLankaDateKey(value) {
    const date = parseSafeDate(value);
    if (!date) return "";
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: SL_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(date);
}

export function formatFriendlyDateLabel(dateKey) {
    if (!dateKey) return "All Dates";
    const todayKey = getSriLankaDateKey(new Date());
    const tomorrowKey = getSriLankaDateKey(new Date(Date.now() + 24 * 60 * 60 * 1000));
    if (dateKey === todayKey) return "Today";
    if (dateKey === tomorrowKey) return "Tomorrow";

    const date = parseSafeDate(`${dateKey}T12:00:00+05:30`);
    if (!date) return dateKey;
    return new Intl.DateTimeFormat("en-LK", {
        weekday: "short",
        day: "numeric",
        month: "short",
        timeZone: SL_TIMEZONE
    }).format(date);
}

export function toLocalDateTimeInput(value) {
    const date = parseSafeDate(value);
    if (!date) return "";
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: SL_TIMEZONE,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const part = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
    return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

function isValidDateKey(dateKey) {
    if (typeof dateKey !== "string" || !DATE_KEY_PATTERN.test(dateKey)) return false;
    const [year, month, day] = dateKey.split("-").map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day
    );
}

function parseSriLankaLocalDateTime(value) {
    if (typeof value !== "string" || !LOCAL_DATETIME_PATTERN.test(value)) return null;
    const datePart = value.slice(0, 10);
    if (!isValidDateKey(datePart)) return null;
    const normalized = value.length === 16 ? `${value}:00` : value;
    const date = new Date(`${normalized}+05:30`);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function sriLankaInputToIso(value) {
    if (!value) return "";
    const date = parseSriLankaLocalDateTime(value);
    if (!date) {
        throw new Error("Please enter a valid Sri Lankan date and time.");
    }
    return date.toISOString();
}

export function shiftLocalDateTimeByDays(localDateTimeValue, days = 1) {
    if (!localDateTimeValue) return "";
    const date = parseSriLankaLocalDateTime(localDateTimeValue);
    if (!date) return "";
    const shifted = new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
    return toLocalDateTimeInput(shifted);
}

export function expandDateRange(startDateKey, endDateKey, maxDays = 14) {
    if (!isValidDateKey(startDateKey)) return [];
    const endKey = endDateKey || startDateKey;
    if (!isValidDateKey(endKey)) return [];
    const start = parseSafeDate(`${startDateKey}T00:00:00+05:30`);
    const end = parseSafeDate(`${endKey}T00:00:00+05:30`);
    if (!start || !end || end < start) return [];

    const keys = [];
    for (let cursor = new Date(start); cursor <= end && keys.length < maxDays; cursor.setTime(cursor.getTime() + 24 * 60 * 60 * 1000)) {
        keys.push(getSriLankaDateKey(cursor));
    }
    return keys;
}
