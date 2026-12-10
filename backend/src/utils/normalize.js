/**
 * Input normalization shared by validators.
 * The Python search service applies the same landline rules (services/normalizer.py).
 */

const SEPARATORS = /[\s\-().\/]/g;

/** "044-2536 1234" -> "04425361234". Returns null if anything other than digits remains. */
function normalizeLandline(input) {
  if (input === undefined || input === null) return null;
  let value = String(input).trim().replace(SEPARATORS, '');
  if (value.startsWith('+')) value = value.slice(1);
  if (!/^\d+$/.test(value)) return null;
  return value;
}

function isValidLandline(value) {
  return typeof value === 'string' && /^\d{6,15}$/.test(value);
}

/** Indian mobile: accepts +91 / 91 / 0 prefixes, returns the 10-digit number or null. */
function normalizeMobile(input) {
  if (input === undefined || input === null) return null;
  let value = String(input).trim().replace(SEPARATORS, '');
  if (value.startsWith('+')) value = value.slice(1);
  if (!/^\d+$/.test(value)) return null;
  if (value.length === 12 && value.startsWith('91')) value = value.slice(2);
  else if (value.length === 11 && value.startsWith('0')) value = value.slice(1);
  return /^[6-9]\d{9}$/.test(value) ? value : null;
}

/** Strip ASCII control characters (keeps newlines/tabs) and trim. */
function cleanText(input) {
  return String(input ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

function maskMobile(mobile) {
  return mobile ? `******${String(mobile).slice(-4)}` : '';
}

module.exports = { normalizeLandline, isValidLandline, normalizeMobile, cleanText, maskMobile };
