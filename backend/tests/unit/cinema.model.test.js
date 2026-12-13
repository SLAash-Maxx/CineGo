const Cinema = require("../../models/Cinema");

describe("Cinema Model Unit Tests", function () {
    let expect;

    before(async function () {
        ({ expect } = await import("chai"));
    });

    const buildValidCinema = (overrides = {}) =>
        new Cinema({
            name: "CineGo Colombo City Centre",
            location: "Colombo",
            address: "137 Sir James Pieris Mawatha, Colombo 02",
            contactNumber: "+94 11 234 5678",
            ...overrides
        });

    const getValidationError = async (doc) => {
        try {
            await doc.validate();
            return null;
        } catch (error) {
            return error;
        }
    };

    it("should validate a valid cinema and default status to active", async function () {
        const cinema = buildValidCinema();
        const error = await getValidationError(cinema);

        expect(error).to.equal(null);
        expect(cinema.status).to.equal("active");
    });

    it("should trim whitespace from string fields", async function () {
        const cinema = buildValidCinema({
            name: "  CineGo Kandy  ",
            location: "  Kandy  ",
            address: "  45 Dalada Veediya, Kandy  ",
            contactNumber: "  081-2234567  "
        });
        const error = await getValidationError(cinema);

        expect(error).to.equal(null);
        expect(cinema.name).to.equal("CineGo Kandy");
        expect(cinema.location).to.equal("Kandy");
        expect(cinema.address).to.equal("45 Dalada Veediya, Kandy");
        expect(cinema.contactNumber).to.equal("081-2234567");
    });

    it("should configure Mongoose timestamps on the schema", function () {
        expect(Cinema.schema.options.timestamps).to.equal(true);
        expect(Cinema.schema.path("createdAt")).to.not.equal(undefined);
        expect(Cinema.schema.path("updatedAt")).to.not.equal(undefined);
    });

    it("should require name, location, address, and contactNumber", async function () {
        const cinema = new Cinema({});
        const error = await getValidationError(cinema);

        expect(error).to.not.equal(null);
        expect(error.errors.name).to.not.equal(undefined);
        expect(error.errors.location).to.not.equal(undefined);
        expect(error.errors.address).to.not.equal(undefined);
        expect(error.errors.contactNumber).to.not.equal(undefined);
    });

    it("should reject name, location, and address shorter than minimum length", async function () {
        const cinema = buildValidCinema({
            name: "A",
            location: "X",
            address: "123"
        });
        const error = await getValidationError(cinema);

        expect(error).to.not.equal(null);
        expect(error.errors.name).to.not.equal(undefined);
        expect(error.errors.location).to.not.equal(undefined);
        expect(error.errors.address).to.not.equal(undefined);
    });

    it("should reject invalid contactNumber formats", async function () {
        const invalidNumbers = ["abc12345", "12345", "-------", "123456789012345678"];

        for (const contactNumber of invalidNumbers) {
            const cinema = buildValidCinema({ contactNumber });
            const error = await getValidationError(cinema);

            expect(error, `Expected "${contactNumber}" to fail`).to.not.equal(null);
            expect(error.errors.contactNumber).to.not.equal(undefined);
        }
    });

    it("should accept valid local and international contactNumber formats", async function () {
        const validNumbers = ["0112345678", "011-2345678", "+94 11 234 5678", "+94771234567"];

        for (const contactNumber of validNumbers) {
            const cinema = buildValidCinema({ contactNumber });
            const error = await getValidationError(cinema);

            expect(error, `Expected "${contactNumber}" to pass`).to.equal(null);
        }
    });

    it("should accept active and inactive status values and reject invalid statuses", async function () {
        const inactiveCinema = buildValidCinema({ status: "inactive" });
        expect(await getValidationError(inactiveCinema)).to.equal(null);

        const invalidCinema = buildValidCinema({ status: "closed" });
        const error = await getValidationError(invalidCinema);

        expect(error).to.not.equal(null);
        expect(error.errors.status).to.not.equal(undefined);
    });
});
