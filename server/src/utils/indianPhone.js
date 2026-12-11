export function normalizeIndianMobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const national = digits.length === 12 && digits.startsWith('91')
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0')
      ? digits.slice(1)
      : digits;
  return /^[6-9]\d{9}$/.test(national) ? national : null;
}

export function formatIndianMobile(value) {
  const national = normalizeIndianMobile(value);
  return national ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : null;
}
