const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { MongoClient } = require('mongodb');
const { reserveAttempt, refundAttempt } = require('../rate-limit.cjs');

// Opt in with the port of a disposable local MongoDB instance.
test('enforces a shared quota and refunds only reservations in the active window', {
  skip: !process.env.WD_TEST_MONGO_PORT
}, async () => {
  const port = Number(process.env.WD_TEST_MONGO_PORT);
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  const mongo = new MongoClient(`mongodb://127.0.0.1:${port}/wdtravel_tests`);
  const counters = mongo.db().collection('rate_limits');
  const key = randomUUID();
  const reserve = () => reserveAttempt(counters, key, 5, 60_000);
  try {
    const attempts = await Promise.all(Array.from({ length: 12 }, reserve));
    const accepted = attempts.filter(Boolean);
    assert.equal(accepted.length, 5);
    await refundAttempt(counters, accepted[0]);
    assert.ok(await reserve());
    assert.equal(await reserve(), null);
    await counters.updateOne({ _id: key }, { $set: { resetAt: new Date(0) } });
    assert.ok(await reserve());
    await refundAttempt(counters, accepted[1]);
    assert.equal((await counters.findOne({ _id: key })).count, 1);
  } finally {
    await counters.deleteOne({ _id: key });
    await mongo.close();
  }
});
