import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATUS_LABELS,
  buildRecordingFilename,
  computeAudioLevels,
  createLogEntry,
  formatClockTime,
  formatDurationSeconds,
  formatFileSizeKb,
  formatStopwatch,
  getControlAvailability,
  getInitialLogEntries,
  selectSupportedMimeType,
} from './recorderLogic';

test('initial log entries enforce zero-auto and zero-telemetry guarantees', () => {
  const fixedDate = new Date('2026-12-15T10:15:05');
  const entries = getInitialLogEntries(fixedDate);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].message, '0 AUTO. 1 clic = 1 action.');
  assert.equal(
    entries[1].message,
    'Aucun identifiant, aucun modèle, aucune localisation dans ce fichier.'
  );
  assert.equal(entries[0].time, '10:15:05');
});

test('control availability state machine matches manual 1-click rules', () => {
  const idle = getControlAvailability('IDLE');
  assert.deepEqual(idle, {
    canInit: true,
    canToggleRec: false,
    canKillAll: false,
    isRecording: false,
    recButtonLabel: '2. REC / STOP',
  });

  const ready = getControlAvailability('MIC_READY');
  assert.deepEqual(ready, {
    canInit: false,
    canToggleRec: true,
    canKillAll: true,
    isRecording: false,
    recButtonLabel: '2. REC / STOP',
  });

  const rec = getControlAvailability('RECORDING');
  assert.deepEqual(rec, {
    canInit: false,
    canToggleRec: true,
    canKillAll: true,
    isRecording: true,
    recButtonLabel: 'STOP ET SAUVEGARDE',
  });

  const stopped = getControlAvailability('STOPPED');
  assert.equal(stopped.canToggleRec, true);
  assert.equal(stopped.canKillAll, true);
  assert.equal(stopped.canInit, false);

  const killed = getControlAvailability('KILLED');
  assert.equal(killed.canInit, true);
  assert.equal(killed.canToggleRec, false);
  assert.equal(killed.canKillAll, false);

  const err = getControlAvailability('ERROR');
  assert.equal(err.canInit, true);
  assert.equal(err.canToggleRec, false);
  assert.equal(err.canKillAll, false);
});

test('MIME type negotiation prefers opus webm and falls back cleanly', () => {
  assert.equal(
    selectSupportedMimeType((m) => m === 'audio/webm;codecs=opus'),
    'audio/webm;codecs=opus'
  );
  assert.equal(
    selectSupportedMimeType((m) => m === 'audio/webm'),
    'audio/webm'
  );
  assert.equal(
    selectSupportedMimeType(() => false),
    'audio/webm'
  );
  assert.equal(selectSupportedMimeType(undefined), 'audio/webm');
});

test('formatters produce deterministic French units and filenames', () => {
  assert.equal(buildRecordingFilename(1700000000000), 'IA22_REC_1700000000000.webm');
  assert.equal(formatDurationSeconds(0), '0.0s');
  assert.equal(formatDurationSeconds(4260), '4.3s');
  assert.equal(formatDurationSeconds(-50), '0.0s');
  assert.equal(formatStopwatch(0), '00:00.0');
  assert.equal(formatStopwatch(65432), '01:05.4');
  assert.equal(formatFileSizeKb(2048), '2.0 Ko');
  assert.equal(formatFileSizeKb(1536), '1.5 Ko');
  assert.equal(formatClockTime(new Date('2026-01-01T04:07:09')), '04:07:09');
});

test('computeAudioLevels calculates silence and full-scale signals accurately', () => {
  const empty = computeAudioLevels(new Uint8Array([]));
  assert.deepEqual(empty, { peak: 0, rms: 0, db: -60 });

  const silence = computeAudioLevels(new Uint8Array([128, 128, 128, 128]));
  assert.equal(silence.peak, 0);
  assert.equal(silence.rms, 0);
  assert.equal(silence.db, -60);

  const square = computeAudioLevels(new Uint8Array([0, 255, 0, 255]));
  assert.ok(square.peak >= 0.99);
  assert.ok(square.rms >= 0.99);
  assert.ok(square.db <= 0 && square.db > -1);
});

test('status labels match French hardware console specifications', () => {
  assert.equal(STATUS_LABELS.IDLE, 'EN ATTENTE');
  assert.equal(STATUS_LABELS.MIC_READY, 'MICRO ACTIF — PAS DE REC');
  assert.equal(STATUS_LABELS.RECORDING, '● REC EN COURS');
  assert.equal(STATUS_LABELS.STOPPED, 'REC ARRÊTÉ');
  assert.equal(STATUS_LABELS.KILLED, 'TOUT COUPÉ');

  const log = createLogEntry('Test manuel', 'success', new Date('2026-01-01T12:00:00'));
  assert.equal(log.message, 'Test manuel');
  assert.equal(log.tone, 'success');
  assert.equal(log.time, '12:00:00');
});
