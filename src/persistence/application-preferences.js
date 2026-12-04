export function createApplicationPreferencesRepository({ db }) {
  const select = db.prepare(`SELECT revision, default_timezone AS timezone,
    default_discord_publication AS publish, default_participant_reader AS reader, start_with_windows AS startWithWindows
    FROM application_preferences WHERE singleton=1`);
  const save = db.prepare(`INSERT INTO application_preferences(singleton, revision, default_timezone, default_discord_publication, default_participant_reader, start_with_windows)
    VALUES(1, 1, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET
    default_timezone=excluded.default_timezone, default_discord_publication=excluded.default_discord_publication,
    default_participant_reader=excluded.default_participant_reader, start_with_windows=excluded.start_with_windows,
    revision=application_preferences.revision+1`);

  function read() {
    const row = select.get();
    return row ? Object.freeze({ ...row, publish: row.publish === 1, reader: row.reader === 1, startWithWindows: row.startWithWindows === 1 })
      : Object.freeze({ revision: 0, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', publish: true, reader: true, startWithWindows: false });
  }

  function savePreferences({ timezone, publish, reader, startWithWindows }, revision) {
    if (typeof timezone !== 'string' || timezone.length > 100 || !timezone.trim()) throw new RangeError('Choose a valid time zone.');
    if (typeof publish !== 'boolean' || typeof reader !== 'boolean' || typeof startWithWindows !== 'boolean') throw new TypeError('Application defaults must be boolean values.');
    const canonical = new Intl.DateTimeFormat('en', { timeZone: timezone }).resolvedOptions().timeZone;
    db.exec('BEGIN IMMEDIATE');
    try {
      const current = read();
      if (current.revision !== revision) throw Object.assign(new Error('Application settings changed. Reload the current settings.'), { status: 409 });
      if (!revision || current.timezone !== canonical || current.publish !== publish || current.reader !== reader || current.startWithWindows !== startWithWindows) {
        save.run(canonical, publish ? 1 : 0, reader ? 1 : 0, startWithWindows ? 1 : 0);
      }
      const result = read();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  return Object.freeze({ read, save: savePreferences });
}
