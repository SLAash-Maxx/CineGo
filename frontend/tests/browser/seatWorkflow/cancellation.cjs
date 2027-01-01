const assert = require('node:assert/strict');
const path = require('node:path');
module.exports = async function cancellation({a,b,query,id,base,log,out,seat,change}, {one,confirmed}) {
 const bid=query("print(db.bookings.findOne({bookingStatus:'confirmed'})._id.toHexString())");
 assert.match(bid,/^[0-9a-f]{24}$/);
 async function cancel(page,status){
   const token=await page.evaluate(()=>localStorage.getItem('cinego_token'));
   assert.ok(token,'Missing test session');
   const r=await page.request.patch(base+'/api/bookings/'+bid+'/cancel',{
     headers:{Authorization:'Bearer '+token},maxRedirects:0
   });
   log(page===a?'A':'B','cancel HTTP',r.status());
   assert.equal(r.status(),status);
   if(status===200)assert.equal((await r.json()).success,true);
 }
 await cancel(a,403);
 assert.deepEqual(one(),confirmed);
 log('PASS other customer rejected, original booking intact');
 await cancel(b,200);
 const state=()=>JSON.parse(query(`
 const booking=db.bookings.findOne({_id:ObjectId('${bid}')});
 const seat=db.seats.findOne({row:'A',seatNumber:1});
 const hold=db.seatreservations.findOne({seatId:seat._id,showtimeId:ObjectId('${id}')});
 const customer=db.users.findOne({email:'day20a@example.com'});
 print(JSON.stringify({status:booking.bookingStatus,payment:booking.paymentStatus,
 count:db.bookings.countDocuments({}),reservations:db.seatreservations.countDocuments({}),
 hold:hold?hold._id.toHexString():null,
 valid:!!(hold&&hold.status==='held'&&hold.userId.equals(customer._id)&&hold.bookingId==null&&hold.expiresAt>new Date())}))`));
 const cancelled={status:'cancelled',payment:'refunded',count:1,reservations:0,hold:null,valid:false};
 assert.deepEqual(state(),cancelled);
 log('PASS cancelled booking retained, simulated refund recorded, reservation removed');
 const free=seat(a,'available');
 const updated=await free.waitFor({timeout:12000}).then(()=>true,()=>false);
 if(!updated){
   await a.screenshot({path:path.join(out,'before-reload.png')});
   await a.reload();
   await free.waitFor();
   throw Error('A1 available only after reload. Check live release event.');
 }
 assert.ok(await free.isEnabled());
 log('PASS A1 available without reload');
 await a.screenshot({path:path.join(out,'released-A1.png')});
 await free.click();
 await change(a,'hold','.seat-hold-button');
 const reclaimed=state();
 assert.match(reclaimed.hold,/^[0-9a-f]{24}$/);
 assert.deepEqual(reclaimed,{...cancelled,reservations:1,hold:reclaimed.hold,valid:true});
 log('PASS A reclaimed A1');
 await cancel(b,409);
 assert.deepEqual(state(),reclaimed);
 log('PASS repeated cancellation preserved the new hold');
 await change(a,'release','.seat-release-button');
 assert.deepEqual(state(),cancelled);
 log('PASS cancellation and reclaim');
};
