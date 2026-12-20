// Modified for Amry-droid. Changes and Apache 2.0 license in repos/README.md and repos/LICENSE-Swakshan.txt.
const mangayomiSources = [
  {
    "id": 693275080,
    "name": "Weeb Central",
    "lang": "en",
    "baseUrl": "https://weebcentral.com",
    "apiUrl": "",
    "iconUrl":
      "https://www.google.com/s2/favicons?sz=128&domain=https://weebcentral.com",
    "typeSource": "single",
    "isManga": true,
    "itemType": 0,
    "version": "0.1.1",
    "pkgPath": "manga/src/en/weebcentral.js"
  }
];

// Authors: - Swakshan, Schnitzel5, kodjodevf


class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }
  getHeaders(url) {
    return { Referer: `${this.source.baseUrl}/` };
  }

  async request(slug) {
    var url = `${this.source.baseUrl}${slug}`;
    var res = await this.client.get(url, this.getHeaders());
    if (res.statusCode >= 400) throw new Error("Weeb Central HTTP " + res.statusCode);
    return new Document(res.body);
  }

  async getPopular(page) {
    const filters = this.getFilterList();
    filters[0].state = 2; filters[1].state = 1;
    return await this.search("", page, filters);
  }

  async getLatestUpdates(page) {
    const filters = this.getFilterList();
    filters[0].state = 5; filters[1].state = 1;
    return await this.search("", page, filters);
  }

  getImageUrl(id) {
    return `https://temp.compsci88.com/cover/normal/${id}.webp`;
  }

  async search(query, page, filters) {
    if (!filters || filters.length < 6) filters = this.getFilterList();
    query = encodeURIComponent((query || "").trim());
    var offset = 32 * (Math.max(1, Number(page) || 1) - 1);
    var sort = filters[0].values[filters[0].state].value;
    var order = filters[1].values[filters[1].state].value;
    var translation = filters[2].values[filters[2].state].value;
    var status = "";
    for (var filter of filters[3].state) {
      if (filter.state == true) status += `&included_status=${encodeURIComponent(filter.value)}`;
    }
    var type = "";
    for (var filter of filters[4].state) {
      if (filter.state == true) type += `&included_type=${encodeURIComponent(filter.value)}`;
    }
    var tags = "";
    for (var filter of filters[5].state) {
      if (filter.state == true) tags += `&included_tag=${encodeURIComponent(filter.value)}`;
    }
    var slug = `/search/data?limit=32&offset=${offset}&author=&text=${query}&sort=${sort}&order=${order}&official=${translation}${status}${type}${tags}&display_mode=Full%20Display`;
    var doc = await this.request(slug.replace(/ /g, "%20"));
    var list = [];
    for (const card of doc.select("article")) {
      const a = card.selectFirst("section > a");
      if (!a) continue;
      const link = a.attr("href") || a.getHref;
      const name = (a.selectFirst("div:not([class]):last-child")?.text || a.text || "").trim();
      const img = card.selectFirst("img");
      const imageUrl = img?.attr("data-src") || img?.getSrc || "";
      if (name && link) list.push({ name, imageUrl, link });
    }
    const hasNextPage = list.length > 0 && !!doc.selectFirst("button");
    return { list, hasNextPage };
  }
  statusCode(status) {
    return (
      {
        Ongoing: 0,
        Complete: 1,
        Hiatus: 2,
        Canceled: 3,
      }[status] ?? 5
    );
  }

  async getDetail(url) {
    const id = (url.split("/series/").pop() || "").split(/[/?#]/)[0];
    const slug = "/series/" + encodeURIComponent(id);
    const doc = await this.request(slug);
    const name = doc.selectFirst("h1")?.text || "";
    const imageUrl = doc.selectFirst("section img")?.getSrc || this.getImageUrl(id);
    const description = doc.selectFirst("p.whitespace-pre-wrap.break-words")?.text || "";
    let author = "", genre = [], status = 5;
    for (const li of doc.select("ul > li")) {
      const label = li.selectFirst("strong")?.text || "";
      const values = li.select("a").map(a => a.text.trim());
      if (/^Author/i.test(label)) author = values.join(", ");
      if (/^Tag/i.test(label)) genre = values;
      if (/^Status/i.test(label)) status = this.statusCode(values[0]);
    }
    const rows = await this.request(slug + "/full-chapter-list");
    let links = rows.select("div[x-data] > a[href*='/chapters/']");
    if (!links.length) links = rows.select("a[href*='/chapters/']");
    const chapters = [], seen = new Set();
    for (const a of links) {
      const key = a.attr("href").split("/chapters/").pop().split(/[/?#]/)[0];
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const time = a.selectFirst("time");
      const date = Date.parse(time?.attr("datetime") || time?.text || "");
      chapters.push({ name: a.selectFirst("span.flex > span")?.text || a.text.trim(),
        url: key, dateUpload: isNaN(date) ? "" : String(date) });
    }
    if (!chapters.length) throw new Error("Weeb Central returned no chapter links. Check the title in WebView.");
    return { name, link: this.source.baseUrl + slug, description, imageUrl, author, genre, status, chapters };
  }
  async getPageList(url) {
    const id = url.split("/chapters/").pop().split(/[/?#]/)[0];
    const doc = await this.request("/chapters/" + encodeURIComponent(id) + "/images?current_page=1&reading_style=long_strip");
    const pages = doc.select("section > img").map(img => img.attr("data-src") || img.getSrc)
      .filter(Boolean).map(url => ({ url, headers: this.getHeaders() }));
    if (!pages.length) throw new Error("Weeb Central returned no reader images.");
    return pages;
  }

  getFilterList() {
    return [
      {
        type_name: "SelectFilter",
        name: "Sort",
        state: 0,
        values: [
          ["Best Match", "Best Match"],
          ["Alphabet", "Alphabet"],
          ["Popularity", "Popularity"],
          ["Subscribers", "Subscribers"],
          ["Recently Added", "Recently Added"],
          ["Latest Updates", "Latest Updates"],
        ].map((x) => ({ type_name: "SelectOption", name: x[0], value: x[1] })),
      },
      {
        type_name: "SelectFilter",
        name: "Order",
        state: 0,
        values: [
          ["Ascending", "Ascending"],
          ["Descending", "Descending"],
        ].map((x) => ({ type_name: "SelectOption", name: x[0], value: x[1] })),
      },
      {
        type_name: "SelectFilter",
        name: "Official Translation",
        state: 0,
        values: [
          ["Any", "Any"],
          ["True", "True"],
          ["False", "False"],
        ].map((x) => ({ type_name: "SelectOption", name: x[0], value: x[1] })),
      },
      {
        type_name: "GroupFilter",
        name: "Series Status",
        state: [
          ["Ongoing", "Ongoing"],
          ["Complete", "Complete"],
          ["Hiatus", "Hiatus"],
          ["Canceled", "Canceled"],
        ].map((x) => ({ type_name: "CheckBox", name: x[0], value: x[1] })),
      },
      {
        type_name: "GroupFilter",
        name: "Series Type",
        state: [
          ["Manga", "Manga"],
          ["Manhwa", "Manhwa"],
          ["Manhua", "Manhua"],
          ["OEL", "OEL"],
        ].map((x) => ({ type_name: "CheckBox", name: x[0], value: x[1] })),
      },
      {
        type_name: "GroupFilter",
        name: "Tags",
        state: [
          ["Action", "Action"],
          ["Adventure", "Adventure"],
          ["Adult", "Adult"],
          ["Comedy", "Comedy"],
          ["Doujinshi", "Doujinshi"],
          ["Drama", "Drama"],
          ["Ecchi", "Ecchi"],
          ["Fantasy", "Fantasy"],
          ["Gender Bender", "Gender Bender"],
          ["Harem", "Harem"],
          ["Hentai", "Hentai"],
          ["Historical", "Historical"],
          ["Horror", "Horror"],
          ["Isekai", "Isekai"],
          ["Josei", "Josei"],
          ["Lolicon", "Lolicon"],
          ["Martial Arts", "Martial Arts"],
          ["Mature", "Mature"],
          ["Mecha", "Mecha"],
          ["Mystery", "Mystery"],
          ["Psychological", "Psychological"],
          ["Romance", "Romance"],
          ["School Life", "School Life"],
          ["Sci-Fi", "Sci-Fi"],
          ["Seinen", "Seinen"],
          ["Shotacon", "Shotacon"],
          ["Shoujo", "Shoujo"],
          ["Shoujo Ai", "Shoujo Ai"],
          ["Shounen", "Shounen"],
          ["Slice of Life", "Slice of Life"],
          ["Smut", "Smut"],
          ["Sports", "Sports"],
          ["Supernatural", "Supernatural"],
          ["Tragedy", "Tragedy"],
          ["Yaoi", "Yaoi"],
          ["Yuri", "Yuri"],
          ["Other", "Other"],
        ].map((x) => ({ type_name: "CheckBox", name: x[0], value: x[1] })),
      },
    ];
  }
}
