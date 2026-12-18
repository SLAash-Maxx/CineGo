export function formatShowtimeDate(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-LK", {
        dateStyle: "medium",
        timeZone: "Asia/Colombo"
    }).format(new Date(value));
}

export function formatShowtimeTime(value) {
    if (!value) return "—";
    return new Intl.DateTimeFormat("en-LK", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Colombo"
    }).format(new Date(value));
}

export function toLocalDateTimeInput(value) {
    if (!value) return "";
    const date = new Date(value);
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Colombo",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const part = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
    return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}`;
}

export function sriLankaInputToIso(value) {
    return new Date(`${value}:00+05:30`).toISOString();
}
