# Repository map

```mermaid
flowchart LR
    Browser -->|HTTP| Waitress
    Waitress --> Flask
    Flask -->|HTML, CSS, JS| Browser
    Flask -->|/api| Routes["sana/api.py"]
    Routes --> DB["sana/db.py"]
    DB -->|Unix socket| MySQL
```

| Path | What lives here |
| --- | --- |
| `Start.command`, `Phone.command` | macOS launchers for loopback and Wi-Fi access |
| `requirements.in`, `requirements.txt` | Direct dependencies and pinned packages |
| `run.py` | Host and port settings, database lifecycle and Waitress startup |
| `scripts/local_mysql.py` | MySQL initialization, migrations and shutdown |
| `database/001_initial.sql` | Tables for accounts and diary entries |
| `sana/__init__.py` | Flask app factory, request checks and error responses |
| `sana/api.py` | Sessions, account registration, sign-in and diary routes |
| `sana/db.py` | Request-scoped MySQL connections |
| `sana/templates/index.html` | Page shell |
| `sana/static/js/app.js` | Forms, chart, diary filters and navigation |
| `sana/static/js/client.js` | JSON requests and CSRF token handling |
| `sana/static/js/guides.js` | Burmese and English guide content |
| `sana/static/js/icons.js`, `sana/static/img/` | Icons and illustrations |
| `sana/static/css/app.css` | Screen and print styles |
| `tests/test_app.py` | Session, validation and diary integration tests |

[Run the app](README.md) · [Work on the API](FOLDER_GUIDE.md)
