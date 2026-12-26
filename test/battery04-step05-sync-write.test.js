"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const triageJsPath = path.join(__dirname, "..", "addon", "content", "taxonomy-triage.js");
const triageCore = require("../addon/content/triage-core.js");
const irbCore = require("../addon/content/irb-shield-core.js");
const ccCore = require("../addon/content/command-center-core.js");

describe("Battery 04 Step 05 — SyncWriteEndpoint v2, DeadObject Pruning & Fail-Closed IRB Share Kit", () => {
  it("executes all SyncWriteEndpoint v2 CRUD actions, security guards & manual-note protections", async () => {
    const src = fs.readFileSync(triageJsPath, "utf8");
    const startIdx = src.indexOf("const SyncWriteEndpoint = function () {};");
    const endIdx = src.indexOf('Zotero.Server.Endpoints["/aporia-atelier/sync-write"] = SyncWriteEndpoint;');
    assert.ok(startIdx > 0 && endIdx > startIdx);
    const snippet = src.slice(startIdx, endIdx) + "\nreturn SyncWriteEndpoint;";

    let nextId = 200;
    const itemsById = new Map();
    const keyToId = new Map();
    const colsByKey = new Map();
    const tagColors = new Map([["PriorityRead", { color: "#ff6600", position: 0 }]]);

    class MockItem {
      constructor(itemType) {
        this.id = ++nextId;
        this.key = "ITEM" + String(this.id).padStart(4, "0");
        this.libraryID = 1;
        this.itemType = itemType || "journalArticle";
        this.itemTypeID = 2;
        this.parentID = null;
        this.deleted = false;
        this.version = 1;
        this._fields = {};
        this._creators = [];
        this._tags = [];
        this._note = "";
        this._collections = [];
        this._relatedKeys = new Set();
        this._relations = {};
      }
      setType(tid) {
        this.itemTypeID = tid;
        this.itemType = tid === 3 ? "book" : "journalArticle";
      }
      setField(k, v) { this._fields[k] = String(v ?? ""); }
      getField(k) { return this._fields[k] || ""; }
      setCreators(arr) { this._creators = arr.slice(); }
      getCreators() { return this._creators.slice(); }
      setNote(h) { this._note = String(h || ""); }
      getNote() { return this._note; }
      addTag(t) { if (t && !this._tags.some((x) => x.tag === t)) this._tags.push({ tag: t }); }
      removeTag(t) { this._tags = this._tags.filter((x) => x.tag !== t); }
      setTags(arr) { this._tags = arr.slice(); }
      getTags() { return this._tags.slice(); }
      setCollections(ids) { this._collections = ids.slice(); }
      getCollections() { return this._collections.slice(); }
      addRelatedItem(peer) { this._relatedKeys.add(peer.key); }
      removeRelatedItem(peer) { this._relatedKeys.delete(peer.key); }
      setRelations(rel) { this._relations = Object.assign({}, rel); }
      getRelations() { return Object.assign({}, this._relations); }
      async renameAttachmentFile(newName) {
        this.attachmentFilename = newName;
        return true;
      }
      async saveTx() {
        this.version += 1;
        itemsById.set(this.id, this);
        keyToId.set(this.libraryID + ":" + this.key, this.id);
      }
      toJSON() {
        return Object.assign(
          {
            key: this.key,
            version: this.version,
            itemType: this.itemType,
            creators: this._creators,
            tags: this._tags,
            collections: this._collections,
            deleted: this.deleted,
          },
          this._fields
        );
      }
    }

    class MockCollection {
      constructor() {
        this.id = ++nextId;
        this.key = "COLL" + String(this.id).padStart(4, "0");
        this.libraryID = 1;
        this.name = "";
        this.parentKey = false;
        this.parentID = null;
        this.version = 1;
        this.erased = false;
      }
      getChildItems() {
        return Array.from(itemsById.values())
          .filter((it) => it._collections.includes(this.id))
          .map((it) => it.id);
      }
      async saveTx() {
        this.version += 1;
        colsByKey.set(this.libraryID + ":" + this.key, this);
      }
      async eraseTx() {
        this.erased = true;
        colsByKey.delete(this.libraryID + ":" + this.key);
      }
    }

    const mockZotero = {
      Item: MockItem,
      Collection: MockCollection,
      ItemTypes: {
        getID: (t) => ({ journalArticle: 2, book: 3, preprint: 4 }[t] || 0),
      },
      ItemFields: {
        getID: (f) => (["title", "date", "DOI", "publicationTitle", "abstractNote", "publisher", "volume", "issue", "pages", "url", "extra"].includes(f) ? f : null),
        isValidForType: (fid) => Boolean(fid),
      },
      Libraries: {
        userLibraryID: 1,
        get: (id) => ({ libraryID: id, editable: id === 1, filesEditable: id === 1 }),
      },
      Collections: {
        getByLibraryAndKeyAsync: async (libID, k) => colsByKey.get(libID + ":" + k) || null,
      },
      Items: {
        get: (id) => itemsById.get(id) || null,
        getAsync: async (ids) => (Array.isArray(ids) ? ids.map((i) => itemsById.get(i)).filter(Boolean) : itemsById.get(ids)),
        getByLibraryAndKeyAsync: async (libID, k) => {
          const id = keyToId.get(libID + ":" + String(k).toUpperCase());
          return id ? itemsById.get(id) : null;
        },
        getAll: async (libID) => Array.from(itemsById.values()).filter((x) => x.libraryID === libID),
      },
      Attachments: {
        LINK_MODE_LINKED_URL: 3,
      },
      Tags: {
        getColors: async () => tagColors,
        setColor: async (_libID, tag, color, pos) => {
          if (!color) tagColors.delete(tag);
          else tagColors.set(tag, { color, position: pos ?? 0 });
        },
      },
      HTTP: {
        request: async (_m, url) => {
          if (url.includes("10.1037%2Faca0000026")) {
            return {
              responseText: JSON.stringify({
                message: {
                  type: "journal-article",
                  title: ["Art and Authenticity"],
                  DOI: "10.1037/aca0000026",
                  issued: { "date-parts": [[2015]] },
                  author: [{ given: "Paul", family: "Locher" }],
                  "container-title": ["Psychology of Aesthetics"],
                },
              }),
            };
          }
          throw new Error("404");
        },
      },
    };

    const SyncWriteEndpoint = new Function("Zotero", "TriageCore", "addonVersion", snippet)(mockZotero, triageCore, "1.32.0");
    const ep = new SyncWriteEndpoint();
    const hdr = { "Zotero-Allowed-Request": "1" };

    // 1. Ping protocolVersion 2 + 23 capabilities
    const [stPing, , bodyPing] = await ep.init({ method: "POST", headers: hdr, data: { action: "ping" } });
    assert.equal(stPing, 200);
    const ping = JSON.parse(bodyPing);
    assert.equal(ping.protocolVersion, 2);
    assert.ok(ping.capabilities.includes("create-collection"));
    assert.ok(ping.capabilities.includes("add-by-identifier"));
    assert.ok(ping.capabilities.includes("trash-note"));

    // 2. Collection CRUD (create top + subcollection, rename, delete keeping items)
    const [stCol1, , bCol1] = await ep.init({ method: "POST", headers: hdr, data: { action: "create-collection", name: "Chapter 2 Corpus" } });
    assert.equal(stCol1, 200);
    const col1 = JSON.parse(bCol1);
    const [stCol2, , bCol2] = await ep.init({ method: "POST", headers: hdr, data: { action: "create-collection", name: "Authenticity", parentKey: col1.key } });
    assert.equal(stCol2, 200);
    const col2 = JSON.parse(bCol2);
    assert.equal(col2.collection.data.parentCollection, col1.key);

    const [stRen] = await ep.init({ method: "POST", headers: hdr, data: { action: "rename-collection", collectionKey: col2.key, name: "Provenance & Aura" } });
    assert.equal(stRen, 200);
    assert.equal((await mockZotero.Collections.getByLibraryAndKeyAsync(1, col2.key)).name, "Provenance & Aura");

    // 3. Create Item + Add by Identifier + Import BibTeX + Bidirectional Relations + Metadata Patch + Trash & Restore
    const [stIt1, , bIt1] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "create-item",
        itemType: "journalArticle",
        fields: { title: "Digital Provenance Study", date: "2026", DOI: "10.1000/test1" },
        creators: [{ creatorType: "author", firstName: "Alex", lastName: "Scholar" }],
        collections: [col2.key],
        tags: ["OldCaseTag"],
      },
    });
    assert.equal(stIt1, 200);
    const it1Key = JSON.parse(bIt1).key;

    const [stDoi, , bDoi] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "add-by-identifier", identifier: "https://doi.org/10.1037/aca0000026", collectionKey: col2.key },
    });
    assert.equal(stDoi, 200);
    const it2Key = JSON.parse(bDoi).key;

    const [stBib, , bBib] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "import-bibtex-ris",
        text: "@article{benjamin1936,\n  title = {The Work of Art in the Age of Mechanical Reproduction},\n  author = {Benjamin, Walter},\n  year = {1936}\n}",
      },
    });
    assert.equal(stBib, 200);
    assert.equal(JSON.parse(bBib).count, 1);

    // Bidirectional native relation via relationsAddKeys
    const [stRel] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "patch-item", itemKey: it1Key, patch: { title: "Updated Provenance Title", itemType: "book", relationsAddKeys: [it2Key] } },
    });
    assert.equal(stRel, 200);
    const item1Obj = await mockZotero.Items.getByLibraryAndKeyAsync(1, it1Key);
    const item2Obj = await mockZotero.Items.getByLibraryAndKeyAsync(1, it2Key);
    assert.equal(item1Obj.getField("title"), "Updated Provenance Title");
    assert.equal(item1Obj.itemType, "book");
    assert.ok(item1Obj._relatedKeys.has(it2Key));
    assert.ok(item2Obj._relatedKeys.has(it1Key));

    // Delete collection non-destructively (items remain in library!)
    const [stDelCol] = await ep.init({ method: "POST", headers: hdr, data: { action: "delete-collection", collectionKey: col2.key, deleteItems: false } });
    assert.equal(stDelCol, 200);
    assert.equal(item1Obj.deleted, false);

    // Trash & Restore item
    await ep.init({ method: "POST", headers: hdr, data: { action: "trash-item", itemKey: it1Key } });
    assert.equal(item1Obj.deleted, true);
    await ep.init({ method: "POST", headers: hdr, data: { action: "restore-item", itemKey: it1Key } });
    assert.equal(item1Obj.deleted, false);

    // 4. Standalone Note + Manual Note delete guard
    const [stSn, , bSn] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "upsert-note", standalone: true, html: "<h1>Research Memo</h1><p>Synthesis</p>", relationsAddKeys: [it1Key] },
    });
    assert.equal(stSn, 200);
    const snKey = JSON.parse(bSn).key;
    const [stBlockDel] = await ep.init({ method: "POST", headers: hdr, data: { action: "delete-note", itemKey: snKey } });
    assert.equal(stBlockDel, 403, "Must block unconfirmed manual note deletion");
    const [stOkDel] = await ep.init({ method: "POST", headers: hdr, data: { action: "trash-note", itemKey: snKey, confirmManualDelete: true } });
    assert.equal(stOkDel, 200, "Must soft-trash note when confirmManualDelete is true");

    // 5. Attachments & Tag CRUD security guards
    const [stBadJs] = await ep.init({ method: "POST", headers: hdr, data: { action: "attach-uri", parentKey: it1Key, url: "javascript:alert(1)" } });
    assert.equal(stBadJs, 400);
    const [stGoodUri, , bGoodUri] = await ep.init({ method: "POST", headers: hdr, data: { action: "attach-uri", parentKey: it1Key, url: "https://example.org/preprint.pdf", title: "Preprint URI" } });
    assert.equal(stGoodUri, 200);
    const attKey = JSON.parse(bGoodUri).key;

    const [stBadPath] = await ep.init({ method: "POST", headers: hdr, data: { action: "attach-file", parentKey: it1Key, filePath: "/tmp/.ssh/id_rsa.pdf" } });
    assert.equal(stBadPath, 400);
    const [stBadRen] = await ep.init({ method: "POST", headers: hdr, data: { action: "rename-attachment-file", attachmentKey: attKey, newFilename: "../escape.pdf" } });
    assert.equal(stBadRen, 400);
    const [stGoodRen] = await ep.init({ method: "POST", headers: hdr, data: { action: "rename-attachment-file", attachmentKey: attKey, newFilename: "Locher_2015_Authenticity.pdf" } });
    assert.equal(stGoodRen, 200);

    const [stColors, , bColors] = await ep.init({ method: "POST", headers: hdr, data: { action: "get-tag-colors" } });
    assert.equal(stColors, 200);
    assert.equal(JSON.parse(bColors).colors[0].name, "PriorityRead");
    await ep.init({ method: "POST", headers: hdr, data: { action: "rename-tag", oldTag: "OldCaseTag", newTag: "canonical-tag" } });
    assert.ok(item1Obj.getTags().some((t) => t.tag === "canonical-tag"));
    await ep.init({ method: "POST", headers: hdr, data: { action: "delete-tag", tag: "canonical-tag" } });
    assert.ok(!item1Obj.getTags().some((t) => t.tag === "canonical-tag"));
  });

  it("scrubs punctuation-variant IRB identifiers across Share Kit .zip entries, manifest, and outer filename (B4-S4-02)", () => {
    const entries = [
      { id: "p1", real: "Dr. TestSubject Alpha", pseudo: "Participant_01", category: "person" },
      { id: "p2", real: "St. Mary's Clinic", pseudo: "Site_Alpha", category: "site" },
    ];
    assert.equal(irbCore.containsUnscrubbedRealEntities("File_Dr_TestSubject_Alpha_2026.md", entries), true);
    assert.equal(irbCore.containsUnscrubbedRealEntities("Notes from St Marys Clinic interview", entries), true);

    const scrubbed = irbCore.scrubTextWithShield("Transcript: Dr_TestSubject_Alpha at St Marys Clinic.", entries);
    assert.ok(!scrubbed.text.includes("TestSubject"));
    assert.ok(scrubbed.text.includes("Participant_01"));
    assert.ok(scrubbed.text.includes("Site_Alpha"));

    const bundle = ccCore.buildColleagueShareBundle(
      { name: "Dr_TestSubject_Alpha Case Study", author: "Dr. TestSubject Alpha", objectives: [], palette: triageCore.DEFAULT_SLOTS },
      {
        triageCore,
        extraAssets: [
          {
            id: "asset-1",
            title: "Memo on Dr_TestSubject_Alpha",
            sourcePlugin: "Atelier Organon",
            fileName: "Memo_Dr_TestSubject_Alpha.md",
            textContent: "Interview with Dr_TestSubject_Alpha at St Marys Clinic.",
          },
        ],
        irbScrubber: (txt) => irbCore.scrubTextWithShield(txt, entries),
        dateISO: "2026-12-26",
      }
    );

    assert.ok(!bundle.fileName.includes("TestSubject"), "Outer .zip filename must be IRB-scrubbed");
    for (const fn of bundle.files) {
      assert.ok(!fn.includes("TestSubject"), `ZIP file list leaked PII: ${fn}`);
    }
    for (const f of bundle.entries) {
      assert.ok(!f.name.includes("TestSubject"), `ZIP entry path leaked PII: ${f.name}`);
      const asText = Buffer.from(f.data).toString("utf8");
      assert.equal(irbCore.containsUnscrubbedRealEntities(asText, entries), false, `ZIP entry content leaked PII: ${f.name}`);
    }
  });

  it("prunes dead Gecko cross-window listener wrappers in SuiteRegistryAdapter without throwing JSMSG_DEAD_OBJECT (B4-S2-03)", () => {
    let deadCalled = 0;
    let liveCalled = 0;
    const deadFn = () => {
      deadCalled++;
      throw new TypeError("can't access dead object");
    };
    const liveFn = () => {
      liveCalled++;
    };
    const host = {};
    const reg = ccCore.createSuiteRegistryAdapter(host);
    reg.subscribe(deadFn);
    reg.subscribe(liveFn);
    reg.registerPlugin({ id: "p-1", name: "Plugin 1" });
    assert.equal(liveCalled, 1);
    // Second notification must have pruned deadFn so it isn't invoked again!
    reg.registerPlugin({ id: "p-2", name: "Plugin 2" });
    assert.equal(deadCalled, 1);
    assert.equal(liveCalled, 2);
  });
});
