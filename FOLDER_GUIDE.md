# Developer notes

## Build the app

Run `npm ci --prefix portable` once. Run `node portable/build.mjs` after
editing the shared files. This builds the local app and creates the guide
index in `portable/corpus.json`. Restart FastAPI to load the new index.

Follow the [Pages setup](README.md#cloud-setup) to build the static app.
Include the [22 model parts](README.md#install) in `portable/pages/weights-v1/`
when publishing to `gh-pages`. Keep the full model file, database and private
keys out of Git.

See the [December fixes](docs/2026-12-20-fixes.md) for the Safari startup
error and the steps to test an interrupted download.

## Trace a question

The app checks for warning terms before it runs a search. The server also
checks the request. Try this while the Mac app is running.

```sh
curl http://127.0.0.1:5387/api/ask -H 'Content-Type: application/json' -d '{"language":"en","question":"What helps with heartburn at night?"}'
```

The search uses small vectors for eight topics and six common question types.
The words and weights are in [retrieve.js](sana/static/js/retrieve.js).
This is a fixed vocabulary. Questions with other wording may have no match.

FastAPI builds an in-memory Qdrant collection at startup. It filters by topic
and ranks passages by cosine similarity. The local model uses a grammar to
copy a sentence from those results. The browser checks its ID, text and source.
For Burmese replies, the ID points to the paired Burmese sentence.

On GitHub Pages, the browser scores the same vectors. The optional model picks
a passage by number. If it fails, the app labels the answer as guide search.
When editing a guide, keep the sentences in the same order in both languages.
Update the tags and run the tests before publishing.

## Trace a save in the original Flask app

The entry form in [app.js](sana/static/js/app.js) sends JSON through
[client.js](sana/static/js/client.js). Flask checks the session token before
[api.py](sana/api.py) validates the fields and writes the entry. The owner
comes from the signed-in session. Updates and deletes match both the entry ID
and the owner ID.

To call the API directly, start with `GET /api/session`. Keep the session
cookie and send the returned `csrf` value in the `X-CSRF-Token` header on
every write, including sign-in. Use `Content-Type: application/json`.
Registration, login and logout each return a fresh token.

| Request | Body or result |
| --- | --- |
| `POST /api/register`, `POST /api/login` | Send `username` and `password` |
| `POST /api/logout` | Send `{}` |
| `GET /api/entries` | Returns the user's entries, newest first |
| `POST /api/entries` | Send the entry below and read the new `id` from the response |
| `PUT /api/entries/{id}` | Send the full entry, including any note you want to keep |
| `DELETE /api/entries/{id}` | Send `{}` |

Example request body for a diary entry

```json
{
  "symptom": "heartburn",
  "severity": 2,
  "date": "2025-03-14T19:30",
  "note": "After dinner"
}
```

Dates use Myanmar local time, to the minute, without a UTC offset. The API
rejects future entries. Severity must be an integer from 1 to 3. Notes can
contain up to 1,500 characters. Omitting the note on an update clears it.

## Change a symptom or guide

Keep the symptom keys in [api.py](sana/api.py) in sync with the browser's
form and filter options. Check both languages in the entry form, diary and
[guides](sana/static/js/guides.js). Existing records use the stored keys,
so changing a display label is simpler than renaming a key.

## Change the schema

Add a numbered SQL file under `database/`, for example `002_add_index.sql`.
The [launcher](scripts/local_mysql.py) runs files in filename order and records
each applied filename in the migrations table. Editing an applied file has
no effect on an existing database. The runner splits statements at every
semicolon, including those inside quoted strings.

Run the [integration tests](README.md#tests) against a fresh database.
To check an upgrade separately, set `SANA_HOME` to a test directory, start
the previous version there, then stop it and start the new version with the
same setting. Check that existing entries still load.
