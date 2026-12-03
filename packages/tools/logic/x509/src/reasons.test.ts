// reasons.ts reads the English of messages.ts back into codes; this keeps the two in step: every builder and constant
// the tool can show under the field or among a certificate's warnings must still be recognised.
import * as M from './messages';
import { describeMessage, warningReason } from './reasons';
import { describe, expect, it } from 'vitest';

describe('describeMessage recognises the messages of messages.ts', () => {
  const constants: ReadonlyArray<[string, string]> = [
    [M.NO_CERTIFICATE, 'no-certificate'],
    [M.PRIVATE_KEY_BLOCK, 'private-key-block'],
    [M.PRIVATE_KEY_PASTED, 'private-key-pasted'],
    [M.PRIVATE_KEY_FILE, 'private-key-file'],
    [M.CSR, 'csr'],
    [M.TRUST_SETTINGS, 'trust-settings'],
    [M.DER_PUBLIC_KEY, 'der-public-key'],
    [M.DER_CRL, 'der-crl'],
    [M.DER_PKCS7, 'der-pkcs7'],
    [M.DER_PKCS12, 'der-pkcs12'],
    [M.COULD_NOT_READ, 'could-not-read'],
  ];

  it.each(constants)('%s', (text, code) => {
    expect(describeMessage(text).reason).toEqual({ code });
  });

  it('only the first N certificates / PEM blocks', () => {
    expect(describeMessage(M.ONLY_FIRST(20)).reason).toEqual({ code: 'only-first', count: 20 });
    expect(describeMessage(M.ONLY_FIRST_BLOCKS(50)).reason).toEqual({ code: 'only-first-blocks', count: 50 });
  });

  it('extra bytes, in the singular and the plural', () => {
    expect(describeMessage(M.extraBytes(1)).reason).toEqual({ code: 'extra-bytes', count: 1 });
    expect(describeMessage(M.extraBytes(2)).reason).toEqual({ code: 'extra-bytes', count: 2 });
  });

  it('the messages with a block label', () => {
    expect(describeMessage(M.skippedBlock('PUBLIC KEY')).reason).toEqual({
      code: 'skipped-block',
      label: 'PUBLIC KEY',
    });
    expect(describeMessage(M.noEndLine('CERTIFICATE')).reason).toEqual({ code: 'no-end-line', label: 'CERTIFICATE' });
    expect(describeMessage(M.emptyBlock('CERTIFICATE')).reason).toEqual({ code: 'empty-block', label: 'CERTIFICATE' });
    expect(describeMessage(M.wrongEnd('CERTIFICATE', 'X509 CRL')).reason).toEqual({
      code: 'wrong-end',
      label: 'CERTIFICATE',
      end: 'X509 CRL',
    });
  });

  it('not valid Base64, as input.ts builds it from notBase64', () => {
    const message = `${M.notBase64('CERTIFICATE')} Line 3, column 7: Invalid character.`;
    expect(describeMessage(message).reason).toEqual({
      code: 'not-base64',
      label: 'CERTIFICATE',
      line: 3,
      column: 7,
      detail: 'Invalid character',
    });
  });

  it('a message with its place', () => {
    const parts = describeMessage(`Line 12: ${M.emptyBlock('CERTIFICATE')}`);
    expect(parts.line).toBe(12);
    expect(parts.reason).toEqual({ code: 'empty-block', label: 'CERTIFICATE' });
  });
});

describe('warningReason recognises the warnings of messages.ts', () => {
  const constants: ReadonlyArray<[string, string]> = [
    [M.WARN_NEGATIVE_SERIAL, 'negative-serial'],
    [M.WARN_LONG_SERIAL, 'long-serial'],
    [M.WARN_ALGORITHMS_DIFFER, 'algorithms-differ'],
    [M.WARN_WEAK_SIGNATURE, 'weak-signature'],
    [M.WARN_WEAK_RSA, 'weak-rsa'],
  ];

  it.each(constants)('%s', (text, code) => {
    expect(warningReason(text)).toEqual({ code });
  });

  it('the warnings with a version, a name or a field', () => {
    expect(warningReason(M.warnExtensionsInV(2))).toEqual({ code: 'extensions-in-version', version: 2 });
    expect(warningReason(M.warnTwice('basicConstraints'))).toEqual({ code: 'twice', name: 'basicConstraints' });
    expect(warningReason(M.warnCriticalFalse('keyUsage'))).toEqual({ code: 'critical-false', name: 'keyUsage' });
    expect(warningReason(M.warnMalformedString('subject', 'invalid UTF-8'))).toEqual({
      code: 'malformed-string',
      field: 'subject',
      problem: 'invalid UTF-8',
    });
  });
});
