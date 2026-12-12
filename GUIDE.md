# aruji-dono guide


## Index
 
- [Edit Cache](#edit-cache)
  - [1. Choose a cache](#1-choose-a-cache)
  - [2. Understand the table](#2-understand-the-table)
  - [3. Search](#3-search)
  - [4. Edit or delete a translation](#4-edit-or-delete-a-translation)
  - [5. Add a translation](#5-add-a-translation)
  - [6. Replace words](#6-replace-words)
- [Share Cache](#share-cache)
  - [Export a cache](#export-a-cache)
  - [Import a cache](#import-a-cache)
- [Translation Logs](#translation-logs)
  - [What you see](#what-you-see)
  - [Did it go to the cache?](#did-it-go-to-the-cache)
  - [Search the logs](#search-the-logs)
- [Translator Studio](#translator-studio)
  - [Start the studio](#start-the-studio)
  - [How it works](#how-it-works)
  - [Latest attempts](#latest-attempts)
  - [Set the placeholder](#set-the-placeholder)
  - [Live cache editor](#live-cache-editor)
- [Tips and Integrations](#tips-and-integrations)
  - [LunaTranslator](#lunatranslator)
  - [Hachimi](#hachimi)
  
---

## Edit Cache

A **cache** is a saved list of translations. Here you can fix them, add new ones or remove them.

### 1. Choose a cache

Open **Edit Cache** in the side menu. Here you can:

- **Create** a new cache
- **Delete** a cache
- **Open** a cache to edit it

<img src="images/edit-cache-1.png" alt="Server status" width="550">


### 2. The edit table

<img src="images/edit-cache-2.png" alt="Server status" width="750">

| Column | What it is |
|---|---|
| **Japanese** | The original text from the game/VN |
| **Translated** | The English text sent to the game/VN |
| **Notes** | Your own reminders (see below) |

**About Notes:** think of it as a sticky note on a translation. It is **only for you**. The server never sends it to the game/VN, so writing there does not change what you see in game.

Write anything you want to remember, for example:

- "Check this line again later"
- "This is a joke, the translation loses the meaning"
- "Azusa is speaking here"
- "I fixed this one by hand"

Notes are optional, so you can leave them empty. To add or change one, click the row, type in the **Notes** box and click **Save**. To find it again, use the **Notes** search.

Long text is cut off with `…`. Click the row to see all of it.

Use the **← →** arrows or the page number box to change pages.

### 3. Search

There are three search boxes: **Japanese**, **Translated** and **Notes**.

1. Type in one box.
2. Click the **Search** button **next to that box**.

> **The searches do not combine.** If you fill in both Japanese and Translated, then click the Translated **Search**, only the Translated text is used.

Click **Clear** to reset the **whole search**. It is one button for all three: it undoes the search and shows all your translations again.

### 4. Edit or delete a translation

<img src="images/edit-cache-3.png" alt="Server status" width="750">


1. Click a row in the table.
2. Scroll down. You will see three boxes: Japanese, Translated and Notes (from top to bottom).
3. Change what you need.
4. Click **Save**.

To remove the selected translation, click **Delete**.

> Click **Save** before you pick another row or change pages, or your changes may be lost.

### 5. Add a translation

1. Click the **+** button below the table.
2. Fill in the **Japanese** and **Translated** text. Both are required.
3. Add a note if you want. This is optional.
4. Confirm to create it.

### 6. Replace words

**Replace words** changes a piece of text into another one **everywhere it appears** in your translations.

**Big and small letters matter** (this is called *case sensitive*). Only text written **exactly** the way you typed it gets replaced. To the app, `A` and `a` are different letters.

| You type to replace | In your translation | Replaced? |
|---|---|---|
| `Ristsu` | Ristsu | ✅ Yes |
| `Ristsu` | ristsu | ❌ No |
| `Ristsu` | RISTSU | ❌ No |

It is great for fixing a **misspelled character name**. For example, if a character is called "Azusa" but was translated (for some reason) as "Ristsu", replace `Ristsu` with `Azusa`.

> ⚠️ **Use with caution!** It replaces **every match**, even inside other words. If you replace `a` with `o`, every small letter "a" changes, and "cat" becomes "cot".
>
> Use the longest, most specific text you can, such as a full name, and check it before you confirm.

---
 
## Share Cache
 
Share your translations with friends, or save a copy to keep them safe.
 
### Export a cache
 
**Export** saves your caches as files on your computer.
 
1. Open **Share Cache** in the side menu.
2. Tick the box of each cache you want. You can pick more than one.
3. Click **Export**.
4. Choose the folder where the files should go.
 
<img src="images/export-1.png" alt="Server status" width="550">
 
You get **one file for each cache**, named after it and ending in `.tar.zst`:
 
- `Angel Beats.tar.zst`
- `Bakappuru Supplement.tar.zst`
 
<img src="images/export-2.png" alt="Server status" width="350">
 
The file is **compressed** (packed to be smaller), like a zip file.
 
> **You don't need to decompress it!** Keep the file as it is: that way it is easier to share and store. aruji-dono only imports the same format it exports (`.tar.zst`).

### Import a cache
 
**Import** adds caches that were exported by aruji-dono, yours or a someone else.
 
1. Open **Share Cache** in the side menu.
2. Click **+** and choose one or more `.tar.zst` files.
3. Check the list. Click **Delete** next to a file to take it off the list.
4. Click **Import**.
 
The app does the rest automatically. No need to decompress anything.

 
<img src="images/import-2.png" alt="Server status" width="550">
 
#### If something goes wrong
 
A box called **Import/export errors** appears. It lists **each file that failed** and **why**.
 
For example, *"archive contains no .db file"* means the file is not a valid cache. Ask for a new one exported by aruji-dono.

<img src="images/import-3.png" alt="Server status" width="500">

## Translation Logs
 
This page shows **every translation attempt** sent to the aruji-dono server.
 
It is very useful when something seems wrong. Some text extractors fail to send the text, so check here to see if everything went smoothly.
 
### What you see
 
- The **newest** attempt is always **on top**.
- The list **updates live**, while you play.
- Each entry shows the Japanese text, its translation and what happened with the cache.
 
> **Your line is not here?** Then it probably never reached aruji-dono. Check your text extractor.
 
> ⚠️ **The list is temporary.** When you close the app, everything shown here disappears for good.
 
<img src="images/logs-1.png" alt="Server status" width="500">
 
### Did it go to the cache?
 
Look at the last line of each entry:
 
| Message | What it means |
|---|---|
| 🟢 **(+) Translation INSERTED at cache** | New translation, now saved in the cache |
| 🟠 **(=) Translation ALREADY WAS ON cache** | It was already saved in the cache |
| 🔵 **(-) Translation MADE BUT NO CACHE was selected** | It was translated, but **not saved**, because no cache was selected |
 
<img src="images/logs-2.png" alt="Server status" width="500">
 
<img src="images/logs-3.png" alt="Server status" width="500">
 
### Search the logs
 
You can search by **Japanese** or by **translated** text. Type in a box and click the **Search** button next to it.
 
Big and small letters **don't matter** here: `scarlet` also finds `Scarlet`.
 
Click **Clear Search** to remove the filter and see the whole list again.

## Translator Studio
 
Made for **human translators**. Translate live while you play, and save your work in a cache to play later or even share it.
 
### Start the studio
 
1. Open **Translator Studio** in the side menu.
2. Choose the cache that will keep your work.
3. Then one of these two boxes appears:
 
**If the server is off**, it asks for a **port**. Type it and click **Start**, or tick **Use the last port**.
 
> ⚠️ **Use the same port** that is set in your text extractor (or any program that sends text to aruji-dono). If the ports are different, nothing arrives.
 
<img src="images/translator-studio-1.png" alt="Server status" width="400">
 
**If the server is already on**, it warns that the AI will stop translating. Click **Continue** to switch to manual translation. The AI model is unloaded.
 
 
<img src="images/translator-studio-2.png" alt="Server status" width="400">
 
### How it works
 
**The AI does not translate here. You do.** When a new Japanese line arrives:
 
1. aruji-dono saves it in your cache.
2. The game shows your **placeholder** (a temporary text) instead of a translation.
3. You write the real translation in the **Live cache editor**.
 
This way you can watch the game, know what is going on, and translate each line.
 
### Latest attempts
 
Shows the newest lines received, like [Translation Logs](#translation-logs), but **only the ones from Translator Studio**.
 
<img src="images/translator-studio-3.png" alt="Server status" width="500">
 
### Set the placeholder
 
| Field | What to write |
|---|---|
| **Translation** | The temporary text the game will show |
| **Label** (optional) | A small tag for yourself, like `First gameplay @ 02/02/2025` |
 
- Click **Set** to use it.
- Click **Reset to default** to get the default placeholder back.
 
You can change it **as many times as you want**, at any moment. The new one applies to the **next lines** that arrive. Lines already saved keep the old one.
 
<img src="images/translator-studio-4.png" alt="Server status" width="500">
 
### Live cache editor
 
Your cache, **updating live** as lines arrive. Click a line, write your translation and click **Save**.
 
It works just like [Edit Cache](#edit-cache): search, edit, add, delete and replace words.
 
<img src="images/translator-studio-5.png" alt="Server status" width="500">
 
> **Before sharing your cache**, check that no line still has the placeholder. To share it, see [Export a cache](#export-a-cache).

---
 
## Tips and Integrations
 
How to connect other programs to aruji-dono.
 
### LunaTranslator
 
LunaTranslator grabs the text from your game and sends it to aruji-dono. You only need to set it up **once**.
 
**Before you start:** start aruji-dono's server and find its **port**. You will need it below.
 
To see it, open **Translator Launcher** in the side menu. After the server is online, the **Port** is shown in the status box.
 
<img src="images/tip-luna-3.png" alt="Server status" width="500">
 
#### Step 1: Turn on the General LLM Interface
 
1. In LunaTranslator, open **Settings** and go to **Translation Settings**.
2. In the **Large Language Model** box, switch on **General LLM Interface**.
3. Click the **gear icon** next to it to open its settings.

<img src="images/tip-luna-1.png" alt="Server status" width="600">
 
#### Step 2: Point it to aruji-dono
 
In **API Endpoint Address**, type:
 
```
http://127.0.0.1:PORT
```
 
Replace `PORT` with the port where aruji-dono started. For example, `http://127.0.0.1:14366`.
 
**Not sure which port?** Check it in aruji-dono: open **Translator Launcher** and look at **Port** in the server status box.
 
**What is `127.0.0.1`?** It means *this computer*. aruji-dono runs on your own PC, so your text never goes to the internet.
 
> ⚠️ The port must be **exactly the same** one aruji-dono is using. If they differ, nothing arrives.
 
#### Step 3: Set the custom user message
 
This is the **most important step**.
 
1. Turn on **Custom user message**.
2. Delete everything in the box and write only:
 
```
{sentence}
```
 
3. Click **Confirm**.
 
**Why?** aruji-dono only needs the **sentence to translate**. LunaTranslator replaces `{sentence}` with the game text, and that is all aruji-dono receives. Any extra words in this box would be sent along with the text and mess up the translation.
 
> **Everything else does not matter** to aruji-dono: API key, model, temperature, max tokens and the other options. You can leave them as they are.
 
<img src="images/tip-luna-2.png" alt="Server status" width="600">
 
#### Check that it works
 
Open a game line in LunaTranslator, then look at **Translation Logs** in aruji-dono. If the line shows up there, everything is connected. See [Translation Logs](#translation-logs).
 

 ### Hachimi
 
Hachimi can send the game's text to aruji-dono, so you can translate the game with your own local AI.
 
#### Step 1: Start aruji-dono on port 14366
 
Start the aruji-dono server on port **14366**. **That's all you need to do** on the aruji-dono side.
 
**Why?** aruji-dono understands the same kind of calls as Sugoi, which is what Hachimi already uses. Hachimi looks for a translator at `http://127.0.0.1:14366` by default, so nothing needs to be configured in Hachimi.
 
> ⚠️ Use **exactly 14366**. Any other port will not be found by Hachimi.
 
You can check the port in **Translator Launcher**, in the server status box.
 
#### Step 2: Turn on auto translation in Hachimi
 
1. Open Hachimi's **Config Editor**.
2. Tick **Auto translate stories**.
3. Optional: tick **Auto translate UI** too.
 
<img src="images/tip-hachimi-1.png" alt="Server status" width="600">
 
**Auto translate UI is optional.** The Hachimi docs say it is **not recommended in general**, and it **might break some game menus**. Start with stories only. If you try the UI too and something looks wrong, turn it off.
 
> **Something not translating?** In some cases Hachimi **failed to send the text** to aruji-dono. Open [Translation Logs](#translation-logs) to check. If the line shows up there, it arrived. If not, Hachimi never sent it.
 
For more details, see the [Hachimi auto translation docs](https://hachimi.noccu.art/docs/hachimi/auto-translation).