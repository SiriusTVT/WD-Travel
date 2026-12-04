const { randomUUID } = require('node:crypto');

const documentTypes = new Set(['Cédula de ciudadanía', 'Tarjeta de identidad', 'Registro civil', 'Cédula de extranjería', 'Pasaporte']);
const serviceTypes = new Set(['TIQUETE', 'HOTEL', 'TIQUETE_HOTEL', 'PAQUETES']);
const personName = /^[\p{L}][\p{L} '-]{1,59}$/u;

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function optionalText(value, maxLength) {
  return value === undefined || (typeof value === 'string' && value.length <= maxLength);
}

function buildPublicQuote(input, now = new Date()) {
  if (!input || input.privacyAccepted !== true) return null;
  const { firstName, lastName, documentType, cedula, phone, serviceType, tripType,
    route, travelDate, returnDate, hasDifferentReturnRoute, returnOrigin, returnDestination,
    adultCount, childCount, childAges, packageType, packageName } = input;
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  // Match the browser's single-address email input, including its domain-label rules.
  const emailFormat = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;
  if (!optionalText(input.email, 254) || (email && !emailFormat.test(email))) return null;
  const documentFormat = documentType === 'Pasaporte' ? /^[a-z\d]{6,15}$/i : /^\d{5,15}$/;
  if (![firstName, lastName].every(name => typeof name === 'string' && personName.test(name))
    || !documentTypes.has(documentType) || typeof cedula !== 'string' || !documentFormat.test(cedula)
    || typeof phone !== 'string' || !/^\+\d{1,4} \d{7,15}$/.test(phone)
    || !serviceTypes.has(serviceType) || !['ONE_WAY', 'ROUND_TRIP'].includes(tripType)
    || typeof route !== 'string' || !route.trim() || route.length > 600 || !validDate(travelDate)
    || !Number.isInteger(adultCount) || adultCount < 1 || !Number.isInteger(childCount)
    || childCount < 0 || adultCount + childCount > 20 || !Array.isArray(childAges)
    || childAges.length !== childCount || !childAges.every(age => Number.isInteger(age) && age >= 0 && age <= 17)
    || !optionalText(returnOrigin, 200) || !optionalText(returnDestination, 200)
    || !optionalText(packageType, 80) || !optionalText(packageName, 300)) return null;

  const needsReturn = serviceType === 'HOTEL' || tripType === 'ROUND_TRIP';
  if (needsReturn && (!validDate(returnDate) || returnDate < travelDate)) return null;

  const passenger = firstName + ' ' + lastName;
  return {
    id: randomUUID(), firstName, lastName, passenger, documentType, cedula, phone,
    ...(email && { email }),
    passengers: [{ firstName, lastName, name: passenger, documentType, cedula }],
    serviceType, tripType, route, travelDate, returnDate: needsReturn ? returnDate : '',
    hasDifferentReturnRoute: hasDifferentReturnRoute === true,
    returnOrigin: returnOrigin || '', returnDestination: returnDestination || '',
    adultCount, childCount, childAges,
    isTicket: serviceType === 'TIQUETE' || serviceType === 'TIQUETE_HOTEL',
    isPackage: serviceType === 'PAQUETES',
    ...(serviceType === 'PAQUETES' && packageType ? { packageType } : {}),
    ...(serviceType === 'PAQUETES' && packageName ? { packageName } : {}),
    source: 'website', quoteStatus: 'PENDING', bookingCode: 'PENDIENTE', airline: 'Por definir',
    paymentMethod: 'PENDIENTE', paymentStatus: 'PENDIENTE', paidAmount: 0, totalValue: 0,
    purchaseDate: '', quoteDate: new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now),
    createdAt: now, privacyAcceptedAt: now
  };
}

module.exports = { buildPublicQuote };
