/* Taxonomy Triage for Zotero 7–11 — bootstrap entry point */
/* eslint-disable no-unused-vars */
var chromeHandle;

function install(data, reason) {}

function isSubScriptLoadUriError(err) {
  if (!err) return false;
  const name = String(err.name || "");
  if (
    name === "SyntaxError" ||
    name === "ReferenceError" ||
    name === "TypeError" ||
    name === "RangeError" ||
    name === "URIError" ||
    name === "EvalError"
  ) {
    return false;
  }
  const code = err.result;
  if (code === 0x80520012 || code === 0x804b000a || code === 0x80520001) return true;
  const msg = String((err && err.message) || err || "");
  return /NS_ERROR_(?:FILE|MALFORMED_URI|NET|DOM_BAD_URI|NOT_AVAILABLE)|opening input stream|cannot open|unable to load|file not found/i.test(
    msg
  );
}

async function startup({ id, version, rootURI }, reason) {
  await Zotero.initializationPromise;

  if (
    typeof ADDON_UPGRADE !== "undefined" &&
    (reason === ADDON_UPGRADE || reason === ADDON_INSTALL || reason === ADDON_DOWNGRADE)
  ) {
    try {
      Services.obs.notifyObservers(null, "startupcache-invalidate");
    } catch (_) {}
  }

  const aomStartup = Components.classes[
    "@mozilla.org/addons/addon-manager-startup;1"
  ].getService(Components.interfaces.amIAddonManagerStartup);
  const manifestURI = Services.io.newURI(rootURI + "manifest.json");
  chromeHandle = aomStartup.registerChrome(manifestURI, [
    ["content", "taxonomy-triage", rootURI + "content/"],
    ["locale", "taxonomy-triage", "en-US", rootURI + "locale/en-US/"],
  ]);

  try {
    // Append version query token so Gecko's startupCache never serves stale bytecode across in-place XPI upgrades
    const verQ = `?v=${encodeURIComponent(version || "0")}`;
    const loadSubScriptSafe = (url, target) => {
      if (typeof Services.scriptloader.loadSubScriptWithOptions === "function") {
        return Services.scriptloader.loadSubScriptWithOptions(url, { target, allowUnsafeURL: true });
      }
      return Services.scriptloader.loadSubScript(url, target);
    };
    const loadFresh = (relPath, target) => {
      try {
        loadSubScriptSafe(`${rootURI}${relPath}${verQ}`, target);
      } catch (err) {
        if (isSubScriptLoadUriError(err)) {
          loadSubScriptSafe(`${rootURI}${relPath}`, target);
        } else {
          throw err;
        }
      }
    };

    const coreCtx = { module: { exports: {} } };
    loadFresh("content/triage-core.js", coreCtx);

    const vbCtx = { module: { exports: {} } };
    loadFresh("content/visual-book-core.js", vbCtx);

    const ccCtx = { module: { exports: {} } };
    loadFresh("content/command-center-core.js", ccCtx);

    const pgCoreCtx = { module: { exports: {} } };
    loadFresh("content/pipeline-guide-core.js", pgCoreCtx);
    const AporiaPipelineGuideCore = pgCoreCtx.AporiaPipelineGuideCore || pgCoreCtx.module.exports;

    const pgZotCtx = {
      module: { exports: {} },
      AporiaPipelineGuideCore,
      _aaIsBootstrapScope: true,
    };
    loadFresh("content/pipeline-guide-zotero.js", pgZotCtx);
    const AporiaPipelineGuideZotero = pgZotCtx.AporiaPipelineGuideZotero || pgZotCtx.module.exports;

    const irbCtx = { module: { exports: {} } };
    try {
      loadFresh("content/irb-shield-core.js", irbCtx);
    } catch (err) {
      if (!isSubScriptLoadUriError(err)) throw err;
    }
    const IrbShieldCore = irbCtx.IrbShieldCore || irbCtx.module.exports;

    const ctx = {
      rootURI,
      addonID: id,
      addonVersion: version,
      TriageCore: coreCtx.module.exports,
      VisualBookCore: vbCtx.module.exports,
      CommandCenterCore: ccCtx.module.exports,
      ResearcherCommandCenterCore: ccCtx.module.exports,
      IrbShieldCore,
      AporiaPipelineGuideCore,
      AporiaPipelineGuideZotero,
    };
    loadFresh("content/taxonomy-triage.js", ctx);
    await Zotero.TaxonomyTriage?.hooks?.onStartup();
  } catch (err) {
    try {
      await Zotero.TaxonomyTriage?.hooks?.onShutdown();
    } catch (_) {}
    try {
      if (typeof Zotero !== "undefined") delete Zotero.TaxonomyTriage;
    } catch (_) {}
    if (chromeHandle) {
      try {
        chromeHandle.destruct();
      } catch (_) {}
      chromeHandle = null;
    }
    throw err;
  }
}

async function onMainWindowLoad({ window }, reason) {
  await Zotero.TaxonomyTriage?.hooks?.onMainWindowLoad(window);
}

async function onMainWindowUnload({ window }, reason) {
  await Zotero.TaxonomyTriage?.hooks?.onMainWindowUnload(window);
}

async function shutdown({ id, version, rootURI }, reason) {
  if (reason === APP_SHUTDOWN) {
    return;
  }
  try {
    await Zotero.TaxonomyTriage?.hooks?.onShutdown();
  } catch (e) {
    try {
      Zotero.logError(e);
    } catch (_) {}
  } finally {
    delete Zotero.TaxonomyTriage;
    if (chromeHandle) {
      try {
        chromeHandle.destruct();
      } catch (_) {}
      chromeHandle = null;
    }
  }
}

function uninstall(data, reason) {}
