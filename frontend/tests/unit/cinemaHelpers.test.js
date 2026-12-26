import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    buildShowtimesUrl,
    filterCustomerCinemas,
    validateCinemaForm,
    validateHallForm
} from "../../src/modules/cinemas/utils/cinemaHelpers.js";

describe("Cinema & Hall Frontend Helpers", () => {
    describe("validateCinemaForm", () => {
        it("accepts a valid cinema branch form", () => {
            const errors = validateCinemaForm({
                name: "CineGo Colombo Central",
                location: "Colombo",
                address: "120 Lotus Tower Avenue, Colombo 02",
                contactNumber: "+94 11 555 0101",
                status: "active"
            });

            assert.deepEqual(errors, {});
        });

        it("rejects short fields, invalid phone numbers, and invalid status", () => {
            const errors = validateCinemaForm({
                name: "A",
                location: "X",
                address: "123",
                contactNumber: "bad-phone",
                status: "closed"
            });

            assert.ok(errors.name);
            assert.ok(errors.location);
            assert.ok(errors.address);
            assert.ok(errors.contactNumber);
            assert.ok(errors.status);
        });
    });

    describe("validateHallForm", () => {
        it("accepts a valid hall form", () => {
            const errors = validateHallForm({
                cinemaId: "65f100000000000000000101",
                name: "Hall 1",
                screenType: "IMAX",
                status: "active"
            });

            assert.deepEqual(errors, {});
        });

        it("rejects missing cinemaId, empty hall name, short screenType, and invalid status", () => {
            const errors = validateHallForm({
                cinemaId: "",
                name: "   ",
                screenType: "X",
                status: "maintenance"
            });

            assert.ok(errors.cinemaId);
            assert.ok(errors.name);
            assert.ok(errors.screenType);
            assert.ok(errors.status);
        });
    });

    describe("buildShowtimesUrl", () => {
        it("returns /showtimes when no filters are supplied", () => {
            assert.equal(buildShowtimesUrl(), "/showtimes");
        });

        it("builds cinemaId-only and cinemaId+hallId showtimes links", () => {
            assert.equal(
                buildShowtimesUrl({ cinemaId: "65f100000000000000000101" }),
                "/showtimes?cinemaId=65f100000000000000000101"
            );
            assert.equal(
                buildShowtimesUrl({
                    cinemaId: "65f100000000000000000101",
                    hallId: "65f200000000000000000201"
                }),
                "/showtimes?cinemaId=65f100000000000000000101&hallId=65f200000000000000000201"
            );
        });
    });

    describe("filterCustomerCinemas", () => {
        const sample = [
            {
                _id: "1",
                name: "CineGo Colombo Central",
                location: "Colombo",
                address: "120 Lotus Tower Avenue, Colombo 02"
            },
            {
                _id: "2",
                name: "CineGo Kandy Hills",
                location: "Kandy",
                address: "42 Peradeniya Lake Road, Kandy"
            }
        ];

        it("filters by search term across name, location, and address", () => {
            const byAddress = filterCustomerCinemas(sample, { search: "Peradeniya" });
            assert.equal(byAddress.length, 1);
            assert.equal(byAddress[0]._id, "2");
        });

        it("filters by selected location case-insensitively", () => {
            const colombo = filterCustomerCinemas(sample, { location: "colombo" });
            assert.equal(colombo.length, 1);
            assert.equal(colombo[0]._id, "1");
        });
    });
});
