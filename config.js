// PulmoRecords κινητό - config.js (shell 1.4, night 07->08/12/2026). Google Drive «Ενημέρωση» - EMPTY = switched off (manual file
//   picker only, as before). Fill in once, after the Google setup of docs\guide-google-drive-setup.md, then upload this file.
//   These are PUBLIC identifiers (they are visible to anyone who opens the app), restricted in Google Cloud to the origin
//   https://alexandros2020med.github.io and to the Drive / Picker APIs. Never put a password or a «client secret» here.
window.PRM_CONFIG = {
  GOOGLE_CLIENT_ID: '',            // e.g. '123456789012-abc123….apps.googleusercontent.com'
  PICKER_API_KEY: '',              // e.g. 'AIzaSy…' (empty = read-only search by name instead of the Picker)
  FILE: 'pulmorecords.prm',
  FOLDER: 'PulmoRecords κινητό'
};
