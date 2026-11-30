# START HERE: Four Colleges, One Wallet

This folder is the whole study: the website participants use, and the script that saves their answers into your private Google Sheet.

- **Round 1 link (public, share this):** https://hpatel023.github.io/one-wallet/
- **Round 2 links:** personal, one per person, emailed only when you run `sendRound2Emails`.
- **Your data:** a private Google Sheet that only you (and anyone you share it with) can open.

> **Email safety:** the script never sends email by itself. Email goes out only when you click **Run** on `sendRound2Emails`, `sendReminder`, `sendTestEmail`, `sendResults` or `sendThankYou`. All except `sendTestEmail` also need you to set `SEND_EMAILS_CONFIRMED = yes` first, and that setting erases itself after every run.

---

## ✅ Setup status (done on Nov 29, 2026)

Part A below is **already done**. You only need it again if you rebuild from scratch.
- Website live at https://hpatel023.github.io/one-wallet/, connected to the web app.
- Apps Script project **"One Wallet"** (in harrypatel2023@gmail.com → https://script.google.com/home). It is a stand-alone project: `setup` created the private Sheet **"One Wallet DATA (private)"** in that account's Google Drive and saved its ID as the `SHEET_ID` script property.
- Web app deployed (Execute as: Me, Access: Anyone).
- A full live test of both rounds passed, then `resetForLaunch` wiped it. STAGE is `round1` and the Sheet is empty.
- **Automatic shut-off:** script property `LAST_DAY` = `2026-12-20`. The website works through 11:59 pm Pacific that day, then refuses all sign-ups and Round 2 answers. Functions you run yourself (payouts, emails, summary) keep working. To change it, edit `LAST_DAY` in Project Settings → Script properties (no re-paste needed); delete it to turn the shut-off off. A Google Calendar reminder on Dec 21 lists the clean-up steps.
- **Next step: get IRB approval (Part B, step 1).**

### Sample one-week schedule
| When | You do | What happens by itself |
|---|---|---|
| Day 1 (e.g. Monday) | Share the Round 1 link | Each sign-up saves a real profile and contact info to the Sheet |
| Days 1–4 | Keep sharing; watch the Participants tab | Sign-ups keep arriving |
| Day 4 evening (e.g. Thursday) | `closeSignups` → `makePairs` → `previewRound2Emails` → `sendTestEmail` → `openRound2` → set `SEND_EMAILS_CONFIRMED = yes` → `sendRound2Emails` (about 10 minutes) | Everyone gets their personal Round 2 link |
| Days 5–8 | Optional `sendReminder` after 2–3 days | Round 2 answers save to the Sheet as people finish |
| About a week later | `closeRound2` → `makeSummary` → `exportForAnalysis` → `makePayouts` → pay → `sendResults` / `sendThankYou` → delete Contacts and MailingList | |

Nothing moves from Round 1 to Round 2 by itself. Pairing and the Round 2 emails happen only when you run them, as the study design requires.

To run a function: open the One Wallet project → pick the function in the dropdown next to **▶ Run** → **Run** → read the Execution log.

## Part A: One-time setup (about 20 minutes)

> The steps below describe the "Extensions → Apps Script from inside a Sheet" route. The stand-alone route used above also works: create a project at script.google.com, paste Code.gs, and run `setup`, which creates the Sheet for you.

### A1. Put the website on GitHub Pages
*(If Claude already did this for you, skip to A2.)*

1. Go to https://github.com/new while signed in as **hpatel023**.
2. Repository name: `one-wallet`. Choose **Public**. Don't tick any other boxes. Click **Create repository**.
3. On the next page, click the link **uploading an existing file**.
4. Open this project folder on your computer and drag in **everything inside it except** `node_modules` and `screenshots`. (You need `index.html`, `play.html`, `config.js`, `.nojekyll`, and the folders `css`, `js`, `apps-script`, `scripts`, `tests`, plus the `.md` files.)
5. Click **Commit changes**.
6. Click **Settings** (top of the repo) → **Pages** (left side). Under "Branch", pick **main** and **/ (root)**, then click **Save**.
7. Wait 1–2 minutes and open https://hpatel023.github.io/one-wallet/. You should see "We couldn't connect: the study website is not connected yet." That's expected until step A4.

### A2. Make the Google Sheet and paste the script
1. Go to https://sheets.new (signed into the Google account that should own the data and send the emails). Name it something like **One Wallet DATA (private)**. Do **not** share it with anyone except your three teammates.
2. In the Sheet, click **Extensions → Apps Script**. A code editor opens in a new tab.
3. Delete everything in the editor (the little `function myFunction() {}`).
4. Open the file `apps-script/Code.gs` from this project (on GitHub: click it, then the **Copy raw file** button). Paste the whole thing into the editor.
5. Click the **💾 Save** icon. Rename the project at the top-left to `One Wallet` if you like.

### A3. Run `setup` and allow permissions
1. At the top of the editor there is a dropdown of function names next to **▶ Run**. Pick **setup**, then click **▶ Run**.
2. Google shows **"Authorization required"**. Click **Review permissions** and choose your account.
3. You'll see **"Google hasn't verified this app."** This is normal: Google shows it for any script you wrote yourself that isn't published as an app. Click **Advanced** → **Go to One Wallet (unsafe)**. It's "unsafe" only in the sense that Google didn't review it; it's your own code.
4. Click **Allow**. The script asks to see and edit your spreadsheets (to save answers) and to send email as you (only used when you run a send function).
5. The **Execution log** at the bottom should say: `setup: Done. Tabs are ready and STAGE is "round1". No emails were sent.` Your Sheet now has **Participants**, **Contacts** and **Round2** tabs.

### A4. Turn the script into a web app
1. Click **Deploy** (blue button, top-right) → **New deployment**.
2. Click the ⚙️ gear next to "Select type" → **Web app**.
3. Description: `v1`. **Execute as: Me.** **Who has access: Anyone.** (Participants don't sign in. The Sheet itself stays private, because the script runs as you.)
4. Click **Deploy**, then **Authorize access** if asked (same steps as A3).
5. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/AKfy…/exec`.

### A5. Connect the website to the web app
1. On GitHub, open `config.js` → click the ✏️ pencil.
2. Paste the URL between the quotes: `EXEC_URL: 'https://script.google.com/macros/s/AKfy…/exec'`.
3. Click **Commit changes**. Wait 1–2 minutes, then refresh https://hpatel023.github.io/one-wallet/. You should see the welcome page with **Get started**.

> **If you ever change Code.gs later:** paste the new version, Save, then **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. The /exec URL stays the same.

### A6. Full live test using only your own email (about 10 minutes)
1. Open the Round 1 link on your phone and sign up with **your own** school email (e.g. hpatel63@cmc.edu). Check that a row appears in **Participants** and in **Contacts**.
2. In Apps Script, run **addFakeSignupsForTesting**. This adds 5 pretend people whose emails end in `.invalid`; the script will never email them.
3. Run **closeSignups**. Refresh the Round 1 page: it should say "Sign-ups are closed."
4. Run **makePairs**. Check the new **Pairs** and **MailingList** tabs.
5. Run **previewRound2Emails** and read the **EmailPreview** tab. Nothing is sent.
6. Run **sendTestEmail**. One email arrives in your own Google account's inbox (or set a script property `TEST_EMAIL` to send it elsewhere). Open its link: you'll see a purple TEST banner and a made-up partner. Play it through; it saves to a **TestRuns** tab, not the real data.
7. Run **openRound2**. In **MailingList**, copy *your own* `personal_link` and open it on your phone. Play through Round 2. Check that a row appears in **Round2** and your `finished` turns TRUE.
8. Try your link again: it should say "You've already finished, thank you!"
9. **Reset everything:** ⚙️ **Project Settings** (left sidebar) → **Script properties** → **Add script property**: `RESET_CONFIRMED` = `yes` → Save. Go back to the editor and run **resetForLaunch**. The log should say "Everything erased. STAGE is "round1"…". Your Sheet now has only empty Participants, Contacts and Round2 tabs, and you're ready to launch.

---

## Part B: How to run the study (one-page checklist)

Run each function by picking it in the dropdown next to **▶ Run** and clicking **Run**. Read the message in the Execution log each time.

**How to set `SEND_EMAILS_CONFIRMED = yes`:** ⚙️ Project Settings → Script properties → Add script property (or edit the existing one) → Property `SEND_EMAILS_CONFIRMED`, Value `yes` → Save script properties. It erases itself after each send, so you set it again before every send.

| ✓ | Step | What happens |
|---|------|--------------|
| ☐ | **1. Get approval.** Send `IRB_CHANGES.md` to Prof. Flynn and the Scripps IRB. Wait for a yes. | Nothing runs until then. |
| ☐ | **2. Share the Round 1 link:** https://hpatel023.github.io/one-wallet/ | People sign up. Watch the Participants tab grow. |
| ☐ | **3. Run `closeSignups`** | The link now says "Sign-ups are closed." |
| ☐ | **4. Run `makePairs`** | Random pairs, about half same-college. Pairs and MailingList tabs appear. No email. |
| ☐ | **5. Run `previewRound2Emails`** | Read the EmailPreview tab: exact subject, body, and everyone it would go to. No email. |
| ☐ | **6. Run `sendTestEmail`** | One email to you only. Click its link to check it works. |
| ☐ | **7. Run `openRound2`** | Personal links start working. No email. |
| ☐ | **8. Set `SEND_EMAILS_CONFIRMED = yes`, then run `sendRound2Emails`** | Emails everyone their link. Gmail allows about 100 a day. If the log says "Sent X, Y left, run again tomorrow", repeat this step tomorrow. Nobody is emailed twice. |
| ☐ | **9. Reminders (optional, e.g. 2–3 days later):** set `SEND_EMAILS_CONFIRMED = yes`, run `sendReminder` | Emails only people who got the link but haven't finished. Once per person. |
| ☐ | **10. Run `closeRound2`** | Links now say "This round is closed." |
| ☐ | **11. Run `makeSummary` and `exportForAnalysis`** | Summary tab answers the research questions; Analysis tab has one clean row per person (no emails). Download with File → Download → Microsoft Excel. |
| ☐ | **12. Run `makePayouts`** | Picks 10 pairs at random, computes each person's earnings from real choices. Payouts tab lists emails, Venmo/Zelle and amounts. Never more than $100 total. Runs only once. |
| ☐ | **13. Pay the 20 people** by Venmo/Zelle using the Payouts tab. **Check the `handle_confirmed` column first:** `yes` or `changed in Round 2` means the real inbox owner confirmed it. If it says `NOT CONFIRMED`, email that person to check before paying. | |
| ☐ | **14. Set `SEND_EMAILS_CONFIRMED = yes`, run `sendResults`.** Set it again, run `sendThankYou`. | Paid people get their result; everyone else who finished gets a thank-you. |
| ☐ | **15. Delete the Contacts and MailingList tabs** (right-click the tab → Delete). Also delete the email/handle columns of the Payouts tab (or the whole tab once you've saved the totals). | The consent form promises this. |

### Things that can go wrong
- **"Sign-ups are closed" when they shouldn't be:** someone ran closeSignups. Check ⚙️ Project Settings → Script properties → `STAGE` (should be `round1`).
- **Website says "We couldn't connect":** check `config.js` has the right /exec URL, and that the deployment's access is **Anyone**.
- **You changed Code.gs and nothing changed:** you need **Deploy → Manage deployments → New version**.
- **makePairs says "pairs already exist":** delete the Pairs and MailingList tabs first (only before you've emailed anyone!).

---

## For the technical side (optional)

Everything below needs [Node.js](https://nodejs.org) installed. Open this folder in VS Code, then **Terminal → New Terminal**.

- `npm install`: one-time, installs the browser-test tool.
- `npm test`: rebuilds `apps-script/Code.gs` from `js/rules.js` + `apps-script/server.js`, then runs the backend tests (100 simulated participants, fake Google services).
- `npm run dev`: local demo at http://localhost:8080 with a pretend Sheet and pretend outbox; the control panel is at http://localhost:8080/admin. Nothing real is touched and no email is sent.
- `npm run test:browser`: clicks through both rounds in Chrome at iPhone, Android and desktop sizes and saves screenshots in `screenshots/`.

**Changing the budget to $50:** in `js/rules.js` set `BUDGET = 50` and `PAIRS_TO_PAY = 5`. All wording on the site and in emails updates automatically. Then run `npm test` (the payment-sentence test will tell you to update the expected sentence to "5 pairs (10 people)"), re-paste `Code.gs`, deploy a new version, and update the numbers in `IRB_CHANGES.md` and this file.

**Files:**
`index.html` (Round 1) · `play.html` (Round 2) · `config.js` (web app URL) · `js/rules.js` (the ONE shared rules file) · `js/app.js`, `js/round1.js`, `js/round2.js` (website logic) · `css/style.css` · `apps-script/server.js` (backend source) · `apps-script/Code.gs` (generated, paste this) · `scripts/` (build, demo server, browser test) · `tests/` (automated tests).
