import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  generateSiteActivationCode,
  verifySiteActivationCode,
  verifyPaystackWebhookSignature,
  verifyKorapayWebhookSignature,
} from '@/lib/billing';

describe('Pro Monetization & Activation Security', () => {
  it('generates and verifies deterministic per-site Pro activation codes', () => {
    const code = generateSiteActivationCode('site_abc123', 'test-secret');
    expect(code).toMatch(/^PRO-[A-F0-9]{8}$/);
    expect(verifySiteActivationCode('site_abc123', code, 'test-secret')).toBe(true);
    expect(verifySiteActivationCode('site_other', code, 'test-secret')).toBe(false);
    expect(verifySiteActivationCode('site_abc123', 'PRO-00000000', 'test-secret')).toBe(false);
  });

  it('verifies Paystack HMAC-SHA512 webhook signatures accurately', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'cz_123' } });
    const sig = createHmac('sha512', 'sk_test_secret').update(body).digest('hex');
    expect(verifyPaystackWebhookSignature(body, sig, 'sk_test_secret')).toBe(true);
    expect(verifyPaystackWebhookSignature(body, 'bad_signature', 'sk_test_secret')).toBe(false);
  });

  it('verifies KoraPay HMAC-SHA256 webhook signatures over payload.data accurately', () => {
    const dataObj = { reference: 'czk_12345', amount: 30000, currency: 'NGN', status: 'success' };
    const sig = createHmac('sha256', 'sk_test_kora').update(JSON.stringify(dataObj)).digest('hex');
    expect(verifyKorapayWebhookSignature(dataObj, sig, 'sk_test_kora')).toBe(true);
    expect(verifyKorapayWebhookSignature(dataObj, sig.toUpperCase(), 'sk_test_kora')).toBe(true);
    expect(verifyKorapayWebhookSignature({ ...dataObj, amount: 100 }, sig, 'sk_test_kora')).toBe(false);
    expect(verifyKorapayWebhookSignature(dataObj, 'bad_sig', 'sk_test_kora')).toBe(false);
  });
});
