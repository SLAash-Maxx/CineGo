
import test from "node:test";
import assert from "node:assert/strict";

import {
    filterBookings
} from "../../src/modules/bookings/utils/bookingFilters.js";

const bookings = [
    {
        _id: "1",
        bookingReference: "CG-DEMO-1001",
        movie: { title: "Interstellar" },
        cinema: { name: "CineGo Colombo" },
        hall: { name: "Hall 01" },
        bookingStatus: "confirmed",
        paymentStatus: "paid",
        transactionId: "DEMO-TXN-1001"
    },
    {
        _id: "2",
        bookingReference: "CG-DEMO-1002",
        movie: { title: "Inception" },
        cinema: { name: "CineGo Kandy" },
        hall: { name: "Hall 02" },
        bookingStatus: "pending",
        paymentStatus: "pending"
    },
    {
        _id: "3",
        bookingReference: "CG-DEMO-1003",
        movie: { title: "The Dark Knight" },
        cinema: { name: "CineGo Colombo" },
        hall: { name: "Hall 03" },
        bookingStatus: "cancelled",
        paymentStatus: "refunded"
    }
];

test("returns all bookings without filters", () => {
    assert.equal(filterBookings(bookings).length, 3);
});

test("handles empty booking collection", () => {
    assert.deepEqual(filterBookings([]), []);
});

test("searches by booking reference", () => {
    const result = filterBookings(bookings, {
        search: "CG-DEMO-1002"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "2");
});

test("searches by movie title", () => {
    const result = filterBookings(bookings, {
        search: "Interstellar"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "1");
});

test("supports case-insensitive search", () => {
    const result = filterBookings(bookings, {
        search: "INTERSTELLAR"
    });

    assert.equal(result.length, 1);
});

test("trims search whitespace", () => {
    const result = filterBookings(bookings, {
        search: "  Inception  "
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "2");
});

test("supports partial search", () => {
    const result = filterBookings(bookings, {
        search: "stellar"
    });

    assert.equal(result.length, 1);
});

test("searches by cinema name", () => {
    const result = filterBookings(bookings, {
        search: "Colombo"
    });

    assert.equal(result.length, 2);
});

test("searches by hall name", () => {
    const result = filterBookings(bookings, {
        search: "Hall 02"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "2");
});

test("searches by transaction ID", () => {
    const result = filterBookings(bookings, {
        search: "DEMO-TXN-1001"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "1");
});

test("returns no results for unknown search", () => {
    assert.deepEqual(
        filterBookings(bookings, {
            search: "unknown movie"
        }),
        []
    );
});

test("filters confirmed bookings", () => {
    const result = filterBookings(bookings, {
        bookingStatus: "confirmed"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "1");
});

test("filters pending bookings", () => {
    const result = filterBookings(bookings, {
        bookingStatus: "pending"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "2");
});

test("filters cancelled bookings", () => {
    const result = filterBookings(bookings, {
        bookingStatus: "cancelled"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "3");
});

test("filters paid bookings", () => {
    const result = filterBookings(bookings, {
        paymentStatus: "paid"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "1");
});

test("filters refunded bookings", () => {
    const result = filterBookings(bookings, {
        paymentStatus: "refunded"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "3");
});

test("combines search and status filters", () => {
    const result = filterBookings(bookings, {
        search: "Colombo",
        bookingStatus: "confirmed",
        paymentStatus: "paid"
    });

    assert.equal(result.length, 1);
    assert.equal(result[0]._id, "1");
});

test("rejects incompatible filter combinations", () => {
    const result = filterBookings(bookings, {
        bookingStatus: "confirmed",
        paymentStatus: "refunded"
    });

    assert.deepEqual(result, []);
});

test("excludes soft-deleted bookings", () => {
    const records = [
        ...bookings,
        {
            ...bookings[2],
            _id: "4",
            deletedAt: new Date().toISOString()
        }
    ];

    assert.equal(filterBookings(records).length, 3);
});

test("does not mutate original bookings", () => {
    const original = structuredClone(bookings);

    filterBookings(bookings, {
        bookingStatus: "confirmed"
    });

    assert.deepEqual(bookings, original);
});

test("rejects invalid booking collection", () => {
    assert.throws(
        () => filterBookings(null),
        /Invalid booking collection/
    );
});
