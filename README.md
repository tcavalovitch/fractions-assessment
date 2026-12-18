# Topic 12 & 13 Fractions: worksheet + Teacher Dashboard

Students open the worksheet from your class link, type their **student number (1 to 21)**, and click **Turn in to my teacher**. Each turn-in is saved in your **private** GitHub repository `fractions-assessment-answers`. The **Teacher Dashboard** shows exactly what each number turned in: every answer choice, number line, symbol and written explanation. No names are collected.

| Page | Who uses it | Address once GitHub Pages is on |
|---|---|---|
| `index.html` | Students, through the class link | Copy it from **Class links** in the dashboard |
| `teacher.html` | You | https://tcavalovitch.github.io/fractions-assessment/teacher.html |

To look around before any student turns in, open https://tcavalovitch.github.io/fractions-assessment/teacher.html?sample. It shows made-up students.

## Set up (once, about 10 minutes)

1. **Turn on GitHub Pages** for this repository: **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick **main** and **/(root)**, and click **Save**. The site appears in a minute or two.
2. **Create the private answers repository**: [create fractions-assessment-answers](https://github.com/new?name=fractions-assessment-answers&visibility=private). Keep it **Private**.
3. **Make the answers key**: [make the key](https://github.com/settings/personal-access-tokens/new?name=Fractions%20answers&description=Lets%20the%20fractions%20worksheet%20save%20turn-ins&expires_in=366&issues=write). The name, a one-year expiry and **Issues: Read and write** are filled in. Under **Repository access**, choose **Only select repositories** and pick **fractions-assessment-answers**. Click **Generate token** and copy it. It starts with `github_pat_`.
4. **Open the dashboard** (`teacher.html`), paste the key, and click **Open dashboard**.
5. Click **Class links**. Post the **student link** in Canvas. Bookmark your **private dashboard link**, which opens the dashboard without typing the key.

## How the key keeps answers private

- Turn-ins are saved only in your private answers repository, one GitHub Issue each. Nothing about students is stored in this public repository.
- The key is never written into this public repository. It travels inside the student link and your dashboard link.
- The key only works on `fractions-assessment-answers`, and only for Issues. It can't change this website or any other repository.
- Because the student link carries the key, someone with that link and some technical know-how could read the class's turn-ins (numbers only, no names). Share the student link only with your class.
- If a link leaks, delete the key on GitHub (**Settings > Developer settings > Personal access tokens**), make a new one, and post the new student link. Old links stop working.
- The key expires on the date you chose (one year with the link above). When it expires, turn-ins stop. Make a new key and post the new student link.
- The dashboard shows a red warning if the answers repository is ever made public.

## What the Teacher Dashboard shows

- **Class grid:** all 21 student numbers, one square per question, showing the letter or symbol each student chose. Wrong answers are solid red, written answers to read are marked ✎, and numbers that haven't turned in say so. Click any square to jump to that answer.
- **Student page:** the whole worksheet as the student left it. It shows their choice next to the correct one, their number line next to an answer key, their two fractions, and their written explanations. It also shows how long they took, how many times they checked their automatic score (and whether their score went up after), every turn-in if they sent more than one, and a link to the issue on GitHub.
- **By question:** how the class answered each question, which numbers picked each wrong answer, every number line side by side, and all written explanations together.
- **Download CSV** for a gradebook, **Print** for one student, **Print all** for everyone.
- It checks for new turn-ins every 45 seconds while it's open.

## Removing a test turn-in

Open that student in the dashboard and click **Remove this turn-in**. This closes the issue on GitHub. To undo, reopen the issue there.

## Settings (`config.js`)

- `answersRepo`: the private repository that stores turn-ins (`tcavalovitch/fractions-assessment-answers`).
- `classSize`: students type a number from 1 to this number (21).
- `showScoreBeforeSubmit`: `true` lets students click **Calculate automatic score** before turning in, as in the original. Set it to `false` to hide that button.

## Changing questions

Questions, pictures, the answer key and scoring live in `js/fractions-bank.js`. The worksheet and the dashboard both read that file, so they always match.

## If something doesn't work

- **A student sees "This link can't turn in work":** they opened the plain address. Give them the class link. Their answers stay saved on their computer.
- **A student sees "Your teacher's turn-in link isn't working":** the key expired or was deleted. Make a new key and post the new student link. The **Details for your teacher** section shows the error.
- **The dashboard says it can't find the repository:** check that `fractions-assessment-answers` exists and that the key was given access to it.
- **Nothing reaches GitHub at school:** ask your IT team to allow `api.github.com`.
- **Turn-ins without the internet:** students can click **Download answer backup (JSON)**. Open those files in the dashboard with **Open backup files**. A Canvas "Download submissions" .zip works too.

## Files

```
index.html               student worksheet
teacher.html             Teacher Dashboard
config.js                settings (no keys or passwords)
js/fractions-bank.js     questions, answer key, scoring (shared)
js/github-store.js       saves and reads turn-ins in the private repository
js/dashboard.js          Teacher Dashboard
js/sample-data.js        made-up students for the preview
```
