const path = require('node:path');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatQuoteDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value || '';
  }
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

function tripDetails(quote) {
  const childCount = Number(quote.childCount) || 0;
  const childAges = Array.isArray(quote.childAges)
    ? quote.childAges.filter(age => Number.isInteger(age)).join(', ')
    : '';
  const serviceLabels = {
    TIQUETE: 'Tiquete',
    HOTEL: 'Hotel',
    TIQUETE_HOTEL: 'Tiquete y Hotel',
    PAQUETES: 'Paquetes'
  };
  const serviceType = Object.prototype.hasOwnProperty.call(serviceLabels, quote.serviceType)
    ? quote.serviceType
    : quote.isPackage
      ? (quote.packageType || quote.packageName ? 'PAQUETES' : 'TIQUETE_HOTEL')
      : 'TIQUETE';
  const service = serviceLabels[serviceType];
  const isHotelOnly = serviceType === 'HOTEL';
  const tripType = isHotelOnly
    ? 'Estadía'
    : quote.tripType === 'ROUND_TRIP' || quote.returnDate
      ? 'Ida y vuelta'
      : 'Solo ida';
  const packageTypeLabels = {
    'paquetes-migratorios': 'Paquete migratorio',
    'paquetes-hotel-vuelos': 'Paquetes de hotel y vuelos',
    'paquetes-laborales': 'Paquetes con oferta laboral',
    'asistencias-viaje': 'Asistencias de viaje'
  };
  const packageTypeLabel = typeof quote.packageType === 'string' &&
    Object.prototype.hasOwnProperty.call(packageTypeLabels, quote.packageType)
    ? packageTypeLabels[quote.packageType]
    : '';
  return [
    { label: 'Ruta', value: quote.route },
    { label: 'Tipo de viaje', value: tripType },
    { label: isHotelOnly ? 'Fecha de ingreso' : 'Fecha de ida', value: formatQuoteDate(quote.travelDate) },
    ...(quote.returnDate
      ? [{ label: isHotelOnly ? 'Fecha de salida' : 'Fecha de regreso', value: formatQuoteDate(quote.returnDate) }]
      : []),
    { label: 'Adultos', value: String(Number(quote.adultCount) || 0) },
    { label: 'Niños', value: String(childCount) },
    ...(childCount > 0 && childAges
      ? [{ label: 'Edades de los niños', value: childAges }]
      : []),
    { label: 'Servicio solicitado', value: service },
    ...(quote.isPackage && packageTypeLabel
      ? [{ label: 'Tipo de paquete', value: packageTypeLabel }]
      : []),
    ...(quote.isPackage && typeof quote.packageName === 'string' && quote.packageName.trim()
      ? [{ label: 'Paquete de interés', value: quote.packageName.trim() }]
      : [])
  ].filter(detail => detail.value !== undefined && detail.value !== null && detail.value !== '');
}

const infoMailbox = 'info@wdtravelsas.com';
const packagesUrl = 'https://wdtravelsas.com/#packages-section';
const whatsappUrl = 'https://wa.me/573332688678';
const socialProfiles = [
  { name: 'Instagram', icon: 'instagram', color: '#9d2868', url: 'https://www.instagram.com/w.d.travel3/' },
  { name: 'TikTok', icon: 'tiktok', color: '#202332', url: 'https://www.tiktok.com/@wdtravel6' },
  { name: 'Facebook', icon: 'facebook', color: '#225bb2', url: 'https://www.facebook.com/people/WDTravel/61574445834395/' }
];
const office = 'Centro Comercial La Estación, Carrera 1 No. 36-38, local BP 05, Cali';

