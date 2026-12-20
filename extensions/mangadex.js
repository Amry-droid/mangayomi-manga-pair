// English MangaDex source for Mangayomi
class DefaultExtension extends MProvider {
  constructor() { super(); this.client = new Client(); }
  getHeaders() { return { "User-Agent": "Mangayomi-MangaDex/1.1.0", "Referer": "https://mangadex.org/" }; }
  getFilterList() {
    const choose = (name, options) => ({ type_name: "SelectFilter", name, state: 0,
      values: options.map(([name, value]) => ({ type_name: "SelectOption", name, value })) });
    return [
      choose("Status", [["Any",""],["Completed","completed"],["Ongoing","ongoing"],["Hiatus","hiatus"],["Cancelled","cancelled"]]),
      choose("Genre", [["Any", ""], ...["Mystery", "Psychological", "Thriller", "Horror", "Sci-Fi", "Slice of Life", "Drama", "Adventure", "Action", "Comedy", "Romance", "Fantasy", "Historical", "Supernatural"].map(v => [v,v])]),
      choose("Sort", [["Best match",""],["Latest updates","latestUploadedChapter"],["Most followed","followedCount"],["Highest rating","rating"]])
    ];
  }
  selected(filters, index) {
    const f = filters?.[index];
    return f?.values?.[f.state]?.value || "";
  }
  async api(path) {
    const response = await this.client.get("https://api.mangadex.org" + path, this.getHeaders());
    if (response.statusCode === 429) throw new Error("MangaDex request limit reached. Wait a minute and retry.");
    if (response.statusCode >= 400) throw new Error("MangaDex HTTP " + response.statusCode);
    const data = JSON.parse(response.body);
    if (data.result === "error") throw new Error("MangaDex request failed");
    return data;
  }
  id(link) {
    const match = link.match(/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/i);
    if (!match) throw new Error("Invalid MangaDex link");
    return match[0];
  }
  card(m) {
    const title = m.attributes.title;
    const cover = m.relationships.find(r => r.type === "cover_art" && r.attributes);
    return { name: title.en || title["ja-ro"] || Object.values(title)[0],
      link: "https://mangadex.org/title/" + m.id,
      imageUrl: cover ? "https://uploads.mangadex.org/covers/" + m.id + "/" + cover.attributes.fileName + ".256.jpg" : "" };
  }
  async catalog(page, order, query, extra = "") {
    const offset = (Math.max(1, Number(page) || 1) - 1) * 32;
    const result = await this.api("/manga?includes[]=cover_art&availableTranslatedLanguage[]=en&limit=32&offset=" +
      offset + extra + "&order[" + order + "]=desc" + (query ? "&title=" + encodeURIComponent(query) : ""));
    const list = result.data.map(m => this.card(m));
    return { list, hasNextPage: !!list.length && offset + list.length < Math.min(result.total, 10000) };
  }
  async getPopular(page) { return this.catalog(page, "followedCount"); }
  async getLatestUpdates(page) { return this.catalog(page, "latestUploadedChapter"); }
  async search(query, page, filters) {
    const title = (query || "").trim();
    const status = this.selected(filters, 0), genre = this.selected(filters, 1);
    const order = this.selected(filters, 2) || (title ? "relevance" : "followedCount");
    let extra = status ? "&status[]=" + encodeURIComponent(status) : "";
    if (genre) {
      if (!this.tags) this.tags = (await this.api("/manga/tag")).data;
      const tag = this.tags.find(t => t.attributes.name.en.toLowerCase() === genre.toLowerCase());
      if (!tag) throw new Error("MangaDex no longer lists this genre. Try another genre.");
      extra += "&includedTags[]=" + tag.id;
    }
    return this.catalog(page, order, title, extra);
  }
  async getDetail(link) {
    const path = "/manga/" + this.id(link);
    const m = (await this.api(path + "?includes[]=cover_art&includes[]=author")).data;
    const a = m.attributes, chapters = [], seen = new Set();
    let offset = 0;
    while (offset < 10000) {
      const feed = await this.api(path + "/feed?translatedLanguage[]=en&order[volume]=desc&order[chapter]=desc&includes[]=scanlation_group&includeExternalUrl=0&limit=500&offset=" + offset);
      for (const entry of feed.data) {
        const c = entry.attributes;
        if (seen.has(entry.id) || c.externalUrl || c.pages === 0) continue;
        seen.add(entry.id);
        const group = entry.relationships.find(r => r.type === "scanlation_group" && r.attributes);
        const date = Date.parse(c.publishAt || c.readableAt || c.createdAt);
        chapters.push({ name: (c.volume ? "Vol. " + c.volume + " " : "") +
          (c.chapter ? "Ch. " + c.chapter : "Oneshot") + (c.title ? " - " + c.title : ""),
          scanlator: group ? group.attributes.name : "", dateUpload: isNaN(date) ? "" : String(date),
          url: "https://mangadex.org/chapter/" + entry.id });
      }
      offset += feed.data.length;
      if (!feed.data.length || offset >= feed.total) break;
    }
    return Object.assign(this.card(m), { chapters, description: a.description.en || "",
      author: m.relationships.filter(r => r.type === "author" && r.attributes).map(r => r.attributes.name).join(", "),
      genre: a.tags.map(t => t.attributes.name.en).filter(Boolean),
      status: ({ ongoing: 0, completed: 1, hiatus: 2, cancelled: 3 })[a.status] ?? 5 });
  }
  async getPageList(url) {
    const server = await this.api("/at-home/server/" + this.id(url));
    if (!server.chapter || !server.chapter.data.length) throw new Error("No MangaDex pages available");
    return server.chapter.data.map(file => ({ url: server.baseUrl + "/data/" + server.chapter.hash + "/" + file,
      headers: this.getHeaders() }));
  }
}
