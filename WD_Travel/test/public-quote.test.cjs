const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildPublicQuote } = require('../public-quote.cjs');

const form = {
  firstName: 'María', lastName: 'Pérez', documentType: 'Pasaporte', cedula: 'TEST0001',
  phone: '+57 3000000000', serviceType: 'TIQUETE', tripType: 'ONE_WAY', route: 'Cali - Bogotá',
  travelDate: '2027-04-02', adultCount: 1, childCount: 1, childAges: [7], privacyAccepted: true
};

test('keeps traveler data and sets quote identity, status and balances on the server', () => {
  const quote = buildPublicQuote({ ...form, id: 'draft', paidAmount: 20, advisorEmail: 'draft',
    passengers: [], source: 'other', purchaseDate: '2027-05-02' }, new Date('2027-04-02T02:00:00Z'));
  assert.notEqual(quote.id, 'draft');
  assert.equal(quote.quoteDate, '2027-04-01');
  assert.equal(quote.source, 'website');
  assert.equal(quote.quoteStatus, 'PENDING');
  assert.equal(quote.paidAmount, 0);
  assert.equal(quote.purchaseDate, '');
  assert.equal(quote.advisorEmail, undefined);
  assert.deepEqual(quote.childAges, [7]);
  assert.equal(quote.passengers[0].cedula, form.cedula);
});

test('checks consent, contact details, dates and traveler totals', () => {
  for (const change of [{ privacyAccepted: false }, { cedula: '' }, { phone: '' },
    { travelDate: '2027-02-30' }, { childAges: [] }, { adultCount: 20 }, { childAges: [18] },
    { packageName: {} }, { serviceType: 'HOTEL' }, { tripType: 'ROUND_TRIP', returnDate: '2027-04-01' }]) {
    assert.equal(buildPublicQuote({ ...form, ...change }), null);
  }
});

test('accepts tickets, hotels, combined trips and packages', () => {
  for (const serviceType of ['TIQUETE', 'HOTEL', 'TIQUETE_HOTEL', 'PAQUETES']) {
    const quote = buildPublicQuote({ ...form, serviceType, tripType: 'ROUND_TRIP',
      documentType: 'Cédula de ciudadanía', cedula: '12345678', returnDate: '2027-04-07',
      packageType: 'paquetes-hotel-vuelos', packageName: 'Ejemplo' });
    assert.equal(quote.serviceType, serviceType);
    assert.equal(quote.returnDate, '2027-04-07');
    assert.equal(quote.packageName, serviceType === 'PAQUETES' ? 'Ejemplo' : undefined);
  }
});

test('handles the optional customer email independently of the advisor account', () => {
  const email = 'Maria.Perez+viajes@example.com';
  assert.equal(buildPublicQuote({ ...form, email: ` ${email} ` }).email, email);
  for (const value of [undefined, '', '  ']) {
    assert.ok(!Object.hasOwn(buildPublicQuote({ ...form, email: value }), 'email'));
  }
  for (const value of ['sin-arroba', 'a@-example.com', 'a@example.com,b@example.com', 'a'.repeat(250) + '@example.com', {}]) {
    assert.equal(buildPublicQuote({ ...form, email: value }), null);
  }
});
