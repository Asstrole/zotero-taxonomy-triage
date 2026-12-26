"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const srcPath = path.join(__dirname, "..", "addon", "content", "taxonomy-triage.js");
const src = fs.readFileSync(srcPath, "utf8");

describe("Aporia Atelier Zotero Local 2-Way Sync Write Bridge (/aporia-atelier/sync-write)", () => {
  it("registers /aporia-atelier/sync-write with GET+POST, CSRF guard, XSS sanitization & clean shutdown", () => {
    assert.ok(src.includes('Zotero.Server.Endpoints["/aporia-atelier/sync-write"] = SyncWriteEndpoint;'));
    assert.ok(src.includes('delete Zotero.Server.Endpoints["/aporia-atelier/sync-write"];'));
    assert.ok(src.includes('write_bridge: true'));
    assert.ok(src.includes('write_endpoint: "/aporia-atelier/sync-write"'));
    assert.ok(src.includes('Missing Zotero-Allowed-Request header'));
    assert.ok(src.includes('Target Zotero library is read-only'));
    assert.ok(src.includes('Only obsidian:// URLs are allowed'));
    assert.ok(src.includes('"create-annotation"'));
    assert.ok(src.includes('"update-annotation"'));
    assert.ok(src.includes('"delete-annotation"'));
    assert.ok(src.includes('"upsert-note"'));
    assert.ok(src.includes('"upsert-obsidian-link"'));
    assert.ok(src.includes('"patch-item"'));
  });

  it("executes all 6 write actions end-to-end against a mock Zotero 7-10 Gecko runtime", async () => {
    // Extract SyncWriteEndpoint constructor cleanly from source
    const startIdx = src.indexOf("const SyncWriteEndpoint = function () {};");
    const endIdx = src.indexOf('Zotero.Server.Endpoints["/aporia-atelier/sync-write"] = SyncWriteEndpoint;');
    assert.ok(startIdx > 0 && endIdx > startIdx);
    const snippet = src.slice(startIdx, endIdx) + "\nreturn SyncWriteEndpoint;";

    // Build faithful in-memory Zotero database mock
    let nextId = 100;
    const itemsById = new Map();
    const keyToId = new Map();
    const collectionsByKey = new Map([["1:COL001", { id: 501, key: "COL001" }]]);

    class MockZoteroItem {
      constructor(itemType) {
        this.id = ++nextId;
        this.key = "ZKEY" + String(this.id).padStart(4, "0");
        this.libraryID = 1;
        this.itemType = itemType;
        this.parentID = null;
        this.deleted = false;
        this.version = 1;
        this._fields = {};
        this._tags = [];
        this._note = "";
        this._collections = [];
        this._relations = {};
      }
      setField(k, v) { this._fields[k] = v; }
      getField(k) { return this._fields[k] || ""; }
      setNote(html) { this._note = html; }
      getNote() { return this._note; }
      addTag(t) { if (!this._tags.some((x) => x.tag === t)) this._tags.push({ tag: t }); }
      removeTag(t) { this._tags = this._tags.filter((x) => x.tag !== t); }
      setTags(arr) { this._tags = arr.slice(); }
      getTags() { return this._tags.slice(); }
      setCollections(ids) { this._collections = ids.slice(); }
      setRelations(rel) { this._relations = Object.assign({}, rel); }
      getNotes() {
        return Array.from(itemsById.values()).filter((x) => x.itemType === "note" && x.parentID === this.id && !x.deleted).map((x) => x.id);
      }
      getAttachments() {
        return Array.from(itemsById.values()).filter((x) => x.itemType === "attachment" && x.parentID === this.id && !x.deleted).map((x) => x.id);
      }
      async saveTx() {
        if (this.itemType === "annotation") {
          if (this.annotationColor && !/^#[a-f0-9]{6}$/.test(String(this.annotationColor))) {
            const e = new Error(`Invalid annotation color '${this.annotationColor}'`);
            e.name = "ZoteroInvalidDataError";
            throw e;
          }
          if (this.annotationText && !["highlight", "underline"].includes(this.annotationType)) {
            throw new Error("'annotationText' can only be set for highlight and underline annotations");
          }
          if (this.annotationSortIndex && !/^\d{5}\|\d{6}\|\d{5}$/.test(String(this.annotationSortIndex))) {
            throw new Error(`Invalid sortIndex '${this.annotationSortIndex}'`);
          }
        }
        this.version += 1;
        this.dateModified = new Date().toISOString();
        itemsById.set(this.id, this);
        keyToId.set(this.libraryID + ":" + this.key, this.id);
      }
    }

    // Seed parent paper + PDF attachment + read-only group library
    const parentPaper = new MockZoteroItem("journalArticle");
    parentPaper.key = "BEIWVV6I";
    await parentPaper.saveTx();
    const pdfAtt = new MockZoteroItem("attachment");
    pdfAtt.key = "4VF8NBI8";
    pdfAtt.parentID = parentPaper.id;
    await pdfAtt.saveTx();

    const mockZotero = {
      Item: MockZoteroItem,
      Libraries: {
        userLibraryID: 1,
        get: (id) => (id === 1 ? { libraryID: 1, editable: true } : { libraryID: id, editable: false }),
      },
      Groups: {
        getLibraryIDFromGroupID: (gid) => (gid === 999 ? 2 : null),
      },
      Collections: {
        getByLibraryAndKey: (libID, k) => collectionsByKey.get(libID + ":" + k) || null,
      },
      Attachments: { LINK_MODE_LINKED_URL: 3 },
      Items: {
        get: (id) => itemsById.get(id) || null,
        getByLibraryAndKeyAsync: async (libID, k) => {
          const id = keyToId.get(libID + ":" + String(k).toUpperCase());
          return id ? itemsById.get(id) : null;
        },
      },
    };
    const mockTriageCore = { validHex: (c, fb) => (/^#[0-9a-f]{6}$/i.test(String(c || "")) ? String(c).toUpperCase() : fb) };
    const SyncWriteEndpoint = new Function("Zotero", "TriageCore", "addonVersion", snippet)(mockZotero, mockTriageCore, "1.32.0");
    const ep = new SyncWriteEndpoint();

    // 1. GET capability probe
    const [stGet, , bodyGet] = await ep.init({ method: "GET" });
    assert.equal(stGet, 200);
    assert.equal(JSON.parse(bodyGet).write_bridge, true);

    // 2. CSRF protection: missing Zotero-Allowed-Request header -> 403
    const [stCsrf] = await ep.init({ method: "POST", headers: {}, data: { action: "ping" } });
    assert.equal(stCsrf, 403);

    const hdr = { "Zotero-Allowed-Request": "1" };

    // 3. Read-only Group Library -> 403
    const [stRo] = await ep.init({ method: "POST", headers: hdr, data: { action: "create-annotation", libraryScope: "groups/999", attachmentKey: "4VF8NBI8" } });
    assert.equal(stRo, 403);

    // 4. Create PDF annotation -> returns real Zotero key and strictly lowercase annotationColor
    const [stCre, , bCre] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "create-annotation",
        libraryScope: "users/0",
        attachmentKey: "4VF8NBI8",
        annotationType: "highlight",
        annotationColor: "#5FB236",
        annotationText: "Empirical finding verified",
        annotationPageLabel: "4",
        annotationSortIndex: "2|45|0",
        tags: [{ tag: "zotero-desk" }],
      },
    });
    assert.equal(stCre, 200);
    const creJson = JSON.parse(bCre);
    assert.equal(creJson.ok, true);
    assert.ok(creJson.key);
    assert.equal(creJson.item.data.annotationColor, "#5fb236");
    assert.equal(creJson.item.data.annotationSortIndex, "00002|000045|00000");

    // 4b. Note-type annotation ignores annotationText (Zotero 7-10 validator rejects text on note annotations)
    const [stNoteAnn, , bNoteAnn] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "create-annotation",
        libraryScope: "users/0",
        attachmentKey: "4VF8NBI8",
        annotationType: "note",
        annotationColor: "#F19837",
        annotationText: "Should be stripped for note type",
        annotationComment: "Marginalia comment",
        annotationPageLabel: "2",
      },
    });
    assert.equal(stNoteAnn, 200);
    const noteAnnJson = JSON.parse(bNoteAnn);
    assert.equal(noteAnnJson.item.data.annotationColor, "#f19837");
    assert.equal(noteAnnJson.item.data.annotationText, "");

    // 4c. Structured error codes on missing parent & read-only library
    const [stMissing, , bMissing] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "upsert-obsidian-link", parentKey: "NOEXIST9", url: "obsidian://open?vault=Dev&file=test.md", title: "Missing" },
    });
    assert.equal(stMissing, 404);
    const missingJson = JSON.parse(bMissing);
    assert.equal(missingJson.ok, false);
    assert.equal(missingJson.code, "PARENT_NOT_FOUND");
    assert.equal(missingJson.retryable, false);

    // 5. Update annotation -> recolor + switch to underline + comment
    const [stUpd] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "update-annotation",
        libraryScope: "users/0",
        itemKey: creJson.key,
        patch: { annotationType: "underline", annotationColor: "#9956BE", annotationComment: "Refined method note" },
      },
    });
    assert.equal(stUpd, 200);
    const updatedAnn = await mockZotero.Items.getByLibraryAndKeyAsync(1, creJson.key);
    assert.equal(updatedAnn.annotationType, "underline");
    assert.equal(updatedAnn.annotationColor, "#9956be");
    assert.equal(updatedAnn.annotationComment, "Refined method note");

    // 5b. Converting highlight/underline annotation to note clears annotationText so Zotero saveTx() never throws (B2-W1-ZM-12)
    const [stUpdToNote] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "update-annotation",
        libraryScope: "users/0",
        itemKey: creJson.key,
        patch: { annotationType: "note", annotationComment: "Converted sticky note" },
      },
    });
    assert.equal(stUpdToNote, 200);
    const convertedNoteAnn = await mockZotero.Items.getByLibraryAndKeyAsync(1, creJson.key);
    assert.equal(convertedNoteAnn.annotationType, "note");
    assert.equal(convertedNoteAnn.annotationText, "");
    assert.equal(convertedNoteAnn.annotationComment, "Converted sticky note");

    // 6. Upsert Literature Note (create -> update in place with XSS stripped, zero duplicates!)
    const [stN1, , bN1] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "upsert-note",
        libraryScope: "users/0",
        parentKey: "BEIWVV6I",
        obsidianPath: "_Literature_Notes/@groth2023.md",
        html: '<div data-tnt-sync-zone="1" data-obsidian-path="_Literature_Notes/@groth2023.md"><p>Draft 1</p><script>evil()</script><img src=x onerror="evil()"></div>',
        tags: ["obsidian-literature-note"],
      },
    });
    assert.equal(stN1, 200);
    const n1 = JSON.parse(bN1);
    assert.equal(n1.updated, false);
    const savedN1 = await mockZotero.Items.getByLibraryAndKeyAsync(1, n1.key);
    assert.ok(!savedN1.getNote().includes("<script>"));
    assert.ok(!savedN1.getNote().includes("onerror="));

    const [stN2, , bN2] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "upsert-note",
        libraryScope: "users/0",
        parentKey: "BEIWVV6I",
        obsidianPath: "_Literature_Notes/@groth2023.md",
        html: '<div data-tnt-sync-zone="1" data-obsidian-path="_Literature_Notes/@groth2023.md"><p>Draft 2 updated</p></div>',
      },
    });
    assert.equal(stN2, 200);
    const n2 = JSON.parse(bN2);
    assert.equal(n2.updated, true);
    assert.equal(n2.key, n1.key); // Zero duplicate child notes!

    // 7. Upsert Obsidian Link (reject non-obsidian URL -> accept & deduplicate obsidian:// URL)
    const [stBadUrl] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "upsert-obsidian-link", parentKey: "BEIWVV6I", url: "https://evil.example/", title: "Bad" },
    });
    assert.equal(stBadUrl, 400);

    const [stL1, , bL1] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "upsert-obsidian-link",
        parentKey: "BEIWVV6I",
        url: "obsidian://open?vault=Dev&file=_Literature_Notes%2F%40groth2023.md",
        title: "Obsidian Literature Note — @groth2023",
        dedupePrefix: "Obsidian Literature Note — ",
        tags: ["obsidian-literature-note"],
      },
    });
    assert.equal(stL1, 200);
    const l1 = JSON.parse(bL1);
    assert.equal(l1.updated, false);

    const [stL2, , bL2] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "upsert-obsidian-link",
        parentKey: "BEIWVV6I",
        url: "obsidian://open?vault=Dev&file=_Literature_Notes%2F%40groth2023.md",
        title: "Obsidian Literature Note — @groth2023",
        dedupePrefix: "Obsidian Literature Note — ",
      },
    });
    assert.equal(stL2, 200);
    assert.equal(JSON.parse(bL2).updated, true);
    assert.equal(JSON.parse(bL2).key, l1.key); // Zero duplicate attachments!

    // 8. Patch item tags, collections, dc:relation
    const [stPatch] = await ep.init({
      method: "POST",
      headers: hdr,
      data: {
        action: "patch-item",
        itemKey: "BEIWVV6I",
        patch: { tagsAdd: ["verified-sync"], collections: ["COL001"], relations: { "dc:relation": ["http://zotero.org/users/0/items/OTHER123"] } },
      },
    });
    assert.equal(stPatch, 200);
    assert.ok(parentPaper.getTags().some((t) => t.tag === "verified-sync"));
    assert.deepEqual(parentPaper._collections, [501]);

    // 9. Delete annotation
    const [stDel] = await ep.init({
      method: "POST",
      headers: hdr,
      data: { action: "delete-annotation", itemKey: creJson.key },
    });
    assert.equal(stDel, 200);
    assert.equal(updatedAnn.deleted, true);
  });
});
