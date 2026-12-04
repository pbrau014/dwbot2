const SIGNED_UPDATE_FORMATS = new Set(['signed_file','signed_text']);
const SIGNED_UPDATE_LOCATIONS = new Set(['public_information_channel','admin_download_manual_share']);
const DEFAULT_SIGNED_UPDATE_FORMATS = Object.freeze(['signed_file','signed_text']);

export function createApplicationPreferencesRepository({ db }) {
  const select = db.prepare(`SELECT revision, default_timezone AS timezone,
    default_discord_publication AS publish, default_participant_reader AS reader, start_with_windows AS startWithWindows,
    default_signed_update_formats AS signedUpdateFormatsJson,
    default_signed_update_publish_location AS signedUpdatePublishLocation
    FROM application_preferences WHERE singleton=1`);
  const save = db.prepare(`INSERT INTO application_preferences(singleton, revision, default_timezone, default_discord_publication, default_participant_reader, start_with_windows,
      default_signed_update_formats,default_signed_update_publish_location)
    VALUES(1, 1, ?, ?, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET
    default_timezone=excluded.default_timezone, default_discord_publication=excluded.default_discord_publication,
    default_participant_reader=excluded.default_participant_reader, start_with_windows=excluded.start_with_windows,
    default_signed_update_formats=excluded.default_signed_update_formats,
    default_signed_update_publish_location=excluded.default_signed_update_publish_location,
    revision=application_preferences.revision+1`);

  function read() {
    const row = select.get();
    if (!row) return Object.freeze({ revision: 0, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      publish: true, reader: true, startWithWindows: false, signedUpdateFormats: DEFAULT_SIGNED_UPDATE_FORMATS,
      signedUpdatePublishLocation:'public_information_channel' });
    let signedUpdateFormats=DEFAULT_SIGNED_UPDATE_FORMATS;
    try {
      const parsed=JSON.parse(row.signedUpdateFormatsJson);
      if(Array.isArray(parsed)&&parsed.length>0&&parsed.every(value=>SIGNED_UPDATE_FORMATS.has(value))&&new Set(parsed).size===parsed.length)
        signedUpdateFormats=Object.freeze(parsed);
    } catch {}
    return Object.freeze({ revision:row.revision,timezone:row.timezone,publish:row.publish===1,reader:row.reader===1,
      startWithWindows:row.startWithWindows===1,signedUpdateFormats,
      signedUpdatePublishLocation:SIGNED_UPDATE_LOCATIONS.has(row.signedUpdatePublishLocation)?row.signedUpdatePublishLocation:'public_information_channel' });
  }

  function savePreferences({ timezone, publish, reader, startWithWindows, signedUpdateFormats, signedUpdatePublishLocation }, revision) {
    if (typeof timezone !== 'string' || timezone.length > 100 || !timezone.trim()) throw new RangeError('Choose a valid time zone.');
    if (typeof publish !== 'boolean' || typeof reader !== 'boolean' || typeof startWithWindows !== 'boolean') throw new TypeError('Application defaults must be boolean values.');
    if (!Array.isArray(signedUpdateFormats) || signedUpdateFormats.length<1 || signedUpdateFormats.length>2 ||
        signedUpdateFormats.some(value=>!SIGNED_UPDATE_FORMATS.has(value)) || new Set(signedUpdateFormats).size!==signedUpdateFormats.length ||
        !SIGNED_UPDATE_LOCATIONS.has(signedUpdatePublishLocation)) throw new TypeError('Signed update defaults are invalid.');
    const canonical = new Intl.DateTimeFormat('en', { timeZone: timezone }).resolvedOptions().timeZone;
    const canonicalFormats=JSON.stringify([...signedUpdateFormats].sort());
    db.exec('BEGIN IMMEDIATE');
    try {
      const current = read();
      if (current.revision !== revision) throw Object.assign(new Error('Application settings changed. Reload the current settings.'), { status: 409 });
      const currentFormats=JSON.stringify([...current.signedUpdateFormats].sort());
      if (!revision || current.timezone !== canonical || current.publish !== publish || current.reader !== reader || current.startWithWindows !== startWithWindows ||
          currentFormats!==canonicalFormats || current.signedUpdatePublishLocation!==signedUpdatePublishLocation) {
        save.run(canonical, publish ? 1 : 0, reader ? 1 : 0, startWithWindows ? 1 : 0, canonicalFormats, signedUpdatePublishLocation);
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
