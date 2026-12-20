# Sana Health AI · Design history

I wanted someone with a weak connection to be able to ask a question in Burmese and still open the same guides when the connection dropped. The first design split the work between a phone and a server. The current app keeps that split and lets the user decide when to send a question.

[Watch the March 2026 presentation](https://youtu.be/2a2RjCqdXok) · [Try the current app](https://ayeminoo59.github.io/sana_health_web/#ask) · [Read the code](../../assistant/api.py)

## Original files

| Date | File | What to look for |
| --- | --- | --- |
| 16 March 2026 | [System concept in Burmese](original/concept-my.pdf) | The phone, the server and the local knowledge base |
| 16 March 2026 | [Flow sketch, top](original/flow-01.png) and [bottom](original/flow-02.png) | How the two paths split and meet again |
| 22 March 2026 | [Project proposal](original/proposal.pdf) | Audience, goals and early technology choices |
| 23 March 2026 | [YouTube presentation](https://youtu.be/2a2RjCqdXok) | The original project pitch |

The dates come from the source files and the video listing. These files record the design at the time. The proposal includes estimates and possible features. They are not measured results or clinical guidance.

### The original workflow

This image comes from slide 4 of the March presentation. Open it for the full-size diagram.

[![Original Sana workflow with Flutter, Pinecone and Gemini on the left and ObjectBox and Gemma on the right](original/workflow.png)](original/workflow.png)

## What changed

| Decision | March design | Running version |
| --- | --- | --- |
| Client | Flutter with voice, image and text | Installable web app with text in Burmese and English |
| Mode | Detect connectivity and switch | Start offline. Remember the user's choice. Keep offline questions on the device. |
| Server | FastAPI, Gemini and Pinecone | FastAPI, in-memory Qdrant and SmolLM2 135M on Render CPU |
| Device | MiniLM, ObjectBox and Gemma 2B | Browser vector search and optional SmolLM2 135M via WebAssembly |
| Knowledge | Separate collections for traditional medicine, modern medicine and nutrition | Eight adult digestive health guides with links to NHS sources |
| Output | Generate a reply and filter it | Select an existing passage and check its ID, text and link |

The early database notes explored chunking documents and tagging each source before building a vector index. The mobile notes also explored FAISS and a native C++ engine. I kept the first release small enough to inspect each passage in both languages. The trade-off is that the search misses wording outside its vocabulary.

## How a question moves through the app

```mermaid
flowchart TD
    Q["Burmese or English question"] --> R{"Warning or unsupported request?"}
    R -->|Yes| Stop["Show warning or explain the limit"]
    R -->|No| Mode{"User choice"}
    Mode -->|Online| API["FastAPI checks the request"]
    API --> DB["Qdrant filters and ranks passages"]
    DB --> CPU["SmolLM2 135M selects a passage"]
    CPU --> Check["Browser checks ID, text and source"]
    Mode -->|Offline| Local["Browser ranks local passages"]
    Local --> Model{"Model available?"}
    Model -->|Yes| WASM["SmolLM2 135M selects a passage"]
    Model -->|No| Guide["Guide search"]
    WASM --> Display["Show passage and NHS link"]
    Check -->|Verified| Display
    Check -->|Unavailable or invalid| Guide
    Guide --> Display
    Diary["Diary entries"] --> Storage["IndexedDB on this device"]
```

### Follow one example

For **Heartburn before bed**, [the search code](../../sana/static/js/retrieve.js) marks the heartburn topic and the bedtime intent. Each passage has 14 values, one for each of eight topics and six question types. These are hand-built features. No embedding service is involved.

The [API](../../assistant/api.py) uses cosine similarity to rank candidates for that topic. It keeps the bedtime match, passage **41**. This leaves only one option for this example. The model has more work to do when several passages match. In cloud mode it returns a short index into that list. The server maps it to a passage ID and the requested language.

The [browser](../../sana/static/js/ask.js) checks the returned ID, text and URL against its own candidates. If verification fails, it labels the result as guide search. This limits invented text, but a real passage can still be a poor match.

## What I tested

I ran [20 examples](../../evaluation/cases.json) through both search paths. The API and browser each matched **18 of 20** expected results on the first run. After the [warning rule changed](../2026-12-20-fixes.md#two-questions-triggered-a-false-warning), both matched **20 of 20**. Ten cases check whether the expected passage is in the candidate list. Ten check warning or unsupported routes. A question about green tea and a Burmese question about the word green both triggered a warning because the rule matched the colour alone.

The [check](../../evaluation/check.py) replaces model selection with a test function. This measures routing and retrieval on a small hand-written set. It does not measure model quality, clinical accuracy or safety. The warning rules still need review by a clinician.

From the repository root, after installing the [dependencies](../../README.md#run-fastapi-on-a-mac), run

```sh
node portable/build.mjs
~/.sana-health/ai-venv/bin/python -m evaluation.check
```
