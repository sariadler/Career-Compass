function restoreJobItems(items) {
  return (items || []).map((item, index) => ({
    json: item && item.json ? item.json : item,
    pairedItem: {
      item: index,
      sourceOverwrite: {
        previousNode: 'Deduplicate Jobs',
        previousNodeOutput: 0,
        previousNodeRun: 0,
      },
    },
  }));
}

return restoreJobItems($('Deduplicate Jobs').all());
