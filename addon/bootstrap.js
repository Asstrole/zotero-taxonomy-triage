/* Taxonomy PDF Triage for Zotero 7+ — bootstrap entry point */
/* eslint-disable no-unused-vars */
var chromeHandle;

function install(data, reason) {}

async function startup({ id, version, rootURI }, reason) {
  await Zotero.initializationPromise;

  const aomStartup = Components.classes[
    "@mozilla.org/addons/addon-manager-startup;1"
  ].getService(Components.interfaces.amIAddonManagerStartup);
  const manifestURI = Services.io.newURI(rootURI + "manifest.json");
  chromeHandle = aomStartup.registerChrome(manifestURI, [
    ["content", "taxonomy-triage", rootURI + "content/"],
    ["locale", "taxonomy-triage", "en-US", rootURI + "locale/en-US/"],
  ]);

  const coreCtx = { module: { exports: {} } };
  Services.scriptloader.loadSubScript(`${rootURI}content/triage-core.js`, coreCtx);

  const vbCtx = { module: { exports: {} } };
  Services.scriptloader.loadSubScript(`${rootURI}content/visual-book-core.js`, vbCtx);

  const ccCtx = { module: { exports: {} } };
  Services.scriptloader.loadSubScript(`${rootURI}content/command-center-core.js`, ccCtx);

  const ctx = {
    rootURI,
    addonID: id,
    addonVersion: version,
    TriageCore: coreCtx.module.exports,
    VisualBookCore: vbCtx.module.exports,
    CommandCenterCore: ccCtx.module.exports,
    ResearcherCommandCenterCore: ccCtx.module.exports,
  };
  Services.scriptloader.loadSubScript(`${rootURI}content/taxonomy-triage.js`, ctx);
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
  await Zotero.TaxonomyTriage?.hooks?.onShutdown();
  delete Zotero.TaxonomyTriage;

  if (chromeHandle) {
    chromeHandle.destruct();
    chromeHandle = null;
  }
}

function uninstall(data, reason) {}
