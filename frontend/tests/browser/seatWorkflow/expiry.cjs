const assert = require('node:assert/strict');

// Advance just the fixture's expiry. This does not test the scheduler interval.
module.exports = async function expiry({ a, b, query, id, seat, change, log }) {
    const filter = "{showtimeId:ObjectId('" + id + "')}";
    function snapshot() {
        return JSON.parse(query(`
            const r = db.seatreservations.findOne(${filter});
            const customer = db.users.findOne({_id:r.userId});
            const seat = db.seats.findOne({_id:r.seatId});
            print(JSON.stringify({
                owner:customer.email, seat:seat.row+seat.seatNumber,
                key:r._id.toHexString(), expiry:r.expiresAt,
                active:r.expiresAt > new Date(), status:r.status,
                linked:r.bookingId != null,
                bookings:db.bookings.countDocuments({}),
                reservations:db.seatreservations.countDocuments({})
            }))
        `));
    }

    const original = snapshot();
    assert.equal(original.owner, 'day20b@example.com');
    assert.equal(original.seat, 'A1');
    assert.equal(original.active, true);
    assert.equal(query(`
        print(db.seatreservations.updateOne(
            {_id:ObjectId('${original.key}'),status:'held',bookingId:null},
            {$set:{expiresAt:new Date(Date.now()-60000)}}
        ).modifiedCount)
    `), '1');

    await a.reload();
    await seat(a, 'available').click();
    await change(a, 'hold', '.seat-hold-button');
    const reclaimed = snapshot();
    assert.deepEqual(reclaimed, {
        ...original, owner:'day20a@example.com', key:reclaimed.key,
        expiry:reclaimed.expiry, active:true, status:'held',
        linked:false, bookings:0, reservations:1
    });
    log('PASS A reclaimed the expired hold');

    const create = b.getByRole('button', {name:'Create Pending Booking', exact:true});
    const [response] = await Promise.all([
        b.waitForResponse(r => r.request().method() === 'POST' &&
            new URL(r.url()).pathname === '/api/bookings'),
        create.click()
    ]);
    assert.equal(response.status(), 409);
    const alert = b.locator('[role=alert]').first();
    await alert.waitFor();
    assert.match(await alert.innerText(), /expired|invalid|unavailable/i);
    assert.deepEqual(snapshot(), reclaimed);
    log('PASS stale checkout rejected with 409 and feedback. A retains A1');
};
