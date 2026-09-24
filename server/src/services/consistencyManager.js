const Prompt = require('../models/Prompt');
const { scorePromptImageConsistency } = require('./imageToPrompt');

/**
 * ConsistencyManager
 * Handles duplicate prompts for the same image and keeps only the highest quality version.
 */
async function cleanupDuplicates() {
  console.log('🧹 [ConsistencyManager] Starting background cleanup of low-quality versions...');
  try {
    // 1. Find all prompts and group them by imageHash (or thumbnail)
    const allPrompts = await Prompt.find({ imageHash: { $ne: null } }).lean();
    const groups = {};

    allPrompts.forEach(p => {
      const hash = p.imageHash;
      if (!groups[hash]) groups[hash] = [];
      groups[hash].push(p);
    });

    let totalDeleted = 0;

    // 2. Process each group
    for (const hash in groups) {
      const versions = groups[hash];
      if (versions.length <= 1) continue;

      console.log(`🧐 Analyzing ${versions.length} versions for image ${hash}...`);

      // Sort versions by qualityScore descending
      // We prioritize the one with the highest qualityScore
      const sorted = versions.sort((a, b) => (b.qualityScore || 0) - (a.qualityScore || 0));
      
      const goldenPrompt = sorted[0];
      const lowQualityVersions = sorted.slice(1);

      // 3. Delete lower quality versions
      const idsToDelete = lowQualityVersions.map(v => v._id);
      await Prompt.deleteMany({ _id: { $in: idsToDelete } });
      
      totalDeleted += idsToDelete.length;
      console.log(`✅ Kept prompt ${goldenPrompt._id} (Score: ${goldenPrompt.qualityScore}), deleted ${idsToDelete.length} lower quality versions.`);
    }

    console.log(`✨ [ConsistencyManager] Cleanup complete. Total low-quality prompts removed: ${totalDeleted}`);
  } catch (error) {
    console.error('❌ [ConsistencyManager] Error during cleanup:', error.message);
  }
}

module.exports = { cleanupDuplicates };
