// Reserve a slot before work starts. Read the prior count and update it in the same write.
async function reserveAttempt(collection, key, limit, windowMs) {
  const now = new Date();
  const expires = new Date(now.getTime() + windowMs);
  const active = { $gt: [{ $ifNull: ['$resetAt', now] }, now] };
  const previous = await collection.findOneAndUpdate({ _id: key }, [
    { $set: {
      resetAt: { $cond: [active, '$resetAt', expires] },
      count: { $cond: [active, { $min: [limit, { $add: ['$count', 1] }] }, 1] }
    } }
  ], { upsert: true, returnDocument: 'before' });

  if (!previous || previous.resetAt <= now) return { _id: key, resetAt: expires };
  if (previous.count >= limit) return null;
  return { _id: key, resetAt: previous.resetAt };
}

// A successful login refunds only its own slot, and only within the same window.
async function refundAttempt(collection, reservation) {
  await collection.updateOne({ ...reservation, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

module.exports = { reserveAttempt, refundAttempt };
