import { createHash } from 'node:crypto';

export const assignmentDocHash = (invoiceId: string, supplier: string, faceValue: string): string =>
  createHash('sha256').update(`ASSIGNMENT:${invoiceId}:${supplier}:${faceValue}`).digest('hex');

export const noticeDocHash = (invoiceId: string, debtor: string, collectionAccount: string): string =>
  createHash('sha256').update(`NOTICE:${invoiceId}:${debtor}:${collectionAccount}`).digest('hex');

export const acceptOfferMessage = (invoiceId: string, assignmentHash: string, quoteHash: string): string =>
  `ACCEPT_OFFER:${invoiceId}:${assignmentHash}:${quoteHash}`;

export function acceptOfferMessageToSign(
  invoiceId: string,
  assignmentHash: string,
  quoteHash: string,
): { raw: string; sha256Hex: string } {
  const raw = acceptOfferMessage(invoiceId, assignmentHash, quoteHash);
  const sha256Hex = createHash('sha256').update(raw).digest('hex');
  return { raw, sha256Hex };
}
