// English MangaPill source for Mangayomi
class DefaultExtension extends MProvider {
  constructor() {
    super();
    this.client = new Client();
  }

  get root() { return this.source.baseUrl.replace(/\/$/, ""); }

  getHeaders(url) {
    return { "Accept": "*/*", "Referer": this.root + "/", "User-Agent": "MangaYomi" };
  }

  absolute(value) {
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith("//")) return "https:" + value;
    return this.root + (value.startsWith("/") ? value : "/" + value);
  }

  async request(url) {
    const response = await this.client.get(this.absolute(url), this.getHeaders(url));
    if (response.statusCode >= 400) throw new Error("HTTP " + response.statusCode);
    if (/performing security verification|verify you are human|just a moment/i.test(response.body)) {
      throw new Error("The site requires browser verification; open it in Mangayomi WebView.");
    }
    return response.body;
  }

  async document(url) { return new Document(await this.request(url)); }
  attr(node, key) { return node ? node.attr(key) || "" : ""; }
  text(node) { return node ? node.text.trim() : ""; }

  imageUrl(node) {
    if (!node) return "";
    const candidates = ["data-src", "data-original", "data-lazy-src", "data-url", "src"]
      .map(key => this.attr(node, key));
    let value = candidates.find(item => item &&
      !/^(?:data:|blob:)/i.test(item) &&
      !/loading|placeholder/i.test(item));
    if (!value) {
      const srcset = this.attr(node, "srcset");
      value = srcset ? srcset.split(",")[0].trim().split(/\s+/)[0] : "";
    }
    return this.absolute(value);
  }

  getFilterList() {
    const choose = (name, options) => ({ type_name: "SelectFilter", name, state: 0,
      values: options.map(([name, value]) => ({ type_name: "SelectOption", name, value })) });
    return [
      choose("Status", [["Any",""],["Finished","finished"],["Publishing","publishing"],["Hiatus","on hiatus"],["Discontinued","discontinued"]]),
      choose("Genre", [["Any", ""], ...["Mystery", "Psychological", "Thriller", "Horror", "Sci-Fi", "Slice of Life", "Drama", "Adventure", "Action", "Comedy", "Romance", "Fantasy", "Historical", "Supernatural"].map(v => [v,v])]),
      choose("Type", [["Any",""],["Manga","manga"],["One-shot","one-shot"],["Novel","novel"],["Manhua","manhua"]])
    ];
  }
  selected(filters, index) {
    const f = filters?.[index];
    return f?.values?.[f.state]?.value || "";
  }
  async listing(path, page) {
    const doc = await this.document(path);
    const list = [], seen = new Set();
    for (const card of doc.select(".grid > div")) {
      const anchor = card.selectFirst("a[href*='/manga/']");
      const link = this.absolute(this.attr(anchor, "href"));
      if (!link || seen.has(link)) continue;
      const img = card.selectFirst("img");
      const name = this.text(card.selectFirst(".line-clamp-2")) || this.text(anchor) || this.attr(img, "alt");
      if (!name) continue;
      seen.add(link);
      list.push({ link, name, imageUrl: this.imageUrl(img) });
    }
    const next = new RegExp("[?&]page=" + (Number(page || 1) + 1) + "(&|$)");
    return { list, hasNextPage: path.startsWith("/search") && list.length > 0 &&
      doc.select("a[href]").some(a => next.test(this.attr(a, "href"))) };
  }
  async getPopular(page) { return this.listing("/", page); }
  async getLatestUpdates(page) { return this.listing("/chapters", page); }
  async search(query, page, filters) {
    let path = "/search?q=" + encodeURIComponent((query || "").trim());
    ["status", "genre", "type"].forEach((key, i) => {
      const value = this.selected(filters, i);
      if (value) path += "&" + key + "=" + encodeURIComponent(value);
    });
    return this.listing(path + "&page=" + (page || 1), page);
  }
  async getDetail(url) {
    const link = this.absolute(url), doc = await this.document(link);
    let nodes = doc.select("#chapters a[href]");
    if (!nodes.length) nodes = doc.select("a[href*='/chapters/']");
    const chapters = [], seen = new Set();
    for (const node of nodes) {
      const href = this.absolute(this.attr(node, "href"));
      if (!href || seen.has(href)) continue;
      seen.add(href);
      const date = Date.parse(this.attr(node.selectFirst("time"), "datetime"));
      chapters.push({ name: this.text(node) || this.attr(node, "title"), url: href,
        dateUpload: isNaN(date) ? "" : String(date) });
    }
    if (!chapters.length) throw new Error("MangaPill returned no chapters");
    const state = this.text(doc.select(".grid.grid-cols-1 > div")[1]).toLowerCase();
    return { link, chapters,
      name: this.text(doc.selectFirst("h1")) || this.text(doc.selectFirst(".mb-3 .font-bold.text-lg")) || this.attr(doc.selectFirst("meta[property='og:title']"), "content"),
      imageUrl: this.imageUrl(doc.selectFirst(".container img")) || this.attr(doc.selectFirst("meta[property='og:image']"), "content"),
      description: this.attr(doc.selectFirst("meta[name='description']"), "content") || this.text(doc.selectFirst(".container p")),
      genre: doc.select("a[href*='genre']").map(a => this.text(a)).filter(Boolean),
      status: /finished|completed/.test(state) ? 1 : /publishing|ongoing/.test(state) ? 0 : /hiatus/.test(state) ? 2 : 5 };
  }
  async getPageList(url) {
    const doc = await this.document(url);
    let nodes = doc.select("chapter-page img");
    if (!nodes.length) nodes = doc.select("picture img");
    const pages = nodes.map(img => this.imageUrl(img)).filter(Boolean);
    if (!pages.length) throw new Error("No MangaPill reader images found");
    return pages.map(url => ({ url, headers: this.getHeaders(url) }));
  }
}
