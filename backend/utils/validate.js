
const isText = (value) => typeof value === "string" && value.trim() !== "";


const isPassword = (value) =>
    typeof value === "string" && value.length >= 8 && Buffer.byteLength(value) <= 72;

module.exports = { isText, isPassword };