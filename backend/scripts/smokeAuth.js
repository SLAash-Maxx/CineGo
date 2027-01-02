const BASE = process.env.BASE_URL || "http://localhost:8080";
const account = {
    name: "Smoke Test",
    email: `smoke-${Date.now()}@cinego.test`,
    password: require("crypto").randomBytes(12).toString("hex")
};

const call = async (path, { method = "GET", body, token } = {}) => {
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body)
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
};

const check = (label, actual, expected) => {
    console.log(`${actual === expected ? "PASS" : "FAIL"} ${label}: ${actual}`);
    if (actual !== expected) process.exitCode = 1;
};

(async () => {
    check("health", (await call("/api/health")).status, 200);
    check("register", (await call("/api/auth/register", { method: "POST", body: account })).status, 201);
    check("duplicate", (await call("/api/auth/register", { method: "POST", body: account })).status, 409);
    const login = await call("/api/auth/login", { method: "POST", body: account });
    check("login", login.status, 200);
    const token = login.body.data?.token;
    check("profile", (await call("/api/users/me", { token })).status, 200);
    check("admin blocked", (await call("/api/users", { token })).status, 403);
})();