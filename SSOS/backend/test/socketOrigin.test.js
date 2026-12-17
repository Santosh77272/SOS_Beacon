const test = require('node:test');
const assert = require('node:assert/strict');
const { isAllowedOrigin } = require('../services/socketService');

test('allows Vercel preview origins for the frontend project', () => {
  assert.equal(isAllowedOrigin('https://frontend-3pv2-iwwzbfnmq-bill-flow.vercel.app'), true);
  assert.equal(isAllowedOrigin('https://frontend-3pv2-jt9b83aia-bill-flow.vercel.app'), true);
});

test('does not allow unrelated Vercel preview origins', () => {
  assert.equal(isAllowedOrigin('https://another-project.vercel.app'), false);
  assert.equal(isAllowedOrigin('https://frontend-3pv2-bill-flow.vercel.app.attacker.example'), false);
});
