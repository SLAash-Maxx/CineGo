const assert = require('node:assert/strict');
const path = require('node:path');

module.exports = async function holdRefresh({a,b,query,id,base,log,out,seat,change}) {

    const timer = a.getByRole('timer');
    const release = a.locator('.seat-release-button');
    const checkout = a.getByRole('button',{
        name:/continue to checkout/i
    });

    const read = () => JSON.parse(query(`
        const owner=db.users.findOne({email:"day20a@example.com"});
        const show=db.showtimes.findOne({_id:ObjectId("${id}")});
        const chair=db.seats.findOne({
            hallId:show.hallId,row:"A",seatNumber:1
        });
        const r=db.seatreservations.findOne({
            showtimeId:show._id,seatId:chair._id
        });
        print(JSON.stringify(r && {
            record:String(r._id),
            seatId:String(r.seatId),
            ownerA:String(r.userId)===String(owner._id),
            held:r.status==="held",
            unlinked:r.bookingId==null,
            expiry:r.expiresAt
        }));
    `));

    const before = read();

    assert.ok(before?.ownerA && before.held && before.unlinked);

    const expiry = Date.parse(before.expiry);

    const remaining = () =>
        Math.ceil((expiry-Date.now())/1000);

    assert.ok(remaining()>0 && remaining()<=301);

    const endpoint = base+'/api/seats/hold/'+id;

    async function getHold(page) {

        const token = await page.evaluate(
            ()=>localStorage.getItem('cinego_token')
        );

        assert.ok(token);

        const response = await page.request.get(endpoint,{
            headers:{Authorization:'Bearer '+token}
        });

        assert.equal(response.status(),200);
        assert.match(
            response.headers()['cache-control'] || '',
            /no-store/
        );

        const body = await response.json();

        assert.equal(body.success,true);

        return body.data;
    }

    assert.equal((await fetch(endpoint)).status,401);

    const original = await getHold(a);

    assert.equal(original.showtimeId,id);
    assert.deepEqual(original.seatIds,[before.seatId]);
    assert.equal(original.totalSeats,1);
    assert.equal(Date.parse(original.expiresAt),expiry);
    assert.equal(await getHold(b),null);

    log('PASS authenticated recovery and ownership isolation');

    await timer.waitFor();
    await release.waitFor();

    assert.ok(await release.isEnabled());
    assert.ok(await checkout.isEnabled());

    await a.screenshot({
        path:path.join(out,'hold-before.png'),
        fullPage:true
    });

    await a.waitForTimeout(6000);

    let posts = 0;

    a.on('request',r=>{
        if(r.method()==='POST' &&
            /\/api\/seats\/(hold|release)$/.test(
                new URL(r.url()).pathname
            )) posts++;
    });

    await a.reload();

    await timer.waitFor({timeout:20000});
    await release.waitFor();

    assert.deepEqual(read(),before);
    assert.equal(posts,0);

    const label = (await timer.innerText()).trim();

    assert.match(label,/^\d{2}:\d{2}$/);

    const [minutes,seconds] = label.split(':').map(Number);

    assert.ok(
        Math.abs(minutes*60+seconds-remaining())<=3
    );

    assert.ok(await release.isEnabled());
    assert.ok(await checkout.isEnabled());
    assert.ok(await seat(b,'held').isDisabled());
    assert.equal(await b.getByRole('timer').isVisible(),false);

    await a.screenshot({
        path:path.join(out,'hold-after.png'),
        fullPage:true
    });

    log('PASS original hold and countdown restored',label);
    log('PASS release and checkout controls restored');

    log('Waiting for real expiry. Seconds left:',remaining());

    await seat(b,'available').waitFor({
        timeout:Math.max(0,expiry-Date.now())+90000
    });

    assert.ok(Date.now()>=expiry-1000);

    await seat(a,'available').waitFor({timeout:10000});
    await timer.waitFor({state:'hidden'});

    assert.equal(await getHold(a),null);

    const expired = read();

    assert.ok(
        !expired ||
        !expired.held ||
        Date.parse(expired.expiry)<=Date.now()
    );

    assert.equal(posts,0);

    log('PASS natural expiry restores both browsers');

    await seat(b,'available').click();
    await change(b,'hold','.seat-hold-button');

    await seat(a,'held').waitFor();

    assert.ok(await seat(a,'held').isDisabled());
    assert.equal(await getHold(a),null);

    const replacement = await getHold(b);

    assert.deepEqual(replacement.seatIds,[before.seatId]);
    assert.ok(Date.parse(replacement.expiresAt)>expiry);

    await change(b,'release','.seat-release-button');

    await seat(a,'available').waitFor();

    assert.equal(await getHold(b),null);

    log('PASS replacement customer reclaim and release');
    log('PASS hold-refresh regression');
};
