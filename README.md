# Sana Health AI

[Open Sana](https://ayeminoo59.github.io/sana_health_web/) to keep a symptom
diary and ask about digestive health in Burmese or English. The guides cover
stomach pain, diarrhoea, vomiting, constipation and heartburn in adults.

Use sample data. This is a demo. It cannot diagnose an illness, prescribe
medicine or rule out an emergency. The warning checks can miss symptoms.

## Install

Open the link in a browser and install the app before you start a diary.

| Device | Steps |
| --- | --- |
| Android | In Chrome, open the menu and choose Install app or Add to Home screen. |
| iPhone or iPad | In Safari, tap Share, then Add to Home Screen. Open it as a web app. |
| Mac | In Safari on macOS Sonoma or later, choose File, then Add to Dock. |

Open the installed app online once. The diary and guides work offline after
the first load. In **Ask Sana**, choose **Download AI** to save SmolLM2
(271 MB) for offline use. This needs enough free storage and memory. If the
model fails to load, the screen shows guide search instead.

The public app runs in the browser. It gets the model from Hugging Face.
The diary stays in IndexedDB without encryption. Anyone using the same browser
profile may see it. Clearing site data can remove entries and the saved model.
Each device and site has its own data. Use **Print / PDF** to keep a copy.

## Run FastAPI on a Mac

Use Python 3.11 to 3.13, Node.js 22.12 or later, npm and a recent
[llama-server](https://github.com/ggml-org/llama.cpp) on your PATH. The
launcher can also use the binary in Ollama for Mac if it is present.

Double-click **Sana AI.command** or run the following from this folder.

```sh
./"Sana AI.command"
```

The first run installs packages and downloads the model to
`~/.sana-health/models`. Open [the local app](http://127.0.0.1:5387/).
Leave the terminal open. Press Ctrl+C to stop both servers.

In Ask Sana, select **Online** to send the question and language to FastAPI on this Mac. Qdrant
finds matching guide text. The model can only return a sentence from that
text. The app checks the reply and shows the source. No diary entries go
to the model. If you enable the browser model, it handles questions locally.

GitHub Pages serves static files. It does not run FastAPI. The public app
uses a small search index in the browser and the optional local model.
The Mac server listens on loopback only. Keep it private.

## Cloud setup

[Open the Render setup](https://render.com/deploy?repo=https://github.com/Ayeminoo59/sana_health_web).
The [blueprint](render.yaml) requests one free web service in Singapore.
Check the workspace has no payment method or paid add-ons. Stop if Render
asks for a card or shows a charge. The server sleeps after idle time.
[Free service limits](https://render.com/docs/free) apply.

Open the service URL after the build. In **Ask Sana**, choose **Online**.
Only the question and language go to FastAPI. Do not enter personal details.
Qdrant runs in memory. SmolLM2 135M runs on the server CPU and picks one
of the matching passages. The app shows the text and a source link.
There is no paid model API or separate database service.

Choose **Offline** to keep questions on this device. The app remembers
your choice. It never switches to Online on its own. The optional offline
model is separate from the cloud model. If the server is down, the app
labels the local results as guide search.

To link GitHub Pages to a running service, set `SANA_CLOUD_URL` to its
verified HTTPS origin without a trailing slash and run
`node portable/build.mjs --pages`. Publish the files in `portable/pages/`.
Without that setting, Online is disabled on Pages.

## Original diary

`Start.command` starts the Flask and MySQL diary on port 5080. It needs
`mysqld` on your PATH. The original accounts and notes stay in MySQL.
They do not sync with the new app. `Phone.command` is for testing the old
diary over local HTTP with sample data only.

## Tests

After starting each version once, run these commands from the project folder.

```sh
node portable/build.mjs
~/.sana-health/ai-venv/bin/python -m unittest assistant.test_api -v
~/.sana-health/venv/bin/python -m unittest discover -s tests -v
```

See the [file map](FOLDER_STRUCTURE.md) and [developer notes](FOLDER_GUIDE.md).

## Sources

The guide summaries draw on NHS pages about [stomach pain](https://www.nhs.uk/symptoms/stomach-ache/),
[diarrhoea and vomiting](https://www.nhs.uk/symptoms/diarrhoea-and-vomiting/),
[constipation](https://www.nhs.uk/conditions/constipation/) and
[heartburn](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/).
The model is [SmolLM2 360M Instruct](https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF).
