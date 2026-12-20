# Repository map

```mermaid
flowchart LR
    User --> App["Web or installed app"]
    App -->|Question| FastAPI
    FastAPI --> RAG
    RAG --> Qdrant
    Qdrant -->|Guide text| LLM
    LLM --> Check["Check text and source"]
    Check --> User
    App -->|Offline| Local["Local search and optional model"]
    Local --> User
    App -->|Diary| IndexedDB
    Browser["Original diary"] -->|HTTP| Waitress
    Waitress --> Flask
    Flask -->|HTML, CSS, JS| Browser
    Flask -->|/api| Routes["sana/api.py"]
    Routes --> DB["sana/db.py"]
    DB -->|Unix socket| MySQL
```

| Path | What lives here |
| --- | --- |
| `Sana AI.command` | Set up the app and start the two local servers |
| `assistant/serve.py` | Start and stop FastAPI and llama-server |
| `assistant/api.py` | Request checks, Qdrant search and model calls |
| `assistant/test_api.py` | Search, source and input checks |
| `portable/build.mjs` | Build the local and public apps |
| `portable/worker.js` | Cache the app for offline use |
| `portable/model.js` | Check the model download and run it in the browser |
| `sana/static/js/ask.js` | Question form and source links |
| `sana/static/js/retrieve.js` | Guide vectors and search terms |
| `sana/static/js/device.js` | Browser diary and install help |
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
