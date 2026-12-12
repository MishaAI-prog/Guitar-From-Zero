// Перевірка читання Guitar Pro 7/8 (.gp): складаємо маленький файл так, як його зберігає Guitar Pro (zip + score.gpif).
const S = require('../engine/song.js'), zlib = require('zlib'), assert = require('assert');

function zip(name, text) {
  const data = Buffer.from(text, 'utf8'), comp = zlib.deflateRawSync(data), nm = Buffer.from(name);
  const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(data.length, 22); loc.writeUInt16LE(nm.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(nm.length, 28); cen.writeUInt32LE(0, 42);
  const body = Buffer.concat([loc, nm, comp]), cd = Buffer.concat([cen, nm]);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(body.length, 16);
  return new Uint8Array(Buffer.concat([body, cd, end]));
}
const note = (id, s, f, tie) => `<Note id="${id}">${tie ? '<Tie origin="false" destination="true" />' : ''}<Properties><Property name="String"><String>${s}</String></Property><Property name="Fret"><Fret>${f}</Fret></Property></Properties></Note>`;
const gpif = `<?xml version="1.0" encoding="utf-8"?><GPIF><GPVersion>7</GPVersion>
<MasterTrack><Tracks>0 1</Tracks><Automations><Automation><Type>Tempo</Type><Linear>false</Linear><Bar>0</Bar><Position>0</Position><Visible>true</Visible><Value>90 2</Value></Automation></Automations></MasterTrack>
<Tracks><Track id="0"><Name><![CDATA[Lead guitar]]></Name><InstrumentSet><Name>Electric Guitar</Name><Type>electricGuitar</Type></InstrumentSet><Staves><Staff><Properties><Property name="CapoFret"><Fret>0</Fret></Property><Property name="Tuning"><Pitches>40 45 50 55 59 64</Pitches></Property></Properties></Staff></Staves></Track>
<Track id="1"><Name><![CDATA[Drums]]></Name><InstrumentSet><Name>Drums</Name><Type>drumKit</Type></InstrumentSet></Track></Tracks>
<MasterBars><MasterBar><Time>4/4</Time><Bars>0 2</Bars></MasterBar><MasterBar><Time>4/4</Time><Bars>1 2</Bars></MasterBar></MasterBars>
<Bars><Bar id="0"><Voices>0 -1 -1 -1</Voices></Bar><Bar id="1"><Voices>1 -1 -1 -1</Voices></Bar><Bar id="2"><Voices>2 -1 -1 -1</Voices></Bar></Bars>
<Voices><Voice id="0"><Beats>0 1 2</Beats></Voice><Voice id="1"><Beats>3 4 5 6 7</Beats></Voice><Voice id="2"><Beats>8</Beats></Voice></Voices>
<Beats><Beat id="0"><Rhythm ref="0" /><Notes>0</Notes></Beat><Beat id="1"><Rhythm ref="0" /><Notes>1 2</Notes></Beat><Beat id="2"><Rhythm ref="1" /></Beat>
<Beat id="3"><Rhythm ref="2" /><Notes>3</Notes></Beat><Beat id="4"><Rhythm ref="3" /><Notes>4</Notes></Beat><Beat id="5"><Rhythm ref="4" /><Notes>5</Notes></Beat><Beat id="6"><GraceNotes>BeforeBeat</GraceNotes><Rhythm ref="3" /><Notes>6</Notes></Beat><Beat id="7"><Rhythm ref="1" /><Notes>7</Notes></Beat>
<Beat id="8"><Rhythm ref="1" /><Notes>8</Notes></Beat></Beats>
<Notes>${note(0, 5, 0)}${note(1, 5, 1)}${note(2, 0, 3)}${note(3, 5, 3)}${note(4, 5, 3, true)}${note(5, 4, 1)}${note(6, 4, 0)}${note(7, 2, 2)}${note(8, 0, 0)}</Notes>
<Rhythms><Rhythm id="0"><NoteValue>Quarter</NoteValue></Rhythm><Rhythm id="1"><NoteValue>Half</NoteValue></Rhythm><Rhythm id="2"><NoteValue>Quarter</NoteValue><AugmentationDot count="1" /></Rhythm><Rhythm id="3"><NoteValue>Eighth</NoteValue></Rhythm><Rhythm id="4"><NoteValue>Eighth</NoteValue><PrimaryTuplet num="3" den="2" /></Rhythm></Rhythms>
</GPIF>`;

(async () => {
  const tr = await S.parseGp(zip('Content/score.gpif', gpif));
  assert.strictEqual(tr.length, 1, 'барабани пропущено');
  assert.strictEqual(tr[0].name, 'Lead guitar');
  const q = 60 / 90, got = tr[0].notes.map(n => [n.m, +(n.t / q).toFixed(3)]);
  // такт 1: E4, потім F4 разом з G2, пауза; такт 2 (з 4-ї долі): G4 з крапкою, зв'язана нота пропущена, C4 тріоль, форшлаг пропущено, E3 половинна
  assert.deepStrictEqual(got, [[64, 0], [65, 1], [43, 1], [67, 4], [60, 6], [52, 6.333]]);
  await assert.rejects(S.parseGp(new Uint8Array([...Buffer.from('\x18FICHIER GUITAR PRO v5.00'), 0, 0, 0, 0, 0, 0, 0])), /старий формат/);
  await assert.rejects(S.parseGp(new Uint8Array([...Buffer.from('BCFZ'), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28])), /\.gpx/);
  await assert.rejects(S.parseGp(new Uint8Array(40)), /не файл Guitar Pro/);
  // далі - як MIDI: мелодія розкладається на струни й лади
  const ar = S.arrange(S.melody(tr[0].notes), 12);
  assert.strictEqual(ar.notes.length, ar.times.length);
  console.log('OK: Guitar Pro .gp - доріжки, темп, ритм, зв\'язані ноти, старі формати');
})().catch(e => { console.error(e); process.exit(1); });
