// De kaartbestanden zelf: sluiten de provincies op elkaar aan en kloppen buren, namen, hoofdsteden, rivieren, zeeroutes en de tabel van oud naar nieuw? (zonder browser)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { controle } = require('../tools/kaart/controle.js');

test('kaartdata: Europa heeft rond de duizend provincies en alles sluit', () => {
  const r = controle('europe');
  assert.deepEqual(r.fout, []); assert.ok(r.provincies >= 850 && r.provincies <= 1100, 'aantal provincies: ' + r.provincies); assert.ok(r.ruw <= 1.4e6, 'bestand niet te groot: ' + r.ruw);
});

test('kaartdata: de wereld heeft ruim tweeduizend provincies en alles sluit', () => {
  const r = controle('world');
  assert.deepEqual(r.fout, []); assert.ok(r.provincies >= 2200 && r.provincies <= 2600, 'aantal provincies: ' + r.provincies); assert.ok(r.ruw <= 3e6, 'bestand niet te groot: ' + r.ruw);
});
