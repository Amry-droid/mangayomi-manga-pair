# Mangayomi manga extensions

[Install all seven sources and see the filter guide](repos/README.md)

```text
https://raw.githubusercontent.com/Amry-droid/mangayomi-manga-pair/main/repos/index.json
```

## Original MangaBat and MangaKakalot repository

Two independent English manga sources for Mangayomi. The sources target the current `mangabats.com` and `mangakakalot.gg` site layouts. They offer popular/latest lists, search, title details, chapters and reader pages.

### Install the original pair

1. In Mangayomi, open **More → Settings → Browse → Manga extensions repo → Add** and enter:

   `https://raw.githubusercontent.com/Amry-droid/mangayomi-manga-pair/main/index.json`

2. Go to **Browse → Manga extensions**, install MangaBat and MangaKakalot, and try a search followed by a chapter.

Do not paste a local `file://` path or the GitHub repository page into Mangayomi: it needs the public raw `index.json` URL. No Mangayomi login is required for the repository.

## Current limits

- The websites contain some adult titles. Mangayomi may hide the sources unless adult sources are enabled. They are mirrors with largely overlapping catalogs. Keeping them separate lets you switch if one domain has trouble.
- MangaKakalot displayed a Cloudflare verification during inspection. Mangayomi may be blocked until the site allows its WebView; an extension cannot bypass that verification.
- Version 0.0.8 merges API and inline chapters, retains decimal releases and removes guessed gap links. Dates without a year use an estimate based on the nearest available timestamp.
- Existing library records may retain older dates.
- A website layout or domain change may require a source update. When editing either `.js` file, increase its `version` in `index.json` before reuploading.

This repository contains source parsers only, no manga or images. It is unaffiliated with Mangayomi and the websites. Please respect the rights of creators and publishers.