function buildCustomerConfirmation(quote) {
  const details = tripDetails(quote);
  const rows = details.filter(detail => detail.label !== 'Ruta').map(({ label, value }) => `
    <tr><th scope="row" align="left" style="width:45%;padding:9px 8px 9px 0;border-bottom:1px solid #dbe5ed;color:#496177;font-size:14px;font-weight:normal">${escapeHtml(label)}</th>
    <td style="padding:9px 0 9px 8px;border-bottom:1px solid #dbe5ed;color:#163751;font-size:15px;font-weight:bold;overflow-wrap:anywhere">${escapeHtml(value)}</td></tr>`).join('');
  const socialButtons = socialProfiles.map(({ name, icon, color, url }) => `
    <a href="${url}" style="display:inline-block;margin:0 4px 7px 0;padding:8px 10px;border-radius:6px;background-color:${color};color:#ffffff;font-size:13px;font-weight:bold;text-decoration:none;white-space:nowrap">
      <img src="cid:${icon}@wdtravelsas.com" width="18" height="18" alt="" style="vertical-align:middle;border:0">&nbsp;${name}</a>`).join('');
  const subject = 'Recibimos tu solicitud de cotización | WD Travel';
  const nextStep = 'Un asesor revisará los datos de tu viaje y te contactará con las opciones y los precios disponibles.';
  const text = [
    'Hola, ' + quote.firstName + '.', '', subject, nextStep, '',
    ...details.map(({ label, value }) => label + ': ' + value), '',
    'Ver paquetes disponibles: ' + packagesUrl,
    'Hablar con un asesor por WhatsApp: ' + whatsappUrl, '',
    'W.D Travel S.A.S. · NIT 901801265-0', office, infoMailbox,
    ...socialProfiles.map(({ name, url }) => name + ': ' + url)
  ].join('\n');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;background-color:#edf3f7;color:#163751;font:16px/1.5 Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#edf3f7"><tr><td align="center" style="padding:18px 8px">
  <!--[if mso]><table role="presentation" width="600" align="center"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#fff;border-radius:14px;overflow:hidden;text-align:left">
    <tr><td style="padding:18px 24px;background-color:#ffffff;border-top:5px solid #e8b740">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="cid:logo@wdtravelsas.com" alt="WD Travel" width="80" height="46" style="display:block;border:0"></td>
      <td style="padding-left:12px"><strong style="font-size:20px;color:#173964">W.D Travel</strong><br><span style="font-size:13px;color:#4d6376">Agencia de viajes · Cali, Colombia</span></td></tr></table>
    </td></tr>
    <tr><td style="padding:25px 24px;background-color:#173964;color:#ffffff">
      <p style="margin:0 0 7px;color:#ffdb7a;font-weight:bold">Hola, ${escapeHtml(quote.firstName)}.</p>
      <h1 style="margin:0;font-size:27px;line-height:1.2;color:#ffffff">Recibimos tu solicitud de cotización</h1>
      <p style="margin:12px 0 0;color:#edf4fa">${nextStep}</p>
    </td></tr>
    <tr><td style="padding:24px">
      <h2 style="margin:0 0 12px;color:#173964;font-size:20px">Resumen de tu viaje</h2>
      <div style="padding:12px 16px;background-color:#edf5fa;border-left:4px solid #e8b740;border-radius:4px">
        <span style="color:#496177;font-size:13px">${quote.serviceType === 'HOTEL' ? 'Destino' : 'Ruta solicitada'}</span><br>
        <strong style="font-size:18px;color:#173964;overflow-wrap:anywhere">${escapeHtml(quote.route)}</strong>
      </div>
      <table width="100%" cellpadding="0" cellspacing="0" aria-label="Datos del viaje" style="border-collapse:collapse;text-align:left;margin-top:8px">${rows}</table>
      <p style="margin:20px 0 8px"><a href="${packagesUrl}" style="display:inline-block;background-color:#f1c74f;color:#152e49;padding:12px 18px;border-radius:7px;text-decoration:none;font-weight:bold">Ver paquetes disponibles&nbsp; →</a></p>
      <p style="margin:12px 0 0;color:#496177;font-size:14px">¿Quieres ajustar algún dato? Responde a este correo o <a href="${whatsappUrl}" style="color:#195689;font-weight:bold">escríbenos por WhatsApp</a>.</p>
    </td></tr>
    <tr><td style="padding:18px 24px;background-color:#f4f7fa;border-top:1px solid #dbe5ed">
      <p style="margin:0 0 8px;font-size:15px;font-weight:bold;color:#173964">Encuéntranos en redes</p>${socialButtons}
      <p style="margin:12px 0 0;font-size:13px;color:#496177"><strong>W.D Travel S.A.S.</strong> · NIT 901801265-0<br>${office}<br>
      <a href="mailto:${infoMailbox}" style="color:#195689">${infoMailbox}</a> · <a href="${whatsappUrl}" style="color:#195689">+57 333 268 8678</a></p>
    </td></tr></table>
  <!--[if mso]></td></tr></table><![endif]-->
  </td></tr></table></body></html>`;
  return {
    from: { name: 'WD Travel', address: infoMailbox },
    replyTo: infoMailbox,
    to: { address: quote.email, name: '' },
    subject, text, html,
    attachments: [
      { filename: 'wd-travel.png', path: path.join(__dirname, 'src/assets/logo.png'), cid: 'logo@wdtravelsas.com' },
      ...socialProfiles.map(({ icon }) => ({
        filename: icon + '.png', path: path.join(__dirname, 'email-assets', icon + '.png'), cid: icon + '@wdtravelsas.com'
      }))
    ]
  };
}

module.exports = { escapeHtml, tripDetails, buildCustomerConfirmation };
