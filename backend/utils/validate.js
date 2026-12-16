
const isText = (value) => typeof value === "string" && value.trim() !== "";


const isPassword = (value) =>
    typeof value === "string" && value.length >= 8 && Buffer.byteLength(value) <= 72;

const pick = (source = {}, keys) =>
    Object.fromEntries(keys.filter((k) => source[k] !== undefined).map((k) => [k, source[k]]));

module.exports = { isText, isPassword, pick };
