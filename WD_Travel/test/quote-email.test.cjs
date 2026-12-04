const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const nodemailer = require('nodemailer');
const { buildCustomerConfirmation } = require('../quote-email.cjs');

const quote = {
  firstName: 'María', email: 'viajera@example.com', phone: '+57 3000000000', cedula: 'DATO-PRIVADO',
  serviceType: 'PAQUETES', tripType: 'ROUND_TRIP', route: 'Cali ➔ Cartagena ➔ Cali',
  adultCount: 2, childCount: 1, childAges: [8], travelDate: '2027-02-12', returnDate: '2027-02-16',
  isPackage: true, packageType: 'paquetes-hotel-vuelos', packageName: 'Caribe & mar'
};

test('prepares one personal receipt with the trip and all linked inline images', async () => {
  const message = buildCustomerConfirmation(quote);
  assert.equal(message.from.address, 'info@wdtravelsas.com');
  assert.equal(message.replyTo, message.from.address);
  for (const value of [quote.route, '12/02/2027', '16/02/2027', 'Caribe & mar']) assert.ok(message.text.includes(value));
  assert.ok(message.html.includes('Caribe &amp; mar'));
  for (const value of [quote.cedula, quote.phone]) assert.ok(!message.html.includes(value) && !message.text.includes(value));
  for (const url of ['https://wdtravelsas.com/#packages-section', 'https://www.instagram.com/w.d.travel3/', 'https://www.tiktok.com/@wdtravel6', 'https://www.facebook.com/people/WDTravel/61574445834395/']) {
    assert.ok(message.text.includes(url) && message.html.includes('href="' + url + '"'));
  }
  const composed = await nodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(message);
  assert.deepEqual(composed.envelope.to, [quote.email]);
  const mime = composed.message.toString();
  for (const asset of message.attachments) {
    assert.equal(fs.readFileSync(asset.path).subarray(1, 4).toString(), 'PNG');
    assert.ok(message.html.includes('cid:' + asset.cid));
    assert.ok(mime.includes('Content-ID: <' + asset.cid + '>'));
  }
});

test('renders hotel dates and escapes user-provided route and package text', () => {
  const hotel = buildCustomerConfirmation({ ...quote, isPackage: false, serviceType: 'HOTEL', route: '<b>Cali</b>' });
  assert.match(hotel.text, /Fecha de ingreso: 12\/02\/2027/);
  assert.match(hotel.text, /Fecha de salida: 16\/02\/2027/);
  assert.ok(hotel.html.includes('&lt;b&gt;Cali&lt;/b&gt;'));
  assert.ok(!hotel.html.includes('<b>Cali</b>'));
  const oneWay = buildCustomerConfirmation({ ...quote, tripType: 'ONE_WAY', returnDate: '' });
  assert.ok(!oneWay.text.includes('Fecha de regreso'));
});
