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

        it("accepts exact min and max length boundaries and rejects over-max values", () => {
            assert.deepEqual(
                validateCinemaForm({
                    name: "CG",
                    location: "SL",
                    address: "12345",
                    contactNumber: "1234567",
                    status: "active"
                }),
                {}
            );

            assert.deepEqual(
                validateCinemaForm({
                    name: "C".repeat(120),
                    location: "L".repeat(100),
                    address: "A".repeat(250),
                    contactNumber: "123456789012345",
                    status: "inactive"
                }),
                {}
            );

            const overMax = validateCinemaForm({
                name: "C".repeat(121),
                location: "L".repeat(101),
                address: "A".repeat(251),
                contactNumber: "1234567890123456",
                status: "active"
            });

            assert.ok(overMax.name);
            assert.ok(overMax.location);
            assert.ok(overMax.address);
            assert.ok(overMax.contactNumber);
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

        it("accepts exact min and max boundaries for hall name and screenType and rejects over-max", () => {
            assert.deepEqual(
                validateHallForm({
                    cinemaId: "65f100000000000000000101",
                    name: "A",
                    screenType: "2D",
                    status: "active"
                }),
                {}
            );

            assert.deepEqual(
                validateHallForm({
                    cinemaId: "65f100000000000000000101",
                    name: "H".repeat(80),
                    screenType: "S".repeat(50),
                    status: "inactive"
                }),
                {}
            );

            const overMax = validateHallForm({
                cinemaId: "65f100000000000000000101",
                name: "H".repeat(81),
                screenType: "S".repeat(51),
                status: "active"
            });

            assert.ok(overMax.name);
            assert.ok(overMax.screenType);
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

        it("trims whitespace and ignores blank IDs", () => {
            assert.equal(
                buildShowtimesUrl({ cinemaId: "  c123  ", hallId: "   " }),
                "/showtimes?cinemaId=c123"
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

        it("returns empty array safely for non-array input or unmatched combined filters", () => {
            assert.deepEqual(filterCustomerCinemas(null, { search: "Colombo" }), []);
            assert.deepEqual(
                filterCustomerCinemas(sample, { location: "Colombo", search: "Kandy" }),
                []
            );
        });
    });
});
