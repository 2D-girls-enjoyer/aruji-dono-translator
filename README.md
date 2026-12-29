# aruji-dono translator

**Japanese → English translator that runs 100% on your PC.**
No subscription. No cloud. No internet needed to translate.

aruji-dono runs an AI translation model locally and opens a small server on your computer. Any tool that can talk to a translation server can use it, so you can play visual novels and Japanese games with live English text.

---

## Works with

Plug it into the tools like:

- **LunaTranslator** (and any tool that supports GPT-style / OpenAI-compatible servers)
- **Hachimi Edge**
- **Sugoi Offline Translator** compatible tools
- **py3translationServer** compatible tools
- Any other text extractor or translator that can connect to one of the above

Just point your tool to the address shown in the app and start playing.

---

## ⭐ Shareable and Editable Caches

Your translation is **yours**. Edit it, share it, improve it.

- ✏️ **Edit any line.** Hate a translation? Fix it right in the app.
- 📤 **Share with anyone.** Play a VN and send your cache to anyone play with your translation, **no AI installed needed on their PC**.
- 📥 **Import from anyone.** Use caches made by friends or the community.
- 🧑‍💻 **For human translators too.** Translators can translate or polish a game's cache and share it with everyone.
- ☁️ **Take it anywhere.** Keep your caches on Google Drive (or anywhere) and use them on other devices.
- 🎮 **Fills as you play.** Create a cache for a game and it builds itself.

---

## 🧠 What is a cache?

A cache is a **saved list of translations**. Each time the app translates a line, it stores it. If that line shows up again, it's reused instantly instead of being translated again.

---

## Features

- Japanese → English translation
- Runs fully offline on your own hardware
- Compatible with multiple server formats (OpenAI-style, Sugoi-style, py3translationServer-style)
- Live streaming translations
- Built-in cache manager with editing, import and export

---

## 🚀 Setup

When you open follow these few steps:

### 1. Pick a port and a model

Choose any free port number (or reuse the last one). Then pick a model. We recommend **vntl-llama3-8b-v2**, the best quality for game dialogue. Don't have it yet? Download (or delete) models right there. Weaker PC? Smaller models are available too.

<img src="images/tranlator-launcher-1.png" alt="Choosing the port and the model" width="550">

### 2. Pick where it runs

- **GPU** (recommended): fastest, if your graphics card has enough memory.
- **Automatic**: not sure? The app checks your memory and splits the work between GPU and CPU for you.
- **CPU**: slower, but works on any PC.

### 3. Use a cache?

We recommend **Yes**. Pick an existing cache or create a new one. You can also choose **No cache**.

<img src="images/tranlator-launcher-2.png" alt="Choosing where to run the model and the cache" width="550">

### 4. Break lines (optional)

Use this if translated text goes off the screen in your game.

Type how many characters fit on one line (**30 to 126**). Longer text moves to the next line.

**It only changes how the text is delivered, not the translation itself.** Think of resizing a window: the text moves around to fit, but the words stay the same.

The line breaks are added at the last moment, just before the text is sent to your game or tool. This works for new and saved translations alike, and your cache stays as it was.

- **Not the right size?** Change it anytime, even while the server is running.
- **Don't need it?** Leave it empty or type `0`.

<img src="images/tranlator-launcher-3.png" alt="Break lines setting" width="550">



### 5. You're live

A status screen shows that the server is **online**, with the port, cache and model in use. From there you can **change the setup** or **turn it off** anytime. 

**Even if you close the app, the server will still keep running**

<img src="images/tranlator-launcher-4.png" alt="Server status" width="550">

---

## Disclaimer

This is a quick project I made when I was bored and needed a better alternative to play my VN and made small adaptations to work with Hachimi for the Uma game and a new one to everyone else use it too, so it probably is not in it's best shape.

---

## Will it be available on Linux
Probably. I have to have time to tweak a few stuffs