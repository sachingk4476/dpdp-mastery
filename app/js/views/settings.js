import { C } from '../content.js';
import { h, mount, setTitle, fmtDate } from '../ui.js';
import { exportBackup, importBackup, storageStatus, get } from '../store.js';
import * as PP from '../privatepack.js';

export async function render() {
  setTitle('Settings', true);
  const st = storageStatus();
  const persistLine = h('p', null, 'Checking…');
  const swLine = h('p', null, 'Checking…');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const restoreInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden', 'aria-label': 'Choose backup file' });
  const restoreMsg = h('p', { class: 'small', role: 'status' });
  restoreInput.addEventListener('change', async () => {
    const f = restoreInput.files[0]; if (!f) return;
    try { await importBackup(f); restoreMsg.textContent = 'Progress restored.'; } catch (e) { restoreMsg.textContent = e.message; }
    restoreInput.value = '';
  });

  // Private pack controls
  const packBox = h('div');
  const drawPack = async () => {
    const has = await PP.hasPack();
    const info = await PP.packInfo();
    const fileIn = h('input', { type: 'file', accept: '.pack,application/octet-stream,application/json', 'aria-label': 'Choose private pack file' });
    const pass = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Passphrase (at least 14 characters)', 'aria-label': 'Passphrase' });
    const msg = h('p', { class: 'small', role: 'status' });
    const notesIn = h('input', { type: 'file', accept: '.json', class: 'hidden', 'aria-label': 'Choose notes backup' });
    notesIn.addEventListener('change', async () => { try { const n = await PP.importNotesBackup(notesIn.files[0]); msg.textContent = `${n} encrypted notes restored. Unlock the pack to read them.`; } catch (e) { msg.textContent = e.message; } });
    packBox.replaceChildren(
      h('p', null, has ? `A private pack is stored on this device (encrypted)${info ? `: ${info.title}${info.version ? ' v' + info.version : ''}, loaded ${fmtDate(info.loaded.slice(0, 10))}` : ''}. ${PP.isUnlocked() ? 'Unlocked for this session.' : 'Locked.'}` : 'No private pack on this device. The app shows public content only.'),
      h('label', { class: 'small' }, has ? 'Load a newer pack (replaces the old one; progress is kept)' : 'Load private pack'), fileIn, pass,
      h('div', { class: 'btnrow' },
        h('button', { class: 'btn primary', onclick: async () => {
          const f = fileIn.files[0]; if (!f) { msg.textContent = 'Choose the pack file first.'; return; }
          msg.textContent = 'Decrypting on this device…';
          try { await PP.loadPackFile(f, pass.value); pass.value = ''; msg.textContent = 'Private pack loaded.'; drawPack(); } catch (e) { msg.textContent = e.message; }
        } }, 'Load private pack'),
        has && !PP.isUnlocked() ? h('button', { class: 'btn', onclick: () => PP.promptUnlock(drawPack) }, 'Unlock') : null,
        has ? h('button', { class: 'btn danger', onclick: async () => { if (!confirmBox.checked) { msg.textContent = 'Tick the box to confirm removal.'; return; } await PP.removePack(); msg.textContent = 'Private pack and its notes removed from this device.'; drawPack(); } }, 'Remove private pack') : null),
      has ? h('label', { class: 'check' }, confirmBox, 'I understand this deletes the pack and my private notes from this device.') : null,
      PP.isUnlocked() ? h('div', { class: 'btnrow' }, h('button', { class: 'btn', onclick: () => PP.exportNotesBackup() }, 'Back up private notes (encrypted)'), h('button', { class: 'btn', onclick: () => notesIn.click() }, 'Restore private notes'), h('a', { class: 'btn', href: '#/private' }, 'Open private content')) : null,
      notesIn, msg);
  };
  const confirmBox = h('input', { type: 'checkbox' });

  mount(
    h('h2', null, 'Settings'),
    h('div', { class: 'card' }, h('h3', null, 'Install and offline use'),
      h('p', null, isStandalone ? 'You are using the installed app.' : 'Install the app first, then do all study inside the installed app. On iPhone and iPad the installed app keeps its storage separate from Safari: progress made in Safari does not appear in the installed app.'),
      !isStandalone ? h('p', { class: 'small muted' }, 'iPhone or iPad: open the link in Safari, tap Share, then “Add to Home Screen”, then open DPDP Mastery from the home screen.') : null,
      swLine, persistLine),
    h('div', { class: 'card' }, h('h3', null, 'Back up and restore progress'),
      h('p', null, 'Progress is saved on this device only. Download a backup now and then, so that clearing browser storage cannot erase it. Private notes are not in this backup; they have their own encrypted backup.'),
      !st.ok ? h('p', { class: 'feedback no' }, `Progress could not be saved on this device: ${st.error}`) : null,
      h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: () => exportBackup() }, 'Back up progress'), h('button', { class: 'btn', onclick: () => restoreInput.click() }, 'Restore progress')),
      restoreInput, restoreMsg,
      h('p', { class: 'small muted' }, `Saved since ${fmtDate(get().created.slice(0, 10))}${get().updated ? `, last change ${(() => { const d = new Date(get().updated); return `${fmtDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)} at ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; })()}` : ''}.`)),
    h('div', { class: 'card' }, h('h3', null, 'Private pack'), h('p', { class: 'small muted' }, 'Choose the pack file from Files and enter its passphrase. Decryption happens on this device; nothing is sent anywhere.'), packBox),
    h('div', { class: 'card' }, h('h3', null, 'About'),
      h('p', null, `Law checked on ${fmtDate(C.meta.lawCheckedOn)}. App version ${C.meta.appVersion}.`),
      h('p', null, 'Sources: DPDP Act, 2023 (as amended by S.O. 5458(E), 6 October 2026); DPDP Rules, 2025 (G.S.R. 846(E), as corrected by G.S.R. 892(E)); commencement notification G.S.R. 843(E).'),
      h('p', null, 'Personal study aid. Not legal advice. All scenarios, organisations and drafts in this app are fictional.'))
  );
  drawPack();

  try {
    if (navigator.storage?.persisted) {
      let p = await navigator.storage.persisted();
      if (!p && navigator.storage.persist) p = await navigator.storage.persist();
      persistLine.textContent = p ? 'Persistent storage: granted. The browser should not clear this app’s data on its own.' : 'Persistent storage: not granted by this device. Back up progress regularly.';
    } else persistLine.textContent = 'Persistent storage: not supported by this browser. Back up progress regularly.';
  } catch { persistLine.textContent = 'Persistent storage: could not be checked.'; }
  const s = window.__swStatus;
  swLine.textContent = !('serviceWorker' in navigator) ? 'Offline use: not supported by this browser.' : s?.complete ? `Offline use: ready (${s.total} files stored, version ${s.version}).` : s ? `Offline use: storing files (${s.cached} of ${s.total}).` : 'Offline use: setting up. Keep the app open with internet for a minute.';
}
