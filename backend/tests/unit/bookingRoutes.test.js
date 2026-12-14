const assert = require("node:assert/strict");

const {
    createBookingRoutes
} = require("../../routes/bookingRoutes");

describe("Booking Routes", function () {

    const bookingService = {
        createBooking: async () => ({})
    };

    const authenticate = (req, res, next) => {
        next();
    };

    it("should create a booking router", function () {
        const router = createBookingRoutes({
            bookingService,
            authenticate
        });

        assert.equal(typeof router, "function");
    });

    it("should register a POST booking route", function () {
        const router = createBookingRoutes({
            bookingService,
            authenticate
        });

        const route = router.stack.find(
            layer =>
                layer.route &&
                layer.route.path === "/" &&
                layer.route.methods.post
        );

        assert.ok(route);
    });

    it("should require authentication middleware", function () {
        assert.throws(
            () => createBookingRoutes({
                bookingService
            }),
            /Authentication middleware is required/
        );
    });

    it("should reject invalid authentication middleware", function () {
        assert.throws(
            () => createBookingRoutes({
                bookingService,
                authenticate: "invalid"
            }),
            TypeError
        );
    });

    it("should register authentication before the controller", function () {
        const router = createBookingRoutes({
            bookingService,
            authenticate
        });

        const route = router.stack.find(
            layer =>
                layer.route &&
                layer.route.methods.post
        );

        assert.equal(route.route.stack.length, 2);
        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });
});