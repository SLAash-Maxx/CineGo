const ok = (res, data, message = "Success", status = 200) =>
    res.status(status).json({ success: true, message, data });

const fail = (res, status, message, errors = []) =>
    res.status(status).json({ success: false, message, errors });

module.exports = { ok, fail };