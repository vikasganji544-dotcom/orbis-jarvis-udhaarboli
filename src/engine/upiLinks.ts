import type { Customer } from './seedCustomers';

export function buildUpiLink(amount: number, upiId = 'sharmakirana@upi', shopName = 'Sharma Kirana'): string {
  const params = new URLSearchParams({
    pa: upiId,
    pn: shopName,
    am: String(Math.round(amount)),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppReminderText(customer: Customer, upiLink: string): string {
  return (
    `Namaste ${customer.name} ji,\n` +
    `Sharma Kirana par aapka ₹${customer.balanceDue.toLocaleString('en-IN')} udhaar baaki hai.\n` +
    `Kripya UPI se payment kar dein:\n${upiLink}\n` +
    `Dhanyavaad!`
  );
}

export function buildWhatsAppWebUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
