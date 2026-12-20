# Seven English sources for Mangayomi

Copy this address into **More → Settings → Browse → Manga extensions repo**.

```text
https://raw.githubusercontent.com/Amry-droid/mangayomi-manga-pair/main/repos/index.json
```

If this address is already saved, refresh **Browse → Extensions**, update installed extensions and install the new ones you want. Keep your existing library entries. The original two-source index still works and shares the same MangaBat and MangaKakalot IDs. You only need one copy of each source. If a source is hidden, check your language and mature-content settings.

## Finding completed mysteries

Open MangaDex or MangaPill, clear the title field and open Filters. Set **Status** to **Completed** on MangaDex or **Finished** on MangaPill. Choose **Mystery** and apply the filters. To narrow results further, try **Series Status → Complete** and the **Mystery** and **Psychological** tags on Weeb Central.

| Source | What's available |
| --- | --- |
| MangaDex | English releases hosted on MangaDex. Filter by status and genre, then sort by rating, followers or updates. |
| MangaBat and MangaKakalot | Leave the search box empty and select **Browse → Completed**. Duplicate cards are removed and skipped numbers no longer produce guessed links. |
| MangaPill | Combine status, genre and type. Some chapters have no release date. |
| Weeb Central | Search by status, type, tags and translation. The last page can have no next button. |
| Atsumaru | Filter by release year, tags and chapter count. Distinct translations are preserved. |
| MangaFire | English chapters by default. Under source preferences select **Volumes** for collected editions when available. |

## Troubleshooting

MangaFire 2.2.0 uses the v2 catalog and reports HTTP errors separately from empty searches. If it fails, note the error and whether you were browsing, opening a title or loading pages.

MangaKakalot 0.0.9 leaves the user agent to Mangayomi. If verification is requested, open the site in the source WebView. If it loops, close the WebView, switch once between Wi-Fi and mobile data, then open the WebView again. Keep the connection stable through verification. If only the embedded browser fails, try MangaBat while the site or app addresses compatibility. Verification requires the site to accept your browser. If a chapter is missing, check the source website before switching sources. Some sites supply incomplete dates. MangaBat and MangaKakalot infer a missing year from nearby chapters. A site redesign or access restriction may affect search and page loading.

For a single source, substitute `mangadex.json`, `mangabat.json`, `mangapill.json`, `mangakakalot.json`, `weebcentral.json`, `atsumaru.json` or `mangafire.json` for the final `index.json` in the address above.

## Development and credits

Run `node test-seven.cjs` from the repository root. The tests use simulated API and document responses. They do not verify live domains or iPhone behavior.

Weeb Central, Atsumaru and MangaFire are adapted from [Swakshan/mangayomi-swak-extensions](https://github.com/Swakshan/mangayomi-swak-extensions/tree/913d0074026b8c7bc38d161c93655de6a35906b7/javascript/manga/src), under the [Apache License 2.0](LICENSE-Swakshan.txt). Weeb Central credits Swakshan, Schnitzel5 and kodjodevf. Modifications include query handling, chapter and date parsing, source preferences, pagination and error handling. Existing source IDs are retained for compatibility. Avoid installing a second copy from another index.
