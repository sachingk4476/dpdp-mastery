# Adding private content

Private content never goes to GitHub. It reaches your iPad only as one encrypted file, the private pack, which you load into the installed app yourself.

## The one command (run it on your laptop)

```
cd "D:\Sachin\thecrux-bootcamp\research_activities\Learning Applications\DPDP"
node tools/build_private_pack.mjs
```

- It reads every `.json` file in `private/content/`.
- It asks for a passphrase twice, with typing hidden. Use at least 14 characters. The passphrase is never saved, printed or logged.
- It writes `private/dpdp-private.pack`. This file is encrypted with AES-256-GCM, using a key from PBKDF2-SHA-256 (600,000 iterations, random salt and nonce).

## Load it on the iPad

1. Copy `private/dpdp-private.pack` to the iPad: AirDrop to Files, or a private cloud folder. Do not email it.
2. Open DPDP Mastery from the Home Screen and go to **Settings → Private pack**.
3. Choose the file, enter the passphrase, and tap **Load private pack**.
4. The app asks for the passphrase each time it is opened from closed. Decrypted content stays in memory only.
5. To load a newer pack, use the same control. The new pack replaces the old one, and your progress is kept.
6. **Remove private pack** deletes the pack and your private notes from the device.
7. Private notes are encrypted on the device and are left out of the ordinary progress backup. Use **Back up private notes (encrypted)** for a separate backup.

## Why the samples are not in the pack yet

- Every sample in `deliverables/` was checked for client names, personal details, system addresses and traceable security weaknesses.
- Each file still contained at least one of these, so each one was held back under the confidentiality rules.
- The exact locations are recorded in `private/exclusions.json`, and `private/file-map.json` maps the file IDs to file names. Both stay on your laptop.

To use a sample:

1. Remove every client name, logo, person's name, email, phone number, system address and client-specific weakness, including the cover, contact and closing slides.
2. Check that your firm permits the file to be used with this tool and kept on your personal iPad.
3. Write the material into `private/content/` in the format below.
4. Run the command above.

## Format of `private/content/*.json`

Every file is merged; lists are joined. All fields are optional. Text is shown as plain text (`**bold**` is allowed) and is never run as code.

```json
{
  "title": "Private pack",
  "version": "2",
  "inventory":   [{"label": "Sample 1", "type": "Gap report", "phase": "Assess", "reader": "Steering committee", "law": "s. 8(5), Rule 6"}],
  "reviews":     [{"id": "rv-1", "deliverable": "d-gap", "title": "Sample 1 review", "summary": "…",
                   "sections": [{"heading": "Executive summary", "what": "What to look at",
                                 "points": [{"severity": "Major", "tag": "Practice", "issue": "…", "evidence": "…", "fix": "…", "cite": ["s8.5"]}]}]}],
  "lessons":     [{"title": "…", "text": "…", "tag": "Practice"}],
  "cards":       [{"id": "p1", "front": "…", "back": "…", "topic": "d-gap", "day": 9}],
  "standardList":[{"item": "…", "note": "…", "matches": ["d-gap"], "hasSample": true}]
}
```

- `deliverable` and `matches` use the public deliverable IDs: d-charter, d-applicability, d-inventory, d-flows, d-appassess, d-gap, d-risk, d-roadmap, d-governance, d-notice, d-processor, d-dpia, d-security, d-retention, d-breach, d-rights, d-training, d-steerco.
- `cite` uses the app's citation IDs, for example `s8.6`, `r7.2` and `s10.2.c.i`.
- Private cards join your flashcard queue only while the pack is unlocked.

## Before you share or publish anything

Run `python tools/leak_check.py`. It searches every publishable file for the terms in `private/leak-terms.txt` and for any 8-word run shared with `private/`. It must report 0 hits.
