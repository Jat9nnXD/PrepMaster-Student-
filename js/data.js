/* ==========================================================================
   PrepMaster Student — Test Data Loader
   Loads data/tests-index.json and individual test JSON files via fetch().
   Works seamlessly on GitHub Pages and local HTTP servers.
   ========================================================================== */

const PMData = {
  _indexCache: null,

  async loadIndex() {
    if (this._indexCache) return this._indexCache;
    const response = await fetch("data/tests-index.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load test catalog (HTTP ${response.status}).`);
    }
    const data = await response.json();
    this._indexCache = Array.isArray(data.tests) ? data.tests : [];
    return this._indexCache;
  },

  async findTestMeta(testId) {
    const tests = await this.loadIndex();
    return tests.find((t) => t.id === testId) || null;
  },

  async loadTest(testId) {
    const meta = await this.findTestMeta(testId);
    if (!meta) {
      throw new Error(`Test "${testId}" was not found in data/tests-index.json.`);
    }
    const response = await fetch(meta.file, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Could not load test file "${meta.file}" (HTTP ${response.status}).`);
    }
    const testData = await response.json();
    return { meta, test: testData };
  },
};
