# Sana Health

A Burmese and English digestive health diary for adults. A Flask API stores account-specific entries in MySQL. The responsive web UI includes symptom guides, a seven-day chart, date and symptom filters, and a printable diary.

## Mac မှာ စမ်းသုံးရန်

1. **Start.command** ကို နှစ်ချက်နှိပ်ပါ။ ပထမအကြိမ်မှာ Python packages တင်ဖို့ အင်တာနက်လိုပါတယ်။
2. Terminal မှာ Sana Health လိပ်စာပေါ်လာရင် [localhost:5080](http://localhost:5080) ကို ဖွင့်ပါ။
3. **လက္ခဏာ မှတ်မယ်** ကိုနှိပ်ပါ။ အင်္ဂလိပ်စာလုံးပါ အကောင့်အမည်နဲ့ စကားဝှက် အနည်းဆုံး ၈ လုံး ထည့်ပြီး အကောင့်ဖွင့်ပါ။ စမ်းသပ်ဖို့ စိတ်ကူးနဲ့ရေးထားတဲ့ အချက်အလက်တွေပဲ သုံးပါ။
4. **မှတ်တမ်း** ထဲမှာ ပြင်၊ ဖျက်၊ စစ်ထုတ်ပြီး PDF သိမ်းနိုင်ပါတယ်။ ဆာဗာပိတ်ချင်ရင် Terminal မှာ Control + C နှိပ်ပါ။

**ဖုန်းမှာ စမ်းရန်** Mac နဲ့ ဖုန်းကို ယုံကြည်ရတဲ့ Wi-Fi တစ်ခုတည်း ချိတ်ပါ။ အရင်ဆာဗာကို Control + C နဲ့ ပိတ်ပါ။ **Phone.command** ဖွင့်ပြီး Terminal ပေါ်က IP လိပ်စာကို ဖုန်း browser ထဲ ထည့်ပါ။ ဒီနည်းမှာ HTTP သုံးလို့ တကယ့်ကျန်းမာရေးအချက်အလက်နဲ့ အခြားနေရာမှာသုံးနေတဲ့ စကားဝှက် မထည့်ပါနဲ့။

## Local development

Tested on macOS with Python 3.13 and Homebrew MySQL 9.6. Requires Python 3.11+ with time zone data and the MySQL server executable (mysqld) on PATH. No running database service or administrator password is required. The launcher starts an isolated MySQL process and Waitress. Opening the HTML template directly will not start the app.

```sh
chmod +x Start.command Phone.command
./Start.command
```

If port 5080 is busy, run `SANA_PORT=5081 ./Start.command`. Keep the terminal open. Run only one launcher per data directory. Use the same host in the browser throughout a session. Switching from localhost to a LAN address requires signing in again.

### Project layout

| Path | Purpose |
| --- | --- |
| run.py | Waitress entry point and trusted hosts |
| sana/__init__.py | Flask factory, CSRF and response headers |
| sana/api.py | Authentication, validation, user-scoped diary routes |
| sana/db.py | Per-request MySQL connection |
| sana/templates | Browser shell |
| sana/static | CSS, SVG illustration, JS modules and bilingual guide text |
| scripts/local_mysql.py | Private database lifecycle and migrations |
| database/ | Ordered SQL schema migrations |
| tests/ | Integration suite using a temporary MySQL data directory |

### Tests

After the first launch, run the following from the project folder. Tests use fictional data and a separate temporary instance.

```sh
~/.sana-health/venv/bin/python -m unittest discover -s tests -v
```

### API

Call GET /api/session to get the current username and CSRF token. Use the same cookie session and pass the token in X-CSRF-Token with JSON for all writes. The token changes after registration, login and logout. All dates use Myanmar time, formatted as YYYY-MM-DDTHH:mm.

| Method | Route | Data |
| --- | --- | --- |
| POST | /api/register or /api/login | username, password |
| POST | /api/logout | empty JSON object |
| GET | /api/entries | signed-in user's entries, newest first |
| POST | /api/entries | symptom, severity (1–3), date, note |
| PUT | /api/entries/{id} | same fields as creation |
| DELETE | /api/entries/{id} | empty JSON object |

### Storage and limits

The launcher creates a private folder at ~/.sana-health containing the virtual environment, database, runtime keys and server log. It uses a local Unix socket with TCP disabled for MySQL. The application account has only data access privileges in the sana schema. Migration files run in filename order. Use simple semicolon-delimited statements and add new files for changes. Keep the data directory and private.json together, outside Git. Never delete them to reset an account. The old offline browser diary is separate and is not imported automatically.

This is a local prototype. Passwords are hashed, but notes are stored as plaintext in MySQL. Anyone with access to the Mac account may be able to read them. Use fictional data. Do not expose this app to the public internet. Before real patient use, arrange HTTPS, encryption and access controls, backups and recovery tests, privacy review, and clinical review of the content. The app requires its server to be running. It does not provide AI diagnosis or medical triage.

### Guide sources

The short bilingual summaries link to NHS information on [stomach pain](https://www.nhs.uk/symptoms/stomach-ache/), [diarrhoea and vomiting](https://www.nhs.uk/symptoms/diarrhoea-and-vomiting/), [constipation](https://www.nhs.uk/conditions/constipation/) and [heartburn](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/). Search uses keywords and may miss important symptoms. External sources require internet access.
