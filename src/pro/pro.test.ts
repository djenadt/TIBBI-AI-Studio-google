import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeShare, encodeShare, extractToken, generateAccessCode, openVault, sealVault, ShareDecodeError } from '../shared/shareCodec';
import { addDays, ageLabel, allergyAlerts, ordonnanceText } from './clinical';
import { buildDemoData, DEMO_SHARED_PATIENT } from './demoData';

test('share round-trip with a normalized code', async () => {
  const code = generateAccessCode();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  const token = await encodeShare('P', DEMO_SHARED_PATIENT, code, 60_000);
  const env = await decodeShare<typeof DEMO_SHARED_PATIENT>(`Lien : ${token} merci`, code.toLowerCase().replace('-', ' '), 'P');
  assert.equal(env.data.fullName, DEMO_SHARED_PATIENT.fullName);
  assert.deepEqual(env.data.allergies, ['Sulfamides']);
});

test('share rejects wrong code, expired token and wrong kind', async () => {
  const token = await encodeShare('R', { a: 1 }, 'ABCD-EFGH', 1000, 0);
  await assert.rejects(decodeShare(token, 'ABCD-EFGJ', undefined, 10), (e) => e instanceof ShareDecodeError && e.reason === 'code');
  await assert.rejects(decodeShare(token, 'ABCD-EFGH', undefined, 5000), (e) => e instanceof ShareDecodeError && e.reason === 'expired');
  await assert.rejects(decodeShare(token, 'ABCD-EFGH', 'P', 10), (e) => e instanceof ShareDecodeError && e.reason === 'kind');
  assert.equal(extractToken('rien ici'), null);
});

test('vault seals and opens only with the right PIN', async () => {
  const v = await sealVault('{"x":1}', '1234');
  assert.equal(await openVault(v, '1234'), '{"x":1}');
  await assert.rejects(openVault(v, '9999'));
});

test('age labels', () => {
  assert.equal(ageLabel('1990-06-15', '2026-06-14'), '35 ans');
  assert.equal(ageLabel('1990-06-15', '2026-06-15'), '36 ans');
  assert.equal(ageLabel('2025-06-01', '2026-12-04'), '18 mois');
  assert.equal(ageLabel('2026-11-20', '2026-12-04'), '2 sem.');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
});

test('allergy alerts catch drug families, ignore unrelated drugs', () => {
  assert.equal(allergyAlerts('Augmentin 1 g', ['Pénicilline'])[0].family, 'Pénicillines');
  assert.equal(allergyAlerts('Voltarène 50', ['AINS'])[0].family, 'AINS / aspirine');
  assert.equal(allergyAlerts('Bactrim forte', ['Sulfamides']).length, 1);
  assert.equal(allergyAlerts('Paracétamol 1 g', ['Pénicilline', 'AINS']).length, 0);
  assert.equal(allergyAlerts('Am', ['Pénicilline']).length, 0);
});

test('ordonnance text lists only filled lines', () => {
  const d = buildDemoData('2026-12-04');
  const txt = ordonnanceText(d.doctor, d.patients[0], {
    date: '2026-12-04',
    prescription: [
      { drug: 'Metformine 850 mg', dosage: '1 cp x2/j', duration: '3 mois', instructions: '' },
      { drug: '  ', dosage: '', duration: '', instructions: '' },
    ],
  });
  assert.match(txt, /ORDONNANCE/);
  assert.match(txt, /1\. Metformine 850 mg\n {3}1 cp x2\/j — pendant 3 mois/);
  assert.doesNotMatch(txt, /2\./);
  assert.match(txt, /Mohamed Saidi \(68 ans\)/);
});
