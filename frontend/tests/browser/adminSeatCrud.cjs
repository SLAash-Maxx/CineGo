const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

const evidence = process.env.CINEGO_DAY14_EVIDENCE || require("node:fs").mkdtempSync(path.join(require("node:os").tmpdir(), "cinego-seat-evidence-"));
const base = "http://localhost:8080";

const seatId = "65f500000000000000000599";

let seats = [];
let hallId = "";

let creates = 0;
let updates = 0;
let deletes = 0;

async function run() {
    const browser = await chromium.launch({
        channel: "chrome",
        headless: false,
        slowMo: 200
    });

    const page = await browser.newPage({
        viewport: {
            width: 1600,
            height: 1000
        },
        serviceWorkers: "block"
    });

    page.setDefaultTimeout(15000);

    function button(name) {
        return page.getByRole("button", {
            name,
            exact: true
        });
    }

    async function screenshot(name) {
        await page.screenshot({
            path: path.join(evidence, name),
            fullPage: true
        });
    }

    async function capacity(expected) {
        await page.waitForFunction(
            (value) => {
                const element = document.querySelector(
                    ".seat-admin-capacity strong"
                );

                return element &&
                    element.textContent.trim() === String(value);
            },
            expected
        );

        console.log("PASS - Capacity:", expected);
    }

    const chair = page.locator(
        "button.seat-layout-chair"
    ).filter({
        hasText: "B5"
    });

    const form = page.locator(".seat-record-form");

    async function openSeat() {
        await chair.click();
        await button("Edit Seat").waitFor();
    }

    async function enterSeat() {
        await button("Add Individual Seat").click();

        await form.locator("input").nth(0).fill("B");
        await form.locator("input").nth(1).fill("5");
    }

    try {
        await page.route("**/api/seats**", async (route) => {
            const request = route.request();
            const method = request.method();
            const url = new URL(request.url());
            const pathname = url.pathname;

            function reply(status, data) {
                return route.fulfill({
                    status,
                    json: data
                });
            }

            if (method === "GET" &&
                pathname.startsWith("/api/seats/hall/")) {

                hallId = pathname.split("/").pop();

                const active = seats.filter(
                    (seat) => seat.status === "active"
                ).length;

                return reply(200, {
                    success: true,
                    data: seats,
                    capacity: active,
                    totalSeats: seats.length,
                    unavailableSeats: seats.length - active
                });
            }

            if (
                method === "POST" &&
                pathname === "/api/seats"
            ) {
                const body = request.postDataJSON();

                creates++;

                if (
                    body.hallId !== hallId ||
                    body.row !== "B" ||
                    Number(body.seatNumber) !== 5
                ) {
                    return reply(400, {
                        success: false,
                        message: "Unexpected seat payload"
                    });
                }

                if (seats.length > 0) {
                    return reply(409, {
                        success: false,
                        message: "Duplicate seat"
                    });
                }

                const seat = {
                    _id: seatId,
                    hallId,
                    row: body.row,
                    seatNumber: Number(body.seatNumber),
                    seatType: body.seatType,
                    status: body.status
                };

                seats.push(seat);

                return reply(201, {
                    success: true,
                    message: "Seat created successfully",
                    data: seat
                });
            }

            if (
                method === "PUT" &&
                pathname === "/api/seats/" + seatId &&
                seats.length === 1
            ) {
                const body = request.postDataJSON();

                updates++;

                seats[0] = {
                    ...seats[0],
                    seatType: body.seatType,
                    status: body.status
                };

                return reply(200, {
                    success: true,
                    message: "Seat updated successfully",
                    data: seats[0]
                });
            }

            if (
                method === "DELETE" &&
                pathname === "/api/seats/" + seatId
            ) {
                deletes++;

                seats = [];

                return reply(200, {
                    success: true,
                    message: "Seat deleted successfully"
                });
            }

            if (
                method === "GET" &&
                pathname === "/api/seats/" + seatId &&
                seats.length === 1
            ) {
                return reply(200, {
                    success: true,
                    data: seats[0]
                });
            }

            return reply(400, {
                success: false,
                message: "Unexpected test request"
            });
        });

        await page.goto(base + "/admin/seats");

        await page.getByText(
            "Seat Layout Editor",
            { exact: true }
        ).waitFor();

        console.log("PASS - Admin page loaded");

        const selectors = page.locator(
            ".seat-admin-selectors select"
        );

        const cinema = selectors.nth(0);
        const hall = selectors.nth(1);

        await cinema.locator(
            'option:not([value=""])'
        ).first().waitFor({
            state: "attached"
        });

        await cinema.selectOption({ index: 1 });

        await hall.locator(
            'option:not([value=""])'
        ).first().waitFor({
            state: "attached"
        });

        await hall.selectOption({ index: 1 });

        await capacity(0);

        console.log("PASS - Cinema and hall selected");

        await screenshot("01-empty-hall.png");

        await enterSeat();

        await form.locator("select").nth(0)
            .selectOption("standard");

        await form.locator("select").nth(1)
            .selectOption("active");

        await screenshot("02-add-seat.png");

        await button("Add Seat").click();

        await chair.waitFor();

        assert.equal(creates, 1);
        assert.equal(seats.length, 1);
        assert.equal(seats[0].seatType, "standard");
        assert.equal(seats[0].status, "active");

        await capacity(1);

        console.log("PASS - Seat B5 created");

        await screenshot("03-created-seat.png");

        await openSeat();

        const details = page.locator(
            ".seat-record-details"
        );

        const text = await details.innerText();

        assert.match(text, /standard/i);
        assert.match(text, /active/i);

        console.log("PASS - View seat details");

        await screenshot("04-seat-details.png");

        await page.keyboard.press("Escape");

        if (await details.isVisible()) {
            const close = page.getByRole("button", {
                name: /close/i
            });

            await close.first().click();
        }

        await details.waitFor({ state: "hidden" });

        await enterSeat();

        await form.getByText(
            /already exists/i
        ).waitFor();

        assert.equal(creates, 1);

        console.log("PASS - Duplicate seat validation");

        await screenshot("05-duplicate-validation.png");

        await form.getByRole("button", {
            name: "Cancel"
        }).click();

        await openSeat();

        await button("Edit Seat").click();

        await form.waitFor();

        assert.equal(
            await form.locator("input").nth(0)
                .evaluate((element) => element.readOnly),
            true
        );

        assert.equal(
            await form.locator("input").nth(1)
                .evaluate((element) => element.readOnly),
            true
        );

        console.log("PASS - Row and number protected");

        await form.locator("select").nth(0)
            .selectOption("premium");

        await form.locator("select").nth(1)
            .selectOption("unavailable");

        await screenshot("06-edit-seat.png");

        await button("Save Changes").click();

        await capacity(0);

        assert.equal(updates, 1);
        assert.equal(seats[0].seatType, "premium");
        assert.equal(seats[0].status, "unavailable");

        console.log("PASS - Edit and deactivate seat");

        await screenshot("07-unavailable-seat.png");

        await openSeat();

        const updatedDetails = await details.innerText();

        assert.match(updatedDetails, /premium/i);
        assert.match(updatedDetails, /unavailable/i);

        console.log("PASS - Updated details displayed");

        await button("Edit Seat").click();

        await form.locator("select").nth(1)
            .selectOption("active");

        await button("Save Changes").click();

        await capacity(1);

        assert.equal(updates, 2);
        assert.equal(seats[0].status, "active");

        console.log("PASS - Seat reactivated");

        await screenshot("08-reactivated-seat.png");

        await openSeat();

        await button("Delete").click();

        await button("Delete Seat").waitFor();

        await screenshot("09-delete-confirmation.png");

        await page.locator(
            ".seat-record-confirmation"
        ).getByRole("button", {
            name: "Cancel"
        }).click();

        await button("Edit Seat").waitFor();

        assert.equal(deletes, 0);
        assert.equal(seats.length, 1);

        console.log("PASS - Delete cancellation");

        await button("Delete").click();

        await button("Delete Seat").click();

        await capacity(0);

        await chair.waitFor({ state: "hidden" });

        assert.equal(deletes, 1);
        assert.equal(seats.length, 0);

        console.log("PASS - Seat deleted");

        await screenshot("10-seat-deleted.png");

        console.log("==================================");
        console.log("Create requests:", creates);
        console.log("Update requests:", updates);
        console.log("Delete requests:", deletes);
        console.log("DAY 14 ADMIN CRUD UI TESTS PASSED");
        console.log("==================================");

        await page.waitForTimeout(2000);

    } catch (error) {
        await screenshot("Day14-error.png")
            .catch(() => {});

        throw error;
    } finally {
        await browser.close();
    }
}

run().catch((error) => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});
