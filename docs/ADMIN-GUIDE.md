# Admin guide (for the content team)

Sign in and open **/admin** (or *Admin* in the account menu). What you see depends on your role:

| Role | Can do |
|---|---|
| **Instructor** | View the dashboard and analytics |
| **Content manager** | Plus courses, lessons, videos, imports, scripture, categories, instructors, learning paths, website content, moderation |
| **Admin** | Everything, including students, orders and refunds, memberships, pricing, coupons and the audit log |

Every create, edit, delete, refund and access change is recorded in **System → Audit log**.

---

## Adding a course by hand

1. **Courses → New course.** Fill in the title, category, level, language and short description. Choose access:
   - *Free*: any signed-in learner.
   - *Paid*: a one-off purchase at the price you set. Tick *Included in membership* to also unlock it for members.
   - *Membership*: members only.
2. Save. The course starts as a **Draft**, which only staff can see. Tick **While a draft, list it as “coming soon”** to show its outline publicly before it opens; lessons and price stay hidden until you publish.
3. On the **Curriculum** tab, add modules (e.g. "Anuvaka 1"), then lessons inside them. Use the arrows to reorder.
4. Each lesson has a video, a description, Sanskrit text links, resources (PDF/audio), a *Free preview* switch and its own Draft/Published status.
5. When it's ready, set the course to **Published** on the *Details* tab.

*Duplicate* copies a course's whole structure, which helps when you run the same format for a new text.
*Delete* on a course that has learners or orders archives it instead, so nobody loses history.

## Uploading videos

**Content → Video library → Upload.** Select one or many files. They upload straight from your browser to the video
service, and large files resume after a dropped connection. Keep the tab open until each bar finishes.

- Status goes *Uploading → Processing → Ready*. Processing takes about the length of the video, sometimes less.
  If one seems stuck, open it and press **Sync status**.
- Open a video to rename it, preview it, and add **captions** (`.vtt` files, one per language).
- In a lesson, pick the video from the dropdown. The lesson's duration is taken from the video.
- *Add by URL* attaches a video already hosted elsewhere (an HTTPS MP4 or `.m3u8` link).

## Importing hundreds of lessons at once (CSV)

**Content → Bulk import.** Download the **template**, fill it in with Excel or Google Sheets, export as CSV and upload.

| Column | Required | Notes |
|---|---|---|
| `course_slug` | yes | e.g. `sri-rudram-namakam`. An existing course, or a new one (then also give `course_title` and `category_slug`) |
| `module_title` | yes | Modules are matched by title within the course and created if missing |
| `lesson_title` | yes | |
| `lesson_slug` | no | Made from the title if empty. **This is how re-imports find the same lesson**, so keep it stable |
| `lesson_order` | no | Position within the module |
| `description` | no | |
| `video_provider` / `video_ref` | no | `mux` or `cloudflare` + the asset ID; `s3` + the object key; `external` + an https URL |
| `duration_min` | no | Used when the video's own duration isn't known yet |
| `is_preview` | no | `yes` makes the lesson a free preview |
| `status` | no | `PUBLISHED` (default) or `DRAFT` |

The importer first **checks every row** and lists problems by line number. Nothing is saved until the whole file is
valid. Then it saves everything in one step. Running the same file again **updates** lessons instead of duplicating them,
so you can fix a spreadsheet and re-import. Up to 5,000 rows per file.

## Scripture texts (Gita, Rudram, stotrams…)

**Content → Scripture texts.** A *collection* (e.g. Bhagavad Gita) contains *sections* (Chapter 2; or Namakam → Anuvaka 3),
which contain *verses/mantras*. For each verse you can store:
Devanagari, transliteration, pronunciation notes, word-by-word meanings, and any number of translations,
commentaries, line explanations and practical notes, in English, Hindi or any other language, each with a source.

Bulk entry: on a collection's **Import** tab, upload a CSV with the columns
`section, reference, number, devanagari, transliteration, pronunciation_notes, translation_en, translation_hi, words_en, source`.
- `section` is a path such as `Namakam / Anuvaka 1`. Missing sections are created.
- `words_en` lists glosses as `word|transliteration|meaning; word|transliteration|meaning`.

> **Authenticity.** The demo installation ships with *placeholder* translations, clearly marked. Only publish
> translations and commentaries that your teachers have written or reviewed, and credit the source.
> Leave "placeholder" ticked when importing draft material; the site then shows readers a notice.

## Learners, access and payments (Admin role)

- **Students**: search by name or email. Open a learner to see progress, grant a course for free (scholarships,
  offline payments), revoke access, give or extend a membership, change their role, mark their email verified, or suspend them.
- **Orders & payments**: every order with its status. **Refund** sends the refund to Razorpay and removes what the
  order granted: the course, the bundle's courses, or the membership months.
- **Subscriptions**: extend or end memberships.
- **Plans, coupons, bundles**: membership prices and trial length; coupons (percentage or fixed, limits, expiry,
  scope); bundles of 2 or more courses at one price.

Prices are entered in rupees and stored exactly (in paise). Payment confirmation always comes from Razorpay to the
server. A learner can't unlock a course from their browser.

## Website content

- **Homepage & settings**: hero text and buttons, statistics band, "why learn with us", about page, contact email, social links.
- **Announcements**: appear in every learner's notifications, or only one course's learners. Optionally emailed;
  learners who turned off announcement emails are skipped.
- **Testimonials**, **FAQs**, **Learning paths** (ordered sequences of courses shown on the home page).
- **Contact messages**: from the contact form. Reply from your own email client (the address is a link).
- **Moderation**: hide a review (the course rating updates), hide, pin or lock a discussion, hide a reply.

Changes appear on the site immediately.
