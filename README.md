# Sana Health

Sana Health is a symptom diary for adults, available in Burmese and English.
You can record when a symptom started, rate its severity, and add a note.
The home page shows the last seven days. In the diary, filter by symptom or
time period and use **Print / PDF** to save the entries you want to share.

The Flask app and MySQL database run on your Mac. Use fictional entries and
a test password. Notes are stored in plain text, and the local server uses HTTP.
Keep it off the public internet.

## Mac မှာ စမ်းသုံးရန်

Python 3.11 နဲ့အထက်နဲ့ MySQL Server တင်ထားဖို့ လိုပါတယ်။ MySQL service ကို သီးသန့် ဖွင့်ထားစရာ မလိုပါဘူး။

1. `Start.command` ကို နှစ်ချက်နှိပ်ပါ။ ပထမအကြိမ်မှာ လိုအပ်တဲ့ Python package တွေ ဒေါင်းလုဒ်လုပ်ဖို့ အင်တာနက် လိုပါတယ်။
2. Terminal မှာ လိပ်စာပေါ်လာရင် [Sana Health](http://127.0.0.1:5080) ကို ဖွင့်ပါ။ သုံးနေတုန်း Terminal ကို ဖွင့်ထားပါ။
3. အကောင့်ဖွင့်ပြီး စမ်းသပ်မှတ်တမ်းတစ်ခု ထည့်ကြည့်ပါ။ အကောင့်အမည်မှာ အင်္ဂလိပ်စာလုံး၊ ဂဏန်းနဲ့ `_` `.` `-` တွေကို သုံးနိုင်ပါတယ်။ အမည်က ၃ လုံးကနေ ၄၀ အထိ၊ စကားဝှက်က ၈ လုံးကနေ ၁၂၈ လုံးအထိ ဖြစ်ရပါမယ်။
4. **ကျန်းမာရေးမှတ်တမ်း** မှာ လက္ခဏာအလိုက် ရွေးပြီး **ပုံနှိပ် / PDF** ကို နှိပ်ပါ။ သုံးပြီးရင် Terminal မှာ Control + C နှိပ်ပြီး ဆာဗာပိတ်ပါ။

ဖုန်းနဲ့ စမ်းချင်ရင် Mac နဲ့ ဖုန်းကို ယုံကြည်ရတဲ့ Wi-Fi တစ်ခုတည်းမှာ ချိတ်ပါ။ အရင်ဆာဗာကို ပိတ်ပြီး `Phone.command` ကို ဖွင့်ပါ။ Terminal မှာ ပေါ်လာတဲ့ လိပ်စာကို ဖုန်း browser ထဲ ရိုက်ထည့်ပါ။ HTTP သုံးထားလို့ ကိုယ်ရေးအချက်အလက် အစစ်တွေ မထည့်ပါနဲ့။

## Run locally

From the project directory, check that Python 3.11+ and MySQL Server are on
your PATH, then start the app.

```sh
python3 --version
mysqld --version
./Start.command
```

Open [127.0.0.1:5080](http://127.0.0.1:5080) and keep the terminal open.
If the port is busy, run `SANA_PORT=5081 ./Start.command` and use the URL
printed in the terminal. Press Ctrl+C to stop the app and its MySQL process.

The launcher keeps the virtual environment and database under `~/.sana-health`.
Keep `data/` and `private.json` together when backing up this directory.
Only one server can use it at a time.

## Tests

After the first launch, run the integration tests from the project directory.
They start MySQL in a temporary directory with their own test accounts.

```sh
~/.sana-health/venv/bin/python -m unittest discover -s tests -v
```

See the [repository map](FOLDER_STRUCTURE.md) for the request flow and the
[development guide](FOLDER_GUIDE.md) for API examples and schema changes.

## Guide sources

The short bilingual summaries link to NHS information on [stomach pain](https://www.nhs.uk/symptoms/stomach-ache/), [diarrhoea and vomiting](https://www.nhs.uk/symptoms/diarrhoea-and-vomiting/), [constipation](https://www.nhs.uk/conditions/constipation/) and [heartburn](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/). Search uses keywords and may miss important symptoms. External sources require internet access.
