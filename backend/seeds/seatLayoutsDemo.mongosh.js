// CineGo demo seat layouts
// Default mode is read-only preview.

(() => {
    const layouts = [
        ["201", "CineGo Colombo Central", "Hall 1", 8, 12],
        ["202", "CineGo Colombo Central", "Hall 2", 6, 10],
        ["203", "CineGo Kandy Hills", "Hall 1", 8, 10],
        ["204", "CineGo Kandy Hills", "Gold Lounge", 5, 8],
        ["205", "CineGo Galle Fort", "Hall 1", 7, 10]
    ];

    const mode = process.env.CINEGO_SEAT_MODE || "preview";

    if (!["preview", "apply"].includes(mode)) {
        throw new Error("Invalid execution mode");
    }

    const database = db.getSiblingDB("cinego");
    const now = new Date();

    function verify(condition, message) {
        if (!condition) {
            throw new Error(message);
        }
    }

    function plan(database, report) {
        const missing = [];

        let totalPhysical = 0;
        let totalActive = 0;

        for (const [suffix, cinema, name, rows, columns] of layouts) {

            const hallId = ObjectId(
                "65f200000000000000000" + suffix
            );

            const label = cinema + " / " + name;

            const hall = database.halls.findOne({
                _id: hallId,
                name,
                status: "active"
            });

            verify(hall, "Hall not found: " + label);

            const cinemaRecord = database.cinemas.findOne({
                _id: hall.cinemaId,
                name: cinema
            });

            verify(
                cinemaRecord,
                "Cinema mismatch: " + label
            );

            const current = database.seats.find({
                hallId
            }).toArray();

            const seen = new Set();

            for (const seat of current) {
                const row = String(seat.row)
                    .trim()
                    .toUpperCase();

                const number = Number(seat.seatNumber);

                const key = row + number;

                verify(
                    /^[A-Z]$/.test(row) &&
                    row.charCodeAt(0) - 65 < rows &&
                    Number.isInteger(number) &&
                    number >= 1 &&
                    number <= columns,
                    "Existing seat outside layout: " + key
                );

                verify(
                    !seen.has(key),
                    "Duplicate existing seat: " + key
                );

                seen.add(key);
            }

            for (let i = 0; i < rows; i++) {
                const row = String.fromCharCode(65 + i);

                for (let n = 1; n <= columns; n++) {

                    if (seen.has(row + n)) {
                        continue;
                    }

                    missing.push({
                        hallId,
                        row,
                        seatNumber: n,
                        seatType:
                            name === "Gold Lounge" ||
                            i === rows - 1
                                ? "premium"
                                : "standard",
                        status: "active",
                        createdAt: now,
                        updatedAt: now,
                        __v: 0
                    });
                }
            }

            const active = current.filter(
                seat => seat.status === "active"
            ).length;

            const physical = rows * columns;
            const add = physical - current.length;

            totalPhysical += physical;
            totalActive += active + add;

            if (report) {
                printjson({
                    cinema,
                    hall: name,
                    rows,
                    columns,
                    existingSeats: current.length,
                    seatsToAdd: add,
                    finalPhysicalSeats: physical,
                    finalActiveSeats: active + add
                });
            }
        }

        if (report) {
            print("Total physical seats: " + totalPhysical);
            print("Total active seats: " + totalActive);
            print("Missing seats: " + missing.length);
        }

        return missing;
    }

    const preview = plan(database, true);

    print("Execution mode: " + mode);

    if (mode === "preview") {
        print("PREVIEW COMPLETE - No records modified");
        return;
    }

    if (preview.length === 0) {
        print("All seat layouts already exist");
        return;
    }

    const indexes = database.seats.getIndexes();

    const requiredIndex = {
        hallId: 1,
        row: 1,
        seatNumber: 1
    };

    verify(
        indexes.some(index =>
            index.unique &&
            !index.partialFilterExpression &&
            JSON.stringify(index.key) ===
            JSON.stringify(requiredIndex)
        ),
        "Unique physical seat index missing"
    );

    const session = db.getMongo().startSession();

    try {
        session.startTransaction({
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" }
        });

        const target = session.getDatabase("cinego");

        const pending = plan(target, false);

        verify(
            pending.length === preview.length,
            "Database changed. Preview again."
        );

        target.seats.insertMany(pending, {
            ordered: true
        });

        verify(
            plan(target, false).length === 0,
            "Incomplete seat layout"
        );

        session.commitTransaction();

        print("Seat transaction committed successfully");

    } catch (error) {
        try {
            session.abortTransaction();
        } catch {
            // Transaction already ended.
        }

        throw error;

    } finally {
        session.endSession();
    }

    verify(
        plan(database, true).length === 0,
        "Final verification failed"
    );

    print("ALL FIVE HALL LAYOUTS VERIFIED");
})();
