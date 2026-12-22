function isValidSlot(value) {
  return Number.isInteger(value) && value >= 1;
}

function createSlotManager() {
  const slotsByContext = new Map();

  function usedSlots(excludeContext) {
    const used = new Set();
    for (const [ctx, slot] of slotsByContext.entries()) {
      if (ctx !== excludeContext) used.add(slot);
    }
    return used;
  }

  function lowestUnusedSlot(excludeContext) {
    const used = usedSlots(excludeContext);
    let candidate = 1;
    while (used.has(candidate)) candidate += 1;
    return candidate;
  }

  function assign(context, settings) {
    const requested = settings?.slot;
    const used = usedSlots(context);
    if (isValidSlot(requested) && !used.has(requested)) {
      slotsByContext.set(context, requested);
      return { slot: requested, reassigned: false };
    }
    const assigned = lowestUnusedSlot(context);
    slotsByContext.set(context, assigned);
    return { slot: assigned, reassigned: true };
  }

  return {
    register(context, settings) {
      return assign(context, settings);
    },
    updateSettings(context, settings) {
      return assign(context, settings);
    },
    unregister(context) {
      slotsByContext.delete(context);
    },
    getSlot(context) {
      return slotsByContext.get(context) ?? null;
    },
    entries() {
      return Array.from(slotsByContext.entries());
    },
    resolveAgent(context, sortedAgents) {
      const slot = slotsByContext.get(context);
      if (!slot || !Array.isArray(sortedAgents)) return null;
      return sortedAgents[slot - 1] ?? null;
    },
  };
}

module.exports = { createSlotManager };
