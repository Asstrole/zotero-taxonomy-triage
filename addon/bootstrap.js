/* Taxonomy PDF Triage for Zotero 7+ — bootstrap entry point */
/* eslint-disable no-unused-vars */
var chromeHandle;

function install(data, reason) {}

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

  // Append version query token so Gecko's startupCache never serves stale bytecode across in-place XPI upgrades
  const verQ = `?v=${encodeURIComponent(version || "0")}`;
  const loadFresh = (relPath, target) => {
    try {
      Services.scriptloader.loadSubScript(`${rootURI}${relPath}${verQ}`, target);
    } catch (_) {
      Services.scriptloader.loadSubScript(`${rootURI}${relPath}`, target);
    }
  };

  const coreCtx = { module: { exports: {} } };
  loadFresh("content/triage-core.js", coreCtx);

  const vbCtx = { module: { exports: {} } };
  loadFresh("content/visual-book-core.js", vbCtx);

  const ccCtx = { module: { exports: {} } };
  loadFresh("content/command-center-core.js", ccCtx);

  const ctx = {
    rootURI,
    addonID: id,
    addonVersion: version,
    TriageCore: coreCtx.module.exports,
    VisualBookCore: vbCtx.module.exports,
    CommandCenterCore: ccCtx.module.exports,
    ResearcherCommandCenterCore: ccCtx.module.exports,
  };
  loadFresh("content/taxonomy-triage.js", ctx);
  await Zotero.TaxonomyTriage?.hooks?.onStartup();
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
