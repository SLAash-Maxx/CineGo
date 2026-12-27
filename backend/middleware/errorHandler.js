const { fail } = require("../utils/http");


module.exports = (error, req, res, next) => {
    if (error.code === 11000) return fail(res, 409, "Email already registered");
    if (error.name === "ValidationError" || error.name === "CastError") {
        return fail(res, 400, "Invalid input", Object.keys(error.errors || {}));
    }
    if (error.type === "entity.parse.failed") return fail(res, 400, "Invalid JSON");
    console.error(error);
    return fail(res, 500, "Something went wrong");
};