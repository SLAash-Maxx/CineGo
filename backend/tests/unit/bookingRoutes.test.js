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

describe("Booking Retrieval Routes", function () {

    const authenticate = (req, res, next) => next();

    const router = createBookingRoutes({
        bookingService: {},
        authenticate
    });

    it("should register GET /my route", function () {
        const route = router.stack.find(
            (layer) =>
                layer.route?.path === "/my" &&
                layer.route.methods.get
        );

        assert.ok(route);
    });

    it("should register GET /:id route", function () {
        const route = router.stack.find(
            (layer) =>
                layer.route?.path === "/:id" &&
                layer.route.methods.get
        );

        assert.ok(route);
    });

    it("should register /my before /:id", function () {
        const myIndex = router.stack.findIndex(
            (layer) => layer.route?.path === "/my"
        );

        const idIndex = router.stack.findIndex(
            (layer) => layer.route?.path === "/:id"
        );

        assert.ok(myIndex >= 0);
        assert.ok(idIndex >= 0);
        assert.ok(myIndex < idIndex);
    });

    it("should require authentication for booking history", function () {
        const route = router.stack.find(
            (layer) => layer.route?.path === "/my"
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });

        it("should require authentication for booking details", function () {
        const route = router.stack.find(
            (layer) => layer.route?.path === "/:id"
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });
});

describe("Booking Cancellation and Update Routes", function () {

    const authenticate = (req, res, next) => next();

    let router;

    beforeEach(function () {
        router = createBookingRoutes({
            bookingService: {},
            authenticate
        });
    });

    it("should register PATCH /:id/cancel route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id/cancel" &&
                layer.route.methods.patch
        );

        assert.ok(route);
    });

    it("should register PUT /:id route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id" &&
                layer.route.methods.put
        );

        assert.ok(route);
    });

    it("should require authentication for cancellation", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id/cancel" &&
                layer.route.methods.patch
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });

    it("should require authentication for booking updates", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id" &&
                layer.route.methods.put
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });

});

describe("Admin Booking Routes", function () {

    const authenticate = (req, res, next) => next();

    let router;

    beforeEach(function () {

        router = createBookingRoutes({
            bookingService: {},
            authenticate
        });
    });

    it("should register GET / route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/" &&
                layer.route.methods.get
        );

        assert.ok(route);
    });

    it("should protect the admin booking list route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/" &&
                layer.route.methods.get
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });

    it("should register DELETE /:id route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id" &&
                layer.route.methods.delete
        );

        assert.ok(route);
    });

    it("should protect the booking deletion route", function () {

        const route = router.stack.find(
            layer =>
                layer.route?.path === "/:id" &&
                layer.route.methods.delete
        );

        assert.equal(
            route.route.stack[0].handle,
            authenticate
        );
    });
});