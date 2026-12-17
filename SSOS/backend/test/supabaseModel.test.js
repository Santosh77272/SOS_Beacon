const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../db/supabase');
const { defineModel } = require('../db/supabaseModel');

test('request client context is preserved while resolving a model thenable', async () => {
  const client = {};
  const result = await db.runWithClient(client, () => ({
    then(resolve, reject) {
      try {
        resolve(db.getClient());
      } catch (error) {
        reject(error);
      }
    },
  }));

  assert.equal(result, client);
});

test('save persists nested JSON mutations without updating untouched columns', async () => {
  const originalGetClient = db.getClient;
  const calls = {};
  db.getClient = () => ({
    from() {
      return {
        insert(row) {
          calls.insert = row;
          return {
            select() {
              return { single: async () => ({ data: row, error: null }) };
            },
          };
        },
        update(row) {
          calls.update = row;
          return {
            eq(_column, id) {
              calls.id = id;
              return {
                select() {
                  return {
                    maybeSingle: async () => ({
                      data: { ...calls.insert, ...row },
                      error: null,
                    }),
                  };
                },
              };
            },
          };
        },
      };
    },
  });

  try {
    const Probe = defineModel({
      name: 'Probe',
      table: 'probes',
      columns: { id: 'id', ownerId: 'owner_id', points: 'points', updatedAt: 'updated_at' },
    });
    const document = await Probe.create({ ownerId: 'owner', points: [{ latitude: 1 }] });
    document.points.push({ latitude: 2 });
    await document.save();

    assert.deepEqual(calls.update.points, [{ latitude: 1 }, { latitude: 2 }]);
    assert.equal(calls.update.owner_id, undefined);
    assert.equal(calls.id, document.id);
  } finally {
    db.getClient = originalGetClient;
  }
});

test('query adapter compiles grouped filters and pagination', async () => {
  const originalGetClient = db.getClient;
  const calls = [];
  const query = {
    select(...args) { calls.push(['select', ...args]); return this; },
    eq(...args) { calls.push(['eq', ...args]); return this; },
    or(...args) { calls.push(['or', ...args]); return this; },
    order(...args) { calls.push(['order', ...args]); return this; },
    range(...args) { calls.push(['range', ...args]); return this; },
    then(resolve, reject) {
      return Promise.resolve({ data: [], error: null }).then(resolve, reject);
    },
  };
  db.getClient = () => ({ from: () => query });

  try {
    const Search = defineModel({
      name: 'Search',
      table: 'searches',
      columns: { id: 'id', ownerId: 'owner_id', label: 'label' },
    });
    await Search.find({
      $or: [
        { ownerId: { $in: [] } },
        { label: { $regex: 'a,b', $options: 'i' } },
      ],
    }).sort({ label: -1 }).skip(5).limit(10);

    const expression = calls.find(([name]) => name === 'or')[1];
    assert.match(expression, /id\.eq\.__no_matching_record__/);
    assert.match(expression, /label\.ilike\."%a,b%"/);
    assert.deepEqual(calls.find(([name]) => name === 'range').slice(1), [5, 14]);
  } finally {
    db.getClient = originalGetClient;
  }
});

test('date filters use ISO timestamps instead of local timezone strings', async () => {
  const originalGetClient = db.getClient;
  const calls = [];
  const query = {
    select() { return this; },
    gte(...args) { calls.push(['gte', ...args]); return this; },
    then(resolve, reject) {
      return Promise.resolve({ data: [], error: null }).then(resolve, reject);
    },
  };
  db.getClient = () => ({ from: () => query });

  try {
    const Event = defineModel({
      name: 'Event',
      table: 'events',
      columns: { id: 'id', createdAt: 'created_at' },
    });
    const cutoff = new Date('2026-11-22T13:45:00.000Z');
    await Event.find({ createdAt: { $gte: cutoff } });

    assert.deepEqual(calls, [['gte', 'created_at', cutoff.toISOString()]]);
  } finally {
    db.getClient = originalGetClient;
  }
});
