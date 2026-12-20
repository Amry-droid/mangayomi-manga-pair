// Modified for Amry-droid. Changes and Apache 2.0 license in repos/README.md and repos/LICENSE-Swakshan.txt.
const mangayomiSources = [
    {
        "name": "MangaFire",
        "id": 4012742720,
        "baseUrl": "https://mangafire.to",
        "lang": "en",
        "typeSource": "single",
        "iconUrl": "https://www.google.com/s2/favicons?sz=256&domain=https://mangafire.to/",
        "dateFormat": "",
        "dateFormatLocale": "",
        "isNsfw": false,
        "hasCloudflare": false,
        "sourceCodeUrl": "",
        "apiUrl": "https://mangafire.to/api/v2",
        "version": "2.2.0",
        "isManga": true,
        "itemType": 0,
        "isFullData": false,
        "appMinVerReq": "0.5.0",
        "additionalParams": "",
        "sourceCodeLanguage": 1,
        "notes": "",
        "pkgPath": "manga/src/all/mangafire.js"
    }
];

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this.client = new Client();
    }

    getPreference(key) {
        return new SharedPreferences().get(key);
    }

    getBaseUrl() {
        return this.source.baseUrl;
    }

    getHeaders() {
        return { Referer: this.source.baseUrl + "/", Origin: this.source.baseUrl };
    }

    async requestAPI(slug) {
        const api = this.getBaseUrl() + "/api/v2" + slug;
        const separator = slug.includes("?") ? "&" : "?";
        const headers = Object.assign({}, this.getHeaders(), { Accept: "application/json" });
        const res = await this.client.get(api + separator + "vrf=" + this.generateVRF(slug), headers);
        const code = Number(res.statusCode);
        if (code === 429) throw new Error("MangaFire request limit reached. Wait a minute and retry.");
        if (code === 403 || code === 401) throw new Error("MangaFire denied the request (HTTP " + code + "). Check the site in WebView.");
        if (code >= 400) throw new Error("MangaFire HTTP " + code + ". Retry later.");
        let body;
        try { body = JSON.parse(res.body); }
        catch (_) { throw new Error("MangaFire returned a web page instead of data. Check the site in WebView."); }
        if (!body || body.errors || body.error || body.success === false)
            throw new Error("MangaFire: " + String(body?.message || "request rejected").slice(0, 150));
        return body;
    }

    items(response) {
        const items = Array.isArray(response.data) ? response.data : response.data?.items || response.items;
        if (!Array.isArray(items)) throw new Error("MangaFire returned an unexpected list format.");
        return items;
    }

    more(meta, page) {
        const flag = meta?.has_more ?? meta?.hasNext;
        if (flag != null) return flag === true || flag === 1 || flag === "1" || flag === "true";
        return Number(meta?.last_page || 1) > page;
    }

    image(item) {
        const p = item.poster;
        return p?.large || p?.medium || p?.small || (typeof p === "string" ? p : "");
    }

    async catalog(page, order, query) {
        page = Math.max(1, Number(page) || 1);
        const sort = order ? "order[" + order + "]=desc&" : "";
        const title = query ? "keyword=" + encodeURIComponent(query) + "&" : "";
        const response = await this.requestAPI("/titles?" + title + sort + "languages[]=en&page=" + page + "&limit=50");
        const list = this.items(response).filter(m => m.title && (m.id || m.hid)).map(m => ({
            name: m.title, link: String(m.id || m.hid), imageUrl: this.image(m)
        }));
        return { list, hasNextPage: list.length > 0 && this.more(response.meta, page) };
    }

    async getPopular(page) { return this.catalog(page, "views_30d"); }
    async getLatestUpdates(page) { return this.catalog(page, "chapter_updated_at"); }
    async search(query, page) {
        const title = (query || "").trim();
        return title ? this.catalog(page, "", title) : this.getPopular(page);
    }

    async releases(path, kind) {
        const list = [], seen = new Set();
        for (let page = 1; page <= 100; page++) {
            const res = await this.requestAPI(path + "/" + kind + "?language=en&order=desc&page=" + page + "&limit=200&with_total=1");
            const before = list.length;
            for (const c of this.items(res)) {
                if (!c.id || seen.has(c.id) || (c.language && c.language !== "en")) continue;
                seen.add(c.id);
                const label = (kind === "volumes" ? "Volume " : "Chapter ") + (c.number ?? "");
                const raw = String(c.created_at || c.createdAt || "");
                const stamp = /^[0-9]{10}$/.test(raw) ? Number(raw)*1000 :
                    /^[0-9]{13}$/.test(raw) ? Number(raw) : Date.parse(raw);
                list.push({ name: label + (c.name ? " - " + c.name : ""), url: "/" + kind + "/" + c.id,
                    scanlator: c.type || "", dateUpload: isNaN(stamp) ? "" : String(stamp) });
            }
            if (list.length === before || !this.more(res.meta, page)) break;
        }
        return list;
    }

    async getDetail(url) {
        const last = String(url).split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
        const id = last.includes(".") ? last.split(".").pop() : last.split("-")[0];
        if (!id) throw new Error("MangaFire title link is missing.");
        const path = "/titles/" + encodeURIComponent(id);
        const m = (await this.requestAPI(path)).data;
        if (!m?.title) throw new Error("MangaFire could not find this title. Try searching again.");
        let chapters = [];
        if (this.getPreference("mf_reading_type") === "volumes") chapters = await this.releases(path, "volumes");
        if (!chapters.length) chapters = await this.releases(path, "chapters");
        const names = items => (items || []).map(i => i.name || i.title).filter(Boolean);
        return { name: m.title, imageUrl: this.image(m), link: this.getBaseUrl() + "/title/" + id + (m.slug ? "-" + m.slug : ""),
            author: names(m.authors).join(", "), artist: names(m.artists).join(", "), genre: names(m.genres),
            description: (m.synopsis_html || m.synopsisHtml || "").replace(/<[^>]*>/g, " ").trim(),
            status: ({releasing:0, finished:1, on_hiatus:2, discontinued:3})[m.status] ?? 5, chapters };
    }

    async getPageList(url) {
        const res = await this.requestAPI(url);
        const pages = res.data?.pages?.items || res.data?.pages;
        if (!Array.isArray(pages) || !pages.length) throw new Error("No reader pages returned. Refresh the title and try again.");
        return pages.map(p => ({ url: p.url, headers: this.getHeaders() }));
    }

    getFilterList() {
        return [];
    }

    getSourcePreferences() {
        return [{
            key: "mf_reading_type",
            listPreference: {
                title: "Preferred reading type",
                summary: "Should be shown as Chapters or Volumes",
                valueIndex: 0,
                entries: ["Chapters", "Volumes"],
                entryValues: ["chapters", "volumes"],
            },
        },]
    }

    generateVRF(urlStr) {
        // Constants
        const TABLE_1 = "yINlmUNho8VYJT+ibTIP+9ESiULpVEtMOoD6U6lRE0R/xwXo/Xp9NrUgC4cw/Lmo33vUyjUE40kUoEWIr/fxfNNcq2s79ShQ5NhNrFnJ4hXPwOu/SuXzIbuTQKGFvfm08E9jvCfqAtoDqvQq3dVWPQFmJjgvkISBeXY3BgANR+yVnjGbcxZ47d6kLNfZPIayTq3/YGySb1KuVZodWp/WGNAO5pfMcpaK53Hhs0allBszaMaxuouOwdxbwgxIw6YunSsXjI05Yi0j9j4eHKfSXR8Ifo/Od+8iamRfCXTyvm7NGRGYdcQ0ywcK/u6RXhrbcCm4t2eCtrDgQVecJGkQ+A==";
        const KEY_1 = "0Ec58JOY3uBzJK9m3zqIOpdlF7UFiax9DmA=";
        const TABLE_2 = "IUFltCxD3Oc2cwCgkJffthaOg9cgPUb0LgW6H/VtfcF0kc5F25t+aWj6JH9VOhOaY0rAFdUxlDnl5BLNvwEJvQtP5qcw7vdb/K+chnbwnspSHT8mz5lqwz41TezG0hkO06FTjJZhsyNuFLDpD2ZZxQj/QIRcF90zpmQ7Byu483WsQqUE0C342HL+JXngRB6fRzxRyVTaKu83h7UYTJ0QMt6ixFh6S3F8gqkKwrGTL3jHNBsD45UnifK8+RGtishQV2K3rujLKEkiZxpr2dYcudFW4oFsDKhad3CLBvuyTqsCo4B7mL5IKQ1vXo/MOOvq1I1d8ar9X6Ttu5KF4fZgiA==";
        const KEY_2 = "AAdjb1iPY8CiDmq9H34tKTBF8a3oDQ==";
        const TABLE_3 = "NQHlu1/wVO5EmkwQymF810qqY2xG1k2obcas4Z9mCsPEIFl9pRIjFxbJ7ybMHbBckT5Ton85E0FOeHezbh/mjlEYpmpnlXOS8dgrqeq2KfxImTh1YK9y0PeMNhzA1OQzSY9brYOJq/l2QnE/hwOeZIhPixVSKIUlDb5vLcH6RWKxkIEMuP0bDwIqQ71AJJaEaMJL7A6YtyIwoRT+L5v4aZzodN/0+3nOGsfblFjgxSfPzVDjNFeNl5P26+kEC/8AHgdrpAbt3hHz3HrRN1Y6e+JHgF7ncFWnoF0y3THL1S71WgWGCa6KtSzTCCG58n68nTyj2T3Sshk7utqCtMi/ZQ==";
        const KEY_3 = "DELOJgPsVaCcblDtTGMdHzM=";

        // Native Base64 Decoder (replaces atob)
        function base64ToBytes(base64) {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/_';
            const lookup = new Uint8Array(256);
            for (let i = 0; i < chars.length; i++) {
                lookup[chars.charCodeAt(i)] = i;
            }
            lookup['-'.charCodeAt(0)] = 62;
            lookup['_'.charCodeAt(0)] = 63;
            lookup['+'.charCodeAt(0)] = 62;
            lookup['/'.charCodeAt(0)] = 63;

            const cleanBase64 = base64.replace(/=+$/, '');
            const len = cleanBase64.length;
            const nBytes = (len * 3) >> 2;
            const bytes = new Uint8Array(nBytes);

            let j = 0;
            for (let i = 0; i < len; i += 4) {
                const encoded1 = lookup[cleanBase64.charCodeAt(i)];
                const encoded2 = lookup[cleanBase64.charCodeAt(i + 1)];
                const encoded3 = i + 2 < len ? lookup[cleanBase64.charCodeAt(i + 2)] : 0;
                const encoded4 = i + 3 < len ? lookup[cleanBase64.charCodeAt(i + 3)] : 0;

                bytes[j++] = (encoded1 << 2) | (encoded2 >> 4);
                if (i + 2 < len && cleanBase64.charAt(i + 2) !== '=') {
                    bytes[j++] = ((encoded2 & 15) << 4) | (encoded3 >> 2);
                }
                if (i + 3 < len && cleanBase64.charAt(i + 3) !== '=') {
                    bytes[j++] = ((encoded3 & 3) << 6) | encoded4;
                }
            }
            return bytes.subarray(0, j);
        }

        // Native URL-safe Base64 Encoder (replaces btoa)
        function bytesToBase64Url(bytes) {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
            let result = '';
            let i = 0;
            const len = bytes.length;
            while (i < len) {
                const b1 = bytes[i++];
                const b2 = i < len ? bytes[i++] : null;
                const b3 = i < len ? bytes[i++] : null;

                const enc1 = b1 >> 2;
                const enc2 = ((b1 & 3) << 4) | (b2 !== null ? b2 >> 4 : 0);
                let enc3 = b2 !== null ? ((b2 & 15) << 2) | (b3 !== null ? b3 >> 6 : 0) : 64;
                let enc4 = b3 !== null ? b3 & 63 : 64;

                if (b2 === null) {
                    enc3 = 64;
                    enc4 = 64;
                } else if (b3 === null) {
                    enc4 = 64;
                }

                result += chars.charAt(enc1) + chars.charAt(enc2);
                if (enc3 !== 64) result += chars.charAt(enc3);
                if (enc4 !== 64) result += chars.charAt(enc4);
            }
            return result;
        }

        // Pure JS UTF-8 String to Uint8Array
        function stringToUtf8Bytes(str) {
            const bytes = [];
            for (let i = 0; i < str.length; i++) {
                let code = str.charCodeAt(i);
                if (code < 0x80) {
                    bytes.push(code);
                } else if (code < 0x800) {
                    bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
                } else if (code < 0xd800 || code >= 0xe000) {
                    bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
                } else {
                    i++;
                    code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
                    bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
                }
            }
            return new Uint8Array(bytes);
        }

        const STAGES = [
            { table: base64ToBytes(TABLE_1), key: base64ToBytes(KEY_1), iv: 0x5A },
            { table: base64ToBytes(TABLE_2), key: base64ToBytes(KEY_2), iv: 0x35 },
            { table: base64ToBytes(TABLE_3), key: base64ToBytes(KEY_3), iv: 0xBA }
        ];

        function encryptStage(data, table, key, iv) {
            const out = new Uint8Array(data.length);
            let prev = iv;
            const keySize = key.length;
            for (let i = 0; i < data.length; i++) {
                prev = table[(data[i] ^ key[i % keySize] ^ prev) & 0xFF];
                out[i] = prev;
            }
            return out;
        }

        function encrypt(path) {
            let data = stringToUtf8Bytes(path);
            for (const stage of STAGES) {
                data = encryptStage(data, stage.table, stage.key, stage.iv);
            }
            return bytesToBase64Url(data);
        }
        return encrypt(urlStr);
    }
}
