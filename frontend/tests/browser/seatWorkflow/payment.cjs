const assert = require('node:assert/strict');
const path = require('node:path');
module.exports = async function payment({a,b,query,id,base,log,out,seat}) {
 const button=name=>b.getByRole('button',{name,exact:true});
 const one=()=>JSON.parse(query(`
 const x=db.bookings.findOne({showtimeId:ObjectId('${id}')});
 const y=db.seatreservations.findOne({showtimeId:ObjectId('${id}')});
 const seat=db.seats.findOne({row:'A',seatNumber:1});
 const owner=db.users.findOne({email:'day20b@example.com'});
 print(JSON.stringify({
 count:db.bookings.countDocuments({}),reservations:db.seatreservations.countDocuments({}),
 link:!!(x&&y&&owner&&seat&&x._id.equals(y.bookingId)&&owner._id.equals(x.userId)&&owner._id.equals(y.userId)&&seat._id.equals(y.seatId)&&x.seatIds.length===1&&seat._id.equals(x.seatIds[0])),
 booking:x?.bookingStatus,payment:x?.paymentStatus,amount:x?.totalAmount,seat:y?.status,expiry:y?.expiresAt
 }))`));
 async function step(name,method,pattern,locator){
  const [resp]=await Promise.all([b.waitForResponse(r=>r.request().method()===method&&pattern.test(new URL(r.url()).pathname)),locator.click()]);
  log(name,resp.status());
  if(!resp.ok())throw Error(name+' failed: '+String((await resp.json().catch(()=>({}))).message||'HTTP error').slice(0,160));
 }
 await step('Create pending','POST',/^\/api\/bookings\/?$/,button('Create Pending Booking'));
 const pending={count:1,reservations:1,link:true,booking:'pending',payment:'pending',amount:1500,seat:'held',expiry:null};
 assert.deepEqual(one(),pending);
 log('PASS pending linked to B and A1, LKR 1500');
 await button('Continue to Payment').click();
 const form=b.locator('form.bk-payment-form');
 await form.getByText('Simulated Payment',{exact:true}).waitFor();
 await form.getByRole('checkbox').check();
 await step('Simulated payment','POST',/^\/api\/bookings\/[^/]+\/payment\/?$/,form.locator('[type=submit]'));
 const confirmed={...pending,booking:'confirmed',payment:'paid',seat:'booked'};
 assert.deepEqual(one(),confirmed);
 log('PASS confirmed, paid and booked in database');
 await b.screenshot({path:path.join(out,'paid.png')});
 const live=await seat(a,'booked').waitFor({timeout:10000}).then(()=>true,()=>false);
 log(live?'PASS live A1 booked':'FAIL A did not display booked without reload');
 if(live)assert.ok(await seat(a,'booked').isDisabled());
 await step('Ticket','GET',/^\/api\/bookings\/[^/]+\/ticket\/?$/,button('View Digital Ticket'));
 await b.waitForURL(base+'/booking/confirmation');
 await b.getByRole('heading',{name:/Booking Successful/i}).waitFor();
 assert.match(await b.locator('body').innerText(),/\bA\s*1\b/);
 log('PASS digital ticket confirmation for A1');
 await a.reload();
 await seat(a,'booked').waitFor();
 assert.ok(await seat(a,'booked').isDisabled());
 assert.deepEqual(one(),confirmed);
 log('PASS booked A1 disabled after reload');
 assert.ok(live,'Live booked update missing');
 return {one,confirmed};
};
